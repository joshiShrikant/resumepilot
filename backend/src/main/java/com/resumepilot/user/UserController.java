package com.resumepilot.user;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.user.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "User profile, settings, and account lifecycle endpoints")
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user account, profile, and settings")
    public ResponseEntity<ApiResponse<UserAccountDto>> getCurrentUser() {
        return ResponseEntity.ok(ApiResponse.ok(userService.getCurrentUserAccount()));
    }

    @PutMapping("/me/profile")
    @Operation(summary = "Update current user's profile information")
    public ResponseEntity<ApiResponse<UserProfileDto>> updateProfile(
            @Valid @RequestBody UpdateUserProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Profile updated", userService.updateCurrentUserProfile(request)));
    }

    @PutMapping("/me/settings")
    @Operation(summary = "Update current user's application settings")
    public ResponseEntity<ApiResponse<UserSettingsDto>> updateSettings(
            @Valid @RequestBody UpdateUserSettingsRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Settings updated", userService.updateCurrentUserSettings(request)));
    }

    @PutMapping("/me/password")
    @Operation(summary = "Change current user's password")
    public ResponseEntity<ApiResponse<Void>> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(request);
        return ResponseEntity.ok(ApiResponse.okMessage("Password changed successfully"));
    }

    @DeleteMapping("/me")
    @Operation(summary = "Delete current user account and all associated files and data")
    public ResponseEntity<ApiResponse<Void>> deleteAccount() {
        userService.deleteCurrentUserAccount();
        return ResponseEntity.ok(ApiResponse.okMessage("Account and all associated data deleted"));
    }
}

