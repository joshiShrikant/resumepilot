package com.resumepilot.ai.dto;

import java.math.BigDecimal;
import java.util.List;

public final class AiResumeModels {

    private AiResumeModels() {
    }

    public record PersonalDetailsDto(
            String fullName,
            String email,
            String phone,
            String location,
            String linkedinUrl,
            String githubUrl,
            String portfolioUrl,
            String photoUrl,
            Boolean includePhoto
    ) {
        public PersonalDetailsDto(
                String fullName,
                String email,
                String phone,
                String location,
                String linkedinUrl,
                String githubUrl,
                String portfolioUrl
        ) {
            this(fullName, email, phone, location, linkedinUrl, githubUrl, portfolioUrl, null, false);
        }
    }

    public record SkillDto(
            String category,
            String skillName,
            String proficiencyLevel,
            BigDecimal yearsOfExperience
    ) {
    }

    public record ExperienceDto(
            String companyName,
            String jobTitle,
            String location,
            String startDate,
            String endDate,
            boolean current,
            List<String> responsibilities,
            List<String> achievements,
            List<String> technologies
    ) {
    }

    public record ProjectDto(
            String projectName,
            String role,
            String description,
            String startDate,
            String endDate,
            Boolean current,
            List<String> technologies,
            List<String> responsibilities,
            List<String> achievements,
            String projectUrl
    ) {
    }

    public record EducationDto(
            String institution,
            String degree,
            String fieldOfStudy,
            String location,
            String startDate,
            String endDate,
            String gpa,
            String honors
    ) {
    }

    public record CertificationDto(
            String name,
            String issuingOrganization,
            String issueDate,
            String expirationDate,
            String credentialId,
            String credentialUrl
    ) {
    }

    public record ExtractedResumeData(
            PersonalDetailsDto personalDetails,
            String professionalSummary,
            List<SkillDto> skills,
            List<ExperienceDto> experiences,
            List<ProjectDto> projects,
            List<EducationDto> education,
            List<CertificationDto> certifications,
            List<String> awardsAndAchievements,
            List<String> otherInformation
    ) {
    }

    public record MasterResumeSnapshot(
            PersonalDetailsDto personalDetails,
            String professionalSummary,
            List<SkillDto> skills,
            List<ExperienceDto> experiences,
            List<ProjectDto> projects,
            List<EducationDto> education,
            List<CertificationDto> certifications,
            List<String> awardsAndAchievements,
            List<String> otherInformation
    ) {
    }

    public record JobDescriptionContext(
            String companyName,
            String jobTitle,
            String jobLocation,
            String employmentType,
            String descriptionText,
            String additionalInstructions
    ) {
    }

    public record JobAnalysisAiResult(
            List<String> requiredTechnicalSkills,
            List<String> preferredTechnicalSkills,
            String requiredExperienceSummary,
            String preferredExperienceSummary,
            List<String> requiredFrameworks,
            List<String> programmingLanguages,
            List<String> cloudPlatforms,
            List<String> databaseRequirements,
            List<String> domainKnowledge,
            List<String> responsibilities,
            List<String> leadershipRequirements,
            String educationRequirements,
            List<String> softSkills,
            List<String> importantAtsKeywords,
            List<String> matchingSkills,
            List<String> missingSkills,
            List<String> partialMatchingSkills,
            List<String> relevantExperiences,
            List<String> relevantProjects,
            int keywordCoveragePct,
            String experienceAlignmentSummary,
            List<String> potentialGaps,
            List<String> improvementSuggestions,
            int estimatedAtsScore,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record SkillCategoryGroupDto(
            String category,
            List<String> skills
    ) {
    }

    public record TailoredExperienceDto(
            String companyName,
            String jobTitle,
            String location,
            String startDate,
            String endDate,
            boolean current,
            List<String> bullets,
            List<String> technologies
    ) {
    }

    public record TailoredProjectDto(
            String projectName,
            String role,
            String description,
            List<String> bullets,
            List<String> technologies,
            String projectUrl
    ) {
    }

    public record TailoredResumeAiResult(
            String professionalSummary,
            List<SkillCategoryGroupDto> skillGroups,
            List<TailoredExperienceDto> experiences,
            List<TailoredProjectDto> projects,
            List<EducationDto> education,
            List<CertificationDto> certifications,
            List<String> awardsAndAchievements,
            List<String> otherInformation,
            List<String> prioritizedKeywordsUsed,
            List<String> unaddressedMissingSkills,
            String tailoringNotes,
            int estimatedAtsScore,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record SectionRewriteResult(
            String sectionType,
            String suggestedText,
            List<String> suggestedBullets,
            String rationale,
            List<String> keywordsAligned,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record ResumeEvaluationResult(
            int estimatedAtsScore,
            int factualAlignmentScore,
            List<String> strengths,
            List<String> warnings,
            List<String> suggestions,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record CoverLetterAiResult(
            String subjectLine,
            String salutation,
            String openingParagraph,
            List<String> bodyParagraphs,
            String closingParagraph,
            String signOff,
            List<String> keywordsHighlighted,
            String tailoringNotes,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record CoverLetterRefinementResult(
            String actionType,
            String suggestedSubjectLine,
            String suggestedSalutation,
            String suggestedOpeningParagraph,
            List<String> suggestedBodyParagraphs,
            String suggestedClosingParagraph,
            String suggestedSignOff,
            String rationale,
            List<String> keywordsAligned,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record TranslatedSectionPayload(
            String sectionType,
            String sectionTitle,
            int displayOrder,
            boolean visible,
            List<SkillCategoryGroupDto> skillGroups,
            List<TailoredExperienceDto> experiences,
            List<TailoredProjectDto> projects,
            List<EducationDto> education,
            List<CertificationDto> certifications,
            List<String> flatItems,
            String customText
    ) {
    }

    public record TranslatedResumePayload(
            String professionalSummary,
            List<TranslatedSectionPayload> sections,
            String translationNotes,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record TranslatedCoverLetterPayload(
            String subjectLine,
            String salutation,
            String openingParagraph,
            List<String> bodyParagraphs,
            String closingParagraph,
            String signOff,
            String letterDate,
            String translationNotes,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record AutoApplyDefaultsContext(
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
            String defaultCoverNote
    ) {
    }

    public record ScreeningQuestionAnswerDto(
            String question,
            String answer,
            String confidence,
            String sourceBasis
    ) {
    }

    public record ScreeningAnswersAiResult(
            List<ScreeningQuestionAnswerDto> answers,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record ScrapedJobNormalizationResult(
            String companyName,
            String jobTitle,
            String jobLocation,
            String employmentType,
            String cleanDescriptionText
    ) {
    }

    public record GeneratedMockQuestionItem(
            String questionType,
            String topicSkill,
            String difficulty,
            String questionText,
            List<String> options,
            Integer correctOptionIndex,
            String explanation,
            String programmingLanguage,
            String starterCode,
            String sampleInput,
            String expectedOutput,
            String referenceSolution
    ) {
    }

    public record MockTestQuestionSetAiResult(
            List<GeneratedMockQuestionItem> questions,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record MockCodeEvaluationAiResult(
            boolean passed,
            int score,
            String feedback,
            String timeComplexity,
            String spaceComplexity,
            List<String> improvements,
            String modelUsed,
            String promptVersion
    ) {
    }

    public record SkillBreakdownInput(
            String topicSkill,
            int correctCount,
            int totalCount,
            int accuracyPct
    ) {
    }

    public record MockTestImprovementAiResult(
            String overallVerdict,
            List<String> strengths,
            List<String> weakTopics,
            List<String> improvementSuggestions,
            List<String> recommendedPracticePlan,
            String modelUsed,
            String promptVersion
    ) {
    }
}

