package com.resumepilot.user.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateUserSettingsRequest(
        Long defaultTemplateId,
        boolean autosaveEnabled,

        @Min(value = 3, message = "Autosave interval must be at least 3 seconds")
        @Max(value = 120, message = "Autosave interval cannot exceed 120 seconds")
        int autosaveIntervalSec,

        @NotBlank(message = "Preferred AI tone is required")
        @Size(max = 50)
        String preferredAiTone,

        boolean includeAtsWarnings
) {
}

