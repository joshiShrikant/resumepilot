package com.resumepilot.ai;

import com.resumepilot.ai.dto.AiResumeModels.*;

import java.util.List;

public interface AIProvider {

    String getProviderName();

    String getConfiguredModel();

    ExtractedResumeData extractMasterResume(String rawResumeText, Long userId);

    JobAnalysisAiResult analyzeJobDescription(
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    );

    TailoredResumeAiResult generateResume(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            JobAnalysisAiResult jobAnalysis,
            String additionalInstructions,
            String templateKey,
            String preferredTone,
            Long userId
    );

    SectionRewriteResult improveProfessionalSummary(
            String currentSummary,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    );

    SectionRewriteResult rewriteExperience(
            TailoredExperienceDto experience,
            ExperienceDto masterExperience,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    );

    SectionRewriteResult optimizeProjectDescription(
            TailoredProjectDto project,
            ProjectDto masterProject,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    );

    ResumeEvaluationResult evaluateResume(
            TailoredResumeAiResult resumeContent,
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    );

    CoverLetterAiResult generateCoverLetter(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            TailoredResumeAiResult tailoredResume,
            String recipientName,
            String recipientTitle,
            String tone,
            String targetLanguage,
            String additionalInstructions,
            Long userId
    );

    CoverLetterRefinementResult refineCoverLetter(
            CoverLetterAiResult currentLetter,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String targetLanguage,
            String tone,
            String additionalInstructions,
            Long userId
    );

    TranslatedResumePayload translateResume(
            TranslatedResumePayload sourceResume,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    );

    TranslatedCoverLetterPayload translateCoverLetter(
            TranslatedCoverLetterPayload sourceLetter,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    );

    ScrapedJobNormalizationResult normalizeScrapedJobPosting(
            String rawPageText,
            String hintCompany,
            String hintTitle,
            String hintLocation,
            String sourceUrl,
            Long userId
    );

    ScreeningAnswersAiResult draftScreeningAnswers(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            AutoApplyDefaultsContext applyDefaults,
            List<String> questions,
            Long userId
    );

    MockTestQuestionSetAiResult generateMockTestQuestions(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int mcqCount,
            int codingCount,
            List<String> existingQuestionStems,
            Long userId
    );

    MockCodeEvaluationAiResult evaluateMockTestCode(
            String questionText,
            String programmingLanguage,
            String sampleInput,
            String expectedOutput,
            String referenceSolution,
            String userCode,
            String difficulty,
            Long userId
    );

    MockTestImprovementAiResult generateMockTestImprovementReport(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int totalQuestions,
            int correctCount,
            int wrongCount,
            int unansweredCount,
            int scorePercentage,
            List<SkillBreakdownInput> skillBreakdown,
            List<String> missedTopicsAndNotes,
            Long userId
    );
}

