package com.resumepilot.user.dto;

public record UserSettingsDto(
        Long defaultTemplateId,
        boolean autosaveEnabled,
        int autosaveIntervalSec,
        String preferredAiTone,
        boolean includeAtsWarnings
) {
}

