package com.resumepilot.coverletter.dto;

import com.resumepilot.ai.dto.AiResumeModels.PersonalDetailsDto;
import com.resumepilot.template.ResumeTemplateDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class CoverLetterDtos {

    private CoverLetterDtos() {
    }

    public record GenerateCoverLetterRequest(
            @NotNull(message = "Job description ID is required")
            Long jobDescriptionId,

            Long generatedResumeId,

            Long masterResumeVersionId,

            Long templateId,

            @Size(max = 15)
            String targetLanguage,

            @Size(max = 40)
            String tone,

            @Size(max = 180)
            String recipientName,

            @Size(max = 180)
            String recipientTitle,

            @Size(max = 350)
            String companyAddress,

            @Size(max = 4000)
            String additionalInstructions,

            @Size(max = 255)
            String title
    ) {
    }

    public record UpdateCoverLetterRequest(
            @Size(max = 255) String title,
            Long templateId,
            @Size(max = 40) String status,
            @Size(max = 15) String languageCode,
            @Size(max = 40) String tone,
            @Valid PersonalDetailsDto contactInfo,
            @Size(max = 180) String recipientName,
            @Size(max = 180) String recipientTitle,
            @Size(max = 350) String companyAddress,
            @Size(max = 80) String letterDate,
            @Size(max = 300) String subjectLine,
            @Size(max = 200) String salutation,
            @Size(max = 6000) String openingParagraph,
            List<String> bodyParagraphs,
            @Size(max = 6000) String closingParagraph,
            @Size(max = 150) String signOff,
            @Size(max = 150) String signatureName,
            Boolean createNewVersion,
            @Size(max = 255) String versionNote
    ) {
    }

    public record ImproveCoverLetterRequest(
            @NotBlank(message = "Action type is required")
            @Size(max = 60)
            String actionType,

            @Size(max = 40)
            String tone,

            @Size(max = 2000)
            String additionalInstructions
    ) {
    }

    public record TranslateCoverLetterRequest(
            @NotBlank(message = "Target language code is required")
            @Size(max = 15)
            String targetLanguage,

            @Size(max = 20)
            String mode,

            Boolean preserveTechTermsAndCompanyNames
    ) {
    }

    public record CoverLetterVersionSummaryDto(
            Long id,
            int versionNumber,
            String versionNote,
            Long templateId,
            String languageCode,
            String tone,
            String aiModel,
            Instant createdAt
    ) {
    }

    public record CoverLetterSummaryDto(
            Long id,
            Long jobDescriptionId,
            Long generatedResumeId,
            Long templateId,
            String templateName,
            String title,
            String companyName,
            String jobTitle,
            String languageCode,
            String tone,
            String status,
            int currentVersionNumber,
            Instant lastEditedAt,
            Instant createdAt
    ) {
    }

    public record CoverLetterDto(
            Long id,
            Long jobDescriptionId,
            Long masterResumeVersionId,
            Long generatedResumeId,
            Long activeVersionId,
            int currentVersionNumber,
            Long templateId,
            ResumeTemplateDto template,
            String title,
            String companyName,
            String jobTitle,
            String languageCode,
            String tone,
            String status,
            PersonalDetailsDto contactInfo,
            String recipientName,
            String recipientTitle,
            String companyAddress,
            String letterDate,
            String subjectLine,
            String salutation,
            String openingParagraph,
            List<String> bodyParagraphs,
            String closingParagraph,
            String signOff,
            String signatureName,
            List<String> keywordsHighlighted,
            String tailoringNotes,
            String aiModel,
            String promptVersion,
            List<CoverLetterVersionSummaryDto> versions,
            Instant lastEditedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}

