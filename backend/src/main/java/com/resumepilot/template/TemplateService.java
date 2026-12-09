package com.resumepilot.template;

import com.fasterxml.jackson.core.type.TypeReference;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.template.dto.CreateTemplateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TemplateService {

    private final ResumeTemplateRepository templateRepository;
    private final JsonUtils jsonUtils;

    @Transactional(readOnly = true)
    public List<ResumeTemplateDto> listActiveTemplates() {
        return templateRepository.findByActiveTrueOrderByDisplayOrderAsc().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ResumeTemplateDto getTemplateById(Long id) {
        return toDto(getEntityById(id));
    }

    @Transactional(readOnly = true)
    public ResumeTemplate getEntityById(Long id) {
        return templateRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resume template not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public ResumeTemplate resolveTemplateOrDefault(Long templateId) {
        if (templateId != null) {
            return getEntityById(templateId);
        }
        return templateRepository.findByTemplateKey("modern-professional")
                .orElseGet(() -> templateRepository.findByActiveTrueOrderByDisplayOrderAsc().stream()
                        .findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("No active resume templates configured")));
    }

    @Transactional
    public ResumeTemplateDto createTemplate(CreateTemplateRequest request) {
        String cleanName = TextSanitizer.stripHtml(request.name()).trim();
        String category = request.category() != null && !request.category().isBlank()
                ? TextSanitizer.stripHtml(request.category()).trim().toUpperCase(Locale.ROOT)
                : "CUSTOM";
        String description = request.description() != null
                ? TextSanitizer.stripHtml(request.description()).trim()
                : "";

        Map<String, Object> config = normalizeLayoutConfig(request.layoutConfig());
        int nextOrder = templateRepository.findByActiveTrueOrderByDisplayOrderAsc().stream()
                .mapToInt(ResumeTemplate::getDisplayOrder)
                .max()
                .orElse(0) + 1;

        ResumeTemplate entity = ResumeTemplate.builder()
                .templateKey(generateUniqueKey(cleanName))
                .name(cleanName)
                .description(description)
                .category(category)
                .atsFriendly(request.atsFriendly())
                .layoutConfigJson(jsonUtils.toJson(config))
                .active(true)
                .displayOrder(nextOrder)
                .build();

        return toDto(templateRepository.save(entity));
    }

    public ResumeTemplateDto toDto(ResumeTemplate template) {
        Map<String, Object> config = jsonUtils.fromJson(
                template.getLayoutConfigJson(),
                new TypeReference<>() {},
                Collections.emptyMap()
        );
        return new ResumeTemplateDto(
                template.getId(),
                template.getTemplateKey(),
                template.getName(),
                template.getDescription(),
                template.getCategory(),
                template.isAtsFriendly(),
                config,
                template.getDisplayOrder()
        );
    }

    private Map<String, Object> normalizeLayoutConfig(Map<String, Object> incoming) {
        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("accentColor", "#1E3A8A");
        cfg.put("secondaryColor", "#475569");
        cfg.put("fontFamily", "Helvetica");
        cfg.put("headerAlignment", "LEFT");
        cfg.put("sectionDivider", "LINE");
        cfg.put("headingSizePt", 11);
        cfg.put("bodySizePt", 10);
        cfg.put("marginInches", 0.65);
        if (incoming != null) {
            incoming.forEach((k, v) -> {
                if (v != null && (!(v instanceof String s) || !s.isBlank())) {
                    cfg.put(k, v);
                }
            });
        }
        return cfg;
    }

    private String generateUniqueKey(String name) {
        String slug = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.isBlank()) {
            slug = "custom-template";
        }
        if (slug.length() > 60) {
            slug = slug.substring(0, 60);
        }
        String candidate = slug;
        while (templateRepository.existsByTemplateKey(candidate)) {
            String suffix = "-" + UUID.randomUUID().toString().substring(0, 6);
            String base = slug.length() > 70 ? slug.substring(0, 70) : slug;
            candidate = base + suffix;
        }
        return candidate;
    }
}

