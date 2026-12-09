package com.resumepilot.template.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Map;

public record CreateTemplateRequest(
        @NotBlank(message = "Template name is required")
        @Size(max = 150)
        String name,
        @Size(max = 80)
        String category,
        @Size(max = 2000)
        String description,
        boolean atsFriendly,
        Map<String, Object> layoutConfig
) {
}

