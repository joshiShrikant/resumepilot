package com.resumepilot.document;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.MissingNode;
import com.resumepilot.ai.dto.AiResumeModels.PersonalDetailsDto;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import com.resumepilot.document.ResumeRenderModel.*;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeDto;
import com.resumepilot.resume.dto.ResumeDtos.ResumeSectionDto;
import com.resumepilot.template.ResumeTemplateDto;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@Component
public class ResumeRenderModelBuilder {

    public ResumeRenderModel build(GeneratedResumeDto resume) {
        TemplateStyle style = resolveStyle(resume.template());
        SupportedLanguage lang = LanguageCatalog.resolve(resume.languageCode());
        PersonalDetailsDto contact = resume.contactInfo();

        String fullName = contact != null && notBlank(contact.fullName()) ? contact.fullName().trim() : resume.title();
        List<String> contactItems = new ArrayList<>();
        if (contact != null) {
            if (notBlank(contact.email())) contactItems.add(contact.email().trim());
            if (notBlank(contact.phone())) contactItems.add(contact.phone().trim());
            if (notBlank(contact.location())) contactItems.add(contact.location().trim());
            if (notBlank(contact.linkedinUrl())) contactItems.add(cleanUrlDisplay(contact.linkedinUrl()));
            if (notBlank(contact.githubUrl())) contactItems.add(cleanUrlDisplay(contact.githubUrl()));
            if (notBlank(contact.portfolioUrl())) contactItems.add(cleanUrlDisplay(contact.portfolioUrl()));
        }

        List<RenderSection> renderSections = new ArrayList<>();
        if (resume.sections() != null) {
            resume.sections().stream()
                    .filter(ResumeSectionDto::visible)
                    .sorted(Comparator.comparingInt(ResumeSectionDto::displayOrder))
                    .forEach(sec -> {
                        RenderSection rendered = mapSection(sec, lang);
                        if (!rendered.entries().isEmpty() || !rendered.flatLines().isEmpty()) {
                            renderSections.add(rendered);
                        }
                    });
        }

        boolean includePhoto = contact != null && Boolean.TRUE.equals(contact.includePhoto()) && notBlank(contact.photoUrl());
        String photoUrl = includePhoto ? contact.photoUrl().trim() : null;

        return new ResumeRenderModel(
                fullName,
                contactItems,
                lang.code(),
                lang.summaryHeading().toUpperCase(),
                resume.professionalSummary() != null ? resume.professionalSummary().trim() : "",
                renderSections,
                style,
                photoUrl,
                includePhoto
        );
    }

    private RenderSection mapSection(ResumeSectionDto sec, SupportedLanguage lang) {
        String type = sec.sectionType() != null ? sec.sectionType().toUpperCase() : "CUSTOM";
        String sectionTitle = LanguageCatalog.formatSectionTitle(type, sec.sectionTitle(), lang.code());
        JsonNode content = sec.content() != null ? sec.content() : MissingNode.getInstance();
        List<RenderEntry> entries = new ArrayList<>();
        List<String> flatLines = new ArrayList<>();

        switch (type) {
            case "SKILLS" -> {
                JsonNode groups = content.path("groups");
                if (groups.isArray()) {
                    for (JsonNode g : groups) {
                        String category = LanguageCatalog.formatSkillCategory(g.path("category").asText("OTHER"), lang.code());
                        List<String> skills = readStringArray(g.path("skills"));
                        if (!skills.isEmpty()) {
                            flatLines.add(category + ": " + String.join(", ", skills));
                        }
                    }
                }
            }
            case "EXPERIENCE" -> {
                JsonNode items = content.path("items");
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        String title = item.path("jobTitle").asText("");
                        String company = item.path("companyName").asText("");
                        String location = item.path("location").asText("");
                        String start = item.path("startDate").asText("");
                        String end = item.path("current").asBoolean(false)
                                ? lang.presentLabel()
                                : item.path("endDate").asText("");
                        String dateRange = buildDateRange(start, end);
                        String secondary = notBlank(location) ? company + " - " + location : company;
                        List<String> bullets = readStringArray(item.path("bullets"));
                        List<String> techs = readStringArray(item.path("technologies"));
                        String techLine = techs.isEmpty() ? "" : lang.technologiesLabel() + ": " + String.join(", ", techs);
                        entries.add(new RenderEntry(title, secondary, dateRange, "", bullets, techLine));
                    }
                }
            }
            case "PROJECTS" -> {
                JsonNode items = content.path("items");
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        String name = item.path("projectName").asText("");
                        String role = item.path("role").asText("");
                        String url = item.path("projectUrl").asText("");
                        String desc = item.path("description").asText("");
                        List<String> bullets = readStringArray(item.path("bullets"));
                        List<String> techs = readStringArray(item.path("technologies"));
                        String techLine = techs.isEmpty() ? "" : lang.techStackLabel() + ": " + String.join(", ", techs);
                        entries.add(new RenderEntry(name, role, cleanUrlDisplay(url), desc, bullets, techLine));
                    }
                }
            }
            case "EDUCATION" -> {
                JsonNode items = content.path("items");
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        String degree = item.path("degree").asText("");
                        String field = item.path("fieldOfStudy").asText("");
                        String heading = notBlank(field)
                                ? ("-".equals(lang.degreeConnector()) ? degree + " (" + field + ")" : degree + " " + lang.degreeConnector() + " " + field)
                                : degree;
                        String inst = item.path("institution").asText("");
                        String loc = item.path("location").asText("");
                        String secondary = notBlank(loc) ? inst + ", " + loc : inst;
                        String dateRange = buildDateRange(item.path("startDate").asText(""), item.path("endDate").asText(""));
                        String gpa = item.path("gpa").asText("");
                        String honors = item.path("honors").asText("");
                        StringBuilder sub = new StringBuilder();
                        if (notBlank(gpa)) sub.append(lang.gpaLabel()).append(": ").append(gpa);
                        if (notBlank(honors)) {
                            if (!sub.isEmpty()) sub.append(" | ");
                            sub.append(honors);
                        }
                        entries.add(new RenderEntry(heading, secondary, dateRange, sub.toString(), List.of(), ""));
                    }
                }
            }
            case "CERTIFICATIONS" -> {
                JsonNode items = content.path("items");
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        String name = item.path("name").asText("");
                        String org = item.path("issuingOrganization").asText("");
                        String date = item.path("issueDate").asText("");
                        String cred = item.path("credentialId").asText("");
                        StringBuilder line = new StringBuilder(name);
                        if (notBlank(org)) line.append(" - ").append(org);
                        if (notBlank(date)) line.append(" (").append(date).append(")");
                        if (notBlank(cred)) line.append(" [ID: ").append(cred).append("]");
                        if (!line.isEmpty()) flatLines.add(line.toString());
                    }
                }
            }
            default -> {
                JsonNode items = content.path("items");
                if (items.isArray()) {
                    flatLines.addAll(readStringArray(items));
                }
                String text = content.path("text").asText("");
                if (notBlank(text)) {
                    flatLines.add(text);
                }
            }
        }

        return new RenderSection(type, sectionTitle, entries, flatLines);
    }

    public TemplateStyle resolveStyle(ResumeTemplateDto template) {
        if (template == null || template.layoutConfig() == null) {
            return new TemplateStyle("modern-professional", "1E3A8A", "475569", false, false, 11f, 10f, 0.65f);
        }
        Map<String, Object> cfg = template.layoutConfig();
        String accent = String.valueOf(cfg.getOrDefault("accentColor", "#1E3A8A")).replace("#", "");
        String secondary = String.valueOf(cfg.getOrDefault("secondaryColor", "#475569")).replace("#", "");
        String font = String.valueOf(cfg.getOrDefault("fontFamily", "Helvetica"));
        String align = String.valueOf(cfg.getOrDefault("headerAlignment", "LEFT"));
        float headingPt = toFloat(cfg.get("headingSizePt"), 11f);
        float bodyPt = toFloat(cfg.get("bodySizePt"), 10f);
        float marginIn = toFloat(cfg.get("marginInches"), 0.65f);
        return new TemplateStyle(
                template.templateKey(),
                accent,
                secondary,
                "Times".equalsIgnoreCase(font),
                "CENTER".equalsIgnoreCase(align),
                headingPt,
                bodyPt,
                marginIn
        );
    }

    private float toFloat(Object val, float fallback) {
        if (val instanceof Number n) return n.floatValue();
        try {
            return val != null ? Float.parseFloat(val.toString()) : fallback;
        } catch (Exception e) {
            return fallback;
        }
    }

    private List<String> readStringArray(JsonNode node) {
        List<String> list = new ArrayList<>();
        if (node != null && node.isArray()) {
            for (JsonNode n : node) {
                String text = n.asText("").trim();
                if (!text.isEmpty()) list.add(text);
            }
        }
        return list;
    }

    private String buildDateRange(String start, String end) {
        if (notBlank(start) && notBlank(end)) return start + " - " + end;
        if (notBlank(start)) return start;
        return notBlank(end) ? end : "";
    }

    private String cleanUrlDisplay(String url) {
        if (!notBlank(url)) return "";
        return url.trim().replaceFirst("^https?://(www\\.)?", "");
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
