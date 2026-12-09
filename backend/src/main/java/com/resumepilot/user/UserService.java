package com.resumepilot.user;

import com.resumepilot.auth.RefreshTokenRepository;
import com.resumepilot.common.FileStorageService;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.dto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageService fileStorageService;
    private final List<UserDataCleanupHook> cleanupHooks;

    @Transactional(readOnly = true)
    public UserAccountDto getCurrentUserAccount() {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = getActiveUser(userId);
        UserProfile profile = userProfileRepository.findByUserId(userId)
                .orElseGet(() -> UserProfile.builder().user(user).build());
        UserSettings settings = userSettingsRepository.findByUserId(userId)
                .orElseGet(() -> UserSettings.builder().user(user).build());
        return new UserAccountDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                toProfileDto(user, profile),
                toSettingsDto(settings)
        );
    }

    @Transactional
    public UserProfileDto updateCurrentUserProfile(UpdateUserProfileRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = getActiveUser(userId);
        user.setFullName(TextSanitizer.stripHtml(request.fullName()));
        userRepository.save(user);

        UserProfile profile = userProfileRepository.findByUserId(userId)
                .orElseGet(() -> UserProfile.builder().user(user).createdBy(userId).build());
        profile.setHeadline(TextSanitizer.stripHtml(request.headline()));
        profile.setPhone(TextSanitizer.stripHtml(request.phone()));
        profile.setLocation(TextSanitizer.stripHtml(request.location()));
        profile.setLinkedinUrl(TextSanitizer.cleanText(request.linkedinUrl()));
        profile.setGithubUrl(TextSanitizer.cleanText(request.githubUrl()));
        profile.setPortfolioUrl(TextSanitizer.cleanText(request.portfolioUrl()));
        profile.setBio(TextSanitizer.stripHtml(request.bio()));
        if (request.photoUrl() != null) {
            profile.setPhotoUrl(request.photoUrl().trim());
        }

        UserProfile saved = userProfileRepository.save(profile);
        return toProfileDto(user, saved);
    }

    @Transactional
    public UserSettingsDto updateCurrentUserSettings(UpdateUserSettingsRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = getActiveUser(userId);
        UserSettings settings = userSettingsRepository.findByUserId(userId)
                .orElseGet(() -> UserSettings.builder().user(user).build());
        settings.setDefaultTemplateId(request.defaultTemplateId());
        settings.setAutosaveEnabled(request.autosaveEnabled());
        settings.setAutosaveIntervalSec(request.autosaveIntervalSec());
        settings.setPreferredAiTone(TextSanitizer.stripHtml(request.preferredAiTone()));
        settings.setIncludeAtsWarnings(request.includeAtsWarnings());
        return toSettingsDto(userSettingsRepository.save(settings));
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = getActiveUser(userId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllActiveByUserId(userId);
    }

    @Transactional
    public void deleteCurrentUserAccount() {
        Long userId = SecurityUtils.getCurrentUserId();
        User user = getActiveUser(userId);
        cleanupHooks.stream()
                .sorted(Comparator.comparingInt(UserDataCleanupHook::getOrder))
                .forEach(hook -> hook.cleanupUserData(userId));
        fileStorageService.deleteAllUserFiles(userId);
        userRepository.delete(user);
    }

    private User getActiveUser(Long userId) {
        return userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));
    }

    private UserProfileDto toProfileDto(User user, UserProfile profile) {
        return new UserProfileDto(
                user.getFullName(),
                user.getEmail(),
                profile.getHeadline(),
                profile.getPhone(),
                profile.getLocation(),
                profile.getLinkedinUrl(),
                profile.getGithubUrl(),
                profile.getPortfolioUrl(),
                profile.getBio(),
                profile.getPhotoUrl()
        );
    }

    private UserSettingsDto toSettingsDto(UserSettings settings) {
        return new UserSettingsDto(
                settings.getDefaultTemplateId(),
                settings.isAutosaveEnabled(),
                settings.getAutosaveIntervalSec(),
                settings.getPreferredAiTone(),
                settings.isIncludeAtsWarnings()
        );
    }
}

