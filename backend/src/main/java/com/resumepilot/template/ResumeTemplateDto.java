package com.resumepilot.template;

import java.util.Map;

public record ResumeTemplateDto(
        Long id,
        String templateKey,
        String name,
        String description,
        String category,
        boolean atsFriendly,
        Map<String, Object> layoutConfig,
        int displayOrder
) {
}

