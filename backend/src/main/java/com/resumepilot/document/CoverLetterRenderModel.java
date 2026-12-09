package com.resumepilot.document;

import com.resumepilot.document.ResumeRenderModel.TemplateStyle;

import java.util.List;

public record CoverLetterRenderModel(
        String fullName,
        List<String> contactItems,
        String languageCode,
        String letterDate,
        List<String> recipientLines,
        String subjectLine,
        String salutation,
        String openingParagraph,
        List<String> bodyParagraphs,
        String closingParagraph,
        String signOff,
        String signatureName,
        TemplateStyle style
) {
}

