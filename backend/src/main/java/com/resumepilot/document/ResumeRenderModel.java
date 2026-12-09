package com.resumepilot.document;

import java.util.List;

public record ResumeRenderModel(
        String fullName,
        List<String> contactItems,
        String languageCode,
        String summaryHeading,
        String professionalSummary,
        List<RenderSection> sections,
        TemplateStyle style,
        String photoUrl,
        boolean includePhoto
) {
    public ResumeRenderModel(
            String fullName,
            List<String> contactItems,
            String languageCode,
            String summaryHeading,
            String professionalSummary,
            List<RenderSection> sections,
            TemplateStyle style
    ) {
        this(fullName, contactItems, languageCode, summaryHeading, professionalSummary, sections, style, null, false);
    }
    public record TemplateStyle(
            String templateKey,
            String accentHex,
            String secondaryHex,
            boolean serifFont,
            boolean centeredHeader,
            float headingSizePt,
            float bodySizePt,
            float marginInches
    ) {
    }

    public record RenderSection(
            String sectionType,
            String title,
            List<RenderEntry> entries,
            List<String> flatLines
    ) {
    }

    public record RenderEntry(
            String primaryHeading,
            String secondaryMeta,
            String dateRange,
            String subDescription,
            List<String> bullets,
            String techLine
    ) {
    }
}
