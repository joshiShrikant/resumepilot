package com.resumepilot.resume.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.resumepilot.ai.dto.AiResumeModels.PersonalDetailsDto;
import com.resumepilot.template.ResumeTemplateDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class ResumeDtos {

    private ResumeDtos() {
    }

    public record GenerateResumeRequest(
            @NotNull(message = "Job description ID is required")
            Long jobDescriptionId,

            Long templateId,

            Long masterResumeVersionId,

            @Size(max = 4000)
            String additionalInstructions,

            @Size(max = 255)
            String title,

            @Size(max = 15)
            String targetLanguage
    ) {
        public GenerateResumeRequest(
                Long jobDescriptionId,
                Long templateId,
                Long masterResumeVersionId,
                String additionalInstructions,
                String title
        ) {
            this(jobDescriptionId, templateId, masterResumeVersionId, additionalInstructions, title, null);
        }
    }

    public record TranslateResumeRequest(
            @NotBlank(message = "Target language code is required")
            @Size(max = 15)
            String targetLanguage,

            @Size(max = 20)
            String mode,

            Boolean preserveTechTermsAndCompanyNames
    ) {
    }

    public record ResumeSectionDto(
            Long id,
            @NotBlank @Size(max = 60) String sectionType,
            @NotBlank @Size(max = 150) String sectionTitle,
            int displayOrder,
            boolean visible,
            @NotNull JsonNode content
    ) {
    }

    public record UpdateResumeRequest(
            @Size(max = 255) String title,
            Long templateId,
            @Size(max = 40) String status,
            @Valid PersonalDetailsDto contactInfo,
            @Size(max = 6000) String professionalSummary,
            @Valid List<ResumeSectionDto> sections,
            Boolean createNewVersion,
            @Size(max = 255) String versionNote,
            @Size(max = 15) String languageCode
    ) {
        public UpdateResumeRequest(
                String title,
                Long templateId,
                String status,
                PersonalDetailsDto contactInfo,
                String professionalSummary,
                List<ResumeSectionDto> sections,
                Boolean createNewVersion,
                String versionNote
        ) {
            this(title, templateId, status, contactInfo, professionalSummary, sections, createNewVersion, versionNote, null);
        }
    }

    public record RegenerateSectionRequest(
            @NotBlank(message = "Section type is required")
            String sectionType,

            Integer itemIndex,

            @NotBlank(message = "Action type is required")
            String actionType,

            @Size(max = 2000)
            String additionalInstructions,

            String currentText,

            JsonNode currentItem
    ) {
    }

    public record RegenerateSectionResponse(
            String sectionType,
            String actionType,
            String suggestedText,
            List<String> suggestedBullets,
            String rationale,
            List<String> keywordsAligned,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record GeneratedResumeVersionSummaryDto(
            Long id,
            int versionNumber,
            String versionNote,
            Long templateId,
            String languageCode,
            Integer estimatedAtsScore,
            Instant createdAt
    ) {
    }

    public record GeneratedResumeSummaryDto(
            Long id,
            Long jobDescriptionId,
            Long templateId,
            String templateName,
            String title,
            String companyName,
            String jobTitle,
            String languageCode,
            String status,
            Integer estimatedAtsScore,
            int currentVersionNumber,
            Instant lastEditedAt,
            Instant createdAt
    ) {
    }

    public record GeneratedResumeDto(
            Long id,
            Long jobDescriptionId,
            Long masterResumeVersionId,
            Long activeVersionId,
            int currentVersionNumber,
            Long templateId,
            ResumeTemplateDto template,
            String title,
            String companyName,
            String jobTitle,
            String languageCode,
            String status,
            Integer estimatedAtsScore,
            PersonalDetailsDto contactInfo,
            String professionalSummary,
            String tailoringNotes,
            List<ResumeSectionDto> sections,
            List<GeneratedResumeVersionSummaryDto> versions,
            Instant lastEditedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
