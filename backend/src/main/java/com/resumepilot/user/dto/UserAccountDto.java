package com.resumepilot.user.dto;

public record UserAccountDto(
        Long id,
        String email,
        String fullName,
        String role,
        UserProfileDto profile,
        UserSettingsDto settings
) {
}

