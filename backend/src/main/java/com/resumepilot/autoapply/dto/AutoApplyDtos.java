package com.resumepilot.autoapply.dto;

import com.resumepilot.ai.dto.AiResumeModels.ScreeningQuestionAnswerDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class AutoApplyDtos {

    private AutoApplyDtos() {
    }

    public record CustomQaPair(
            @Size(max = 500) String question,
            @Size(max = 4000) String answer
    ) {
    }

    public record AutoApplyProfileDto(
            Long id,
            String workAuthorization,
            boolean requiresSponsorship,
            String noticePeriod,
            String salaryExpectation,
            boolean willingToRelocate,
            String remotePreference,
            String yearsExperience,
            String currentCompany,
            String currentTitle,
            String city,
            String country,
            String defaultCoverNote,
            List<CustomQaPair> customQaPairs
    ) {
    }

    public record UpdateAutoApplyProfileRequest(
            @Size(max = 160) String workAuthorization,
            Boolean requiresSponsorship,
            @Size(max = 120) String noticePeriod,
            @Size(max = 120) String salaryExpectation,
            Boolean willingToRelocate,
            @Size(max = 80) String remotePreference,
            @Size(max = 40) String yearsExperience,
            @Size(max = 160) String currentCompany,
            @Size(max = 160) String currentTitle,
            @Size(max = 120) String city,
            @Size(max = 120) String country,
            @Size(max = 5000) String defaultCoverNote,
            @Valid List<CustomQaPair> customQaPairs
    ) {
    }

    public record InspectJobUrlRequest(
            @NotBlank(message = "Job posting URL or apply link is required")
            @Size(max = 1000)
            String url
    ) {
    }

    public record ScrapedJobPreviewDto(
            String sourceUrl,
            String applyUrl,
            String atsPlatform,
            String coPilotSupportNote,
            String scrapeStatus,
            String scrapeMessage,
            String companyName,
            String jobTitle,
            String jobLocation,
            String employmentType,
            String descriptionText,
            List<String> detectedQuestions
    ) {
    }

    public record PrepareAutoApplyRequest(
            Long jobDescriptionId,

            @NotBlank(message = "Job URL or apply link is required")
            @Size(max = 1000)
            String sourceUrl,

            @Size(max = 1000)
            String applyUrl,

            @Size(max = 200)
            String companyName,

            @Size(max = 200)
            String jobTitle,

            @Size(max = 150)
            String jobLocation,

            @Size(max = 80)
            String employmentType,

            @Size(max = 40000)
            String descriptionText,

            @Size(max = 40)
            String scrapeStatus,

            @Size(max = 500)
            String scrapeMessage,

            Long generatedResumeId,

            Long templateId,

            @Size(max = 15)
            String targetLanguage,

            Boolean includeCoverLetter,

            Boolean reuseExistingResume,

            List<String> screeningQuestions,

            @Size(max = 2000)
            String additionalInstructions
    ) {
    }

    public record CaptureTabJobRequest(
            @NotBlank(message = "Page URL is required")
            @Size(max = 1000)
            String url,

            @Size(max = 1000)
            String applyUrl,

            @Size(max = 200)
            String companyName,

            @Size(max = 200)
            String jobTitle,

            @Size(max = 150)
            String jobLocation,

            @Size(max = 40000)
            String descriptionText,

            List<String> detectedQuestions
    ) {
    }

    public record AnswerQuestionsRequest(
            List<String> questions,
            @Valid List<ScreeningQuestionAnswerDto> updatedAnswers
    ) {
    }

    public record UpdateAutoApplyStatusRequest(
            @NotBlank(message = "Status is required")
            @Size(max = 40)
            String status,

            Integer fieldsDetectedCount,

            Integer fieldsFilledCount,

            @Size(max = 4000)
            String notes,

            @Size(max = 1000)
            String applyUrl
    ) {
    }

    public record CoPilotCandidateFieldsDto(
            String fullName,
            String firstName,
            String lastName,
            String email,
            String phone,
            String location,
            String city,
            String country,
            String linkedinUrl,
            String githubUrl,
            String portfolioUrl,
            String headline,
            String currentCompany,
            String currentTitle,
            String yearsExperience,
            String workAuthorization,
            boolean requiresSponsorship,
            String noticePeriod,
            String salaryExpectation,
            boolean willingToRelocate,
            String remotePreference,
            String summary,
            String defaultCoverNote
    ) {
    }

    public record CoPilotDocumentsDto(
            Long resumeId,
            String resumeTitle,
            String resumePdfPath,
            String resumeDocxPath,
            String resumeFilename,
            Long coverLetterId,
            String coverLetterTitle,
            String coverLetterPdfPath,
            String coverLetterDocxPath,
            String coverLetterFilename,
            String coverLetterPlainText
    ) {
    }

    public record CoPilotFillPayloadDto(
            CoPilotCandidateFieldsDto candidate,
            CoPilotDocumentsDto documents,
            Map<String, String> customAnswersMap
    ) {
    }

    public record AutoApplyApplicationDto(
            Long id,
            Long jobDescriptionId,
            Long generatedResumeId,
            Long coverLetterId,
            String sourceUrl,
            String applyUrl,
            String atsPlatform,
            String coPilotSupportNote,
            String companyName,
            String jobTitle,
            String jobLocation,
            Integer estimatedAtsScore,
            String scrapeStatus,
            String scrapeMessage,
            String status,
            CoPilotFillPayloadDto fillPayload,
            List<ScreeningQuestionAnswerDto> screeningQa,
            int fieldsDetectedCount,
            int fieldsFilledCount,
            String notes,
            Instant appliedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record AutoApplySummaryStatsDto(
            long total,
            long readyToApply,
            long inReview,
            long applied,
            long needsAction
    ) {
    }

    public record AutoApplyListResponseDto(
            List<AutoApplyApplicationDto> items,
            int page,
            int size,
            long totalElements,
            int totalPages,
            AutoApplySummaryStatsDto stats
    ) {
    }
}
