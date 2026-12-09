package com.resumepilot.document;

import com.resumepilot.ai.dto.AiResumeModels.PersonalDetailsDto;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import com.resumepilot.coverletter.dto.CoverLetterDtos.CoverLetterDto;
import com.resumepilot.document.ResumeRenderModel.TemplateStyle;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class CoverLetterRenderModelBuilder {

    private final ResumeRenderModelBuilder resumeRenderModelBuilder;

    public CoverLetterRenderModel build(CoverLetterDto letter) {
        TemplateStyle style = resumeRenderModelBuilder.resolveStyle(letter.template());
        SupportedLanguage lang = LanguageCatalog.resolve(letter.languageCode());
        PersonalDetailsDto contact = letter.contactInfo();

        String fullName = contact != null && notBlank(contact.fullName())
                ? contact.fullName().trim()
                : (notBlank(letter.signatureName()) ? letter.signatureName().trim() : letter.title());

        List<String> contactItems = new ArrayList<>();
        if (contact != null) {
            if (notBlank(contact.email())) contactItems.add(contact.email().trim());
            if (notBlank(contact.phone())) contactItems.add(contact.phone().trim());
            if (notBlank(contact.location())) contactItems.add(contact.location().trim());
            if (notBlank(contact.linkedinUrl())) contactItems.add(cleanUrlDisplay(contact.linkedinUrl()));
            if (notBlank(contact.githubUrl())) contactItems.add(cleanUrlDisplay(contact.githubUrl()));
            if (notBlank(contact.portfolioUrl())) contactItems.add(cleanUrlDisplay(contact.portfolioUrl()));
        }

        List<String> recipientLines = new ArrayList<>();
        if (notBlank(letter.recipientName())) {
            recipientLines.add(letter.recipientName().trim());
        }
        if (notBlank(letter.recipientTitle())) {
            recipientLines.add(letter.recipientTitle().trim());
        }
        if (notBlank(letter.companyName())) {
            recipientLines.add(letter.companyName().trim());
        }
        if (notBlank(letter.companyAddress())) {
            for (String line : letter.companyAddress().split("\\r?\\n")) {
                if (!line.isBlank()) {
                    recipientLines.add(line.trim());
                }
            }
        }

        String letterDate = notBlank(letter.letterDate())
                ? letter.letterDate().trim()
                : LanguageCatalog.formatLocaleDate(LocalDate.now(), lang.code());

        String subjectLine = notBlank(letter.subjectLine())
                ? letter.subjectLine().trim()
                : lang.subjectPrefix() + " " + (letter.jobTitle() != null ? letter.jobTitle() : "");

        String salutation = notBlank(letter.salutation())
                ? letter.salutation().trim()
                : lang.defaultSalutation();

        String opening = letter.openingParagraph() != null ? letter.openingParagraph().trim() : "";
        List<String> bodies = letter.bodyParagraphs() != null
                ? letter.bodyParagraphs().stream().map(String::trim).filter(s -> !s.isBlank()).toList()
                : List.of();
        String closing = letter.closingParagraph() != null ? letter.closingParagraph().trim() : "";
        String signOff = notBlank(letter.signOff()) ? letter.signOff().trim() : lang.defaultSignOff();
        String signatureName = notBlank(letter.signatureName()) ? letter.signatureName().trim() : fullName;

        return new CoverLetterRenderModel(
                fullName,
                contactItems,
                lang.code(),
                letterDate,
                recipientLines,
                subjectLine,
                salutation,
                opening,
                bodies,
                closing,
                signOff,
                signatureName,
                style
        );
    }

    private String cleanUrlDisplay(String url) {
        if (!notBlank(url)) return "";
        return url.trim().replaceFirst("^https?://(www\\.)?", "");
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}

