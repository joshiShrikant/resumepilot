package com.resumepilot.auth;

import com.resumepilot.auth.dto.*;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ConflictException;
import com.resumepilot.security.JwtTokenProvider;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.security.UserPrincipal;
import com.resumepilot.user.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthenticationManager authenticationManager;
    private final PasswordResetNotifier passwordResetNotifier;
    private final AppProperties appProperties;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists");
        }

        User user = User.builder()
                .email(normalizedEmail)
                .fullName(TextSanitizer.stripHtml(request.fullName()))
                .passwordHash(passwordEncoder.encode(request.password()))
                .role("ROLE_USER")
                .enabled(true)
                .emailVerified(false)
                .build();
        User savedUser = userRepository.save(user);

        UserProfile profile = UserProfile.builder()
                .user(savedUser)
                .createdBy(savedUser.getId())
                .build();
        userProfileRepository.save(profile);

        UserSettings settings = UserSettings.builder()
                .user(savedUser)
                .autosaveEnabled(true)
                .autosaveIntervalSec(10)
                .preferredAiTone("PROFESSIONAL")
                .includeAtsWarnings(true)
                .build();
        userSettingsRepository.save(settings);

        return issueTokens(savedUser);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("Account is unavailable"));
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse refresh(RefreshTokenRequest request) {
        String rawToken = request.refreshToken().trim();
        if (!jwtTokenProvider.isValidRefreshToken(rawToken)) {
            throw new BadRequestException("Invalid or expired refresh token");
        }

        String hash = jwtTokenProvider.hashToken(rawToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadRequestException("Refresh token not recognized"));

        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("Refresh token has been revoked or expired");
        }

        User user = stored.getUser();
        if (!user.isEnabled() || user.getDeletedAt() != null) {
            throw new BadRequestException("Account is disabled");
        }

        // Rotate refresh token
        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        return issueTokens(user);
    }

    @Transactional
    public void logout(RefreshTokenRequest request) {
        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            String hash = jwtTokenProvider.hashToken(request.refreshToken().trim());
            refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
                token.setRevoked(true);
                refreshTokenRepository.save(token);
            });
            return;
        }
        try {
            Long userId = SecurityUtils.getCurrentUserId();
            refreshTokenRepository.revokeAllActiveByUserId(userId);
        } catch (Exception ignored) {
            // Logout should remain idempotent
        }
    }

    @Transactional
    public ForgotPasswordResponse forgotPassword(ForgotPasswordRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        String devToken = null;
        var userOpt = userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(normalizedEmail);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            byte[] randomBytes = new byte[32];
            SECURE_RANDOM.nextBytes(randomBytes);
            String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
            String tokenHash = jwtTokenProvider.hashToken(rawToken);

            PasswordResetToken resetToken = PasswordResetToken.builder()
                    .user(user)
                    .tokenHash(tokenHash)
                    .expiresAt(Instant.now().plus(30, ChronoUnit.MINUTES))
                    .used(false)
                    .build();
            passwordResetTokenRepository.save(resetToken);
            passwordResetNotifier.sendPasswordResetNotification(user.getEmail(), rawToken);

            if (appProperties.security() != null && appProperties.security().exposeResetTokenInResponse()) {
                devToken = rawToken;
            }
        }

        return new ForgotPasswordResponse(
                "If an account exists for this email, password reset instructions have been generated.",
                devToken
        );
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String tokenHash = jwtTokenProvider.hashToken(request.token().trim());
        PasswordResetToken resetToken = passwordResetTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadRequestException("Invalid password reset token"));

        if (resetToken.isUsed() || resetToken.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("Password reset token is expired or already used");
        }

        User user = resetToken.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);

        refreshTokenRepository.revokeAllActiveByUserId(user.getId());
    }

    private AuthResponse issueTokens(User user) {
        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtTokenProvider.generateAccessToken(principal);
        String refreshToken = jwtTokenProvider.generateRefreshToken(principal);

        RefreshToken refreshEntity = RefreshToken.builder()
                .user(user)
                .tokenHash(jwtTokenProvider.hashToken(refreshToken))
                .expiresAt(Instant.now().plusMillis(appProperties.jwt().refreshExpirationMs()))
                .revoked(false)
                .build();
        refreshTokenRepository.save(refreshEntity);

        return new AuthResponse(
                accessToken,
                refreshToken,
                "Bearer",
                appProperties.jwt().accessExpirationMs(),
                new UserSummaryDto(user.getId(), user.getEmail(), user.getFullName(), user.getRole())
        );
    }
}

