package com.resumepilot.ai;

import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.configuration.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

@Primary
@Service
@RequiredArgsConstructor
public class AiProviderRouter implements AIProvider {

    private final AppProperties appProperties;
    private final GeminiAIProvider geminiAIProvider;
    private final MockAIProvider mockAIProvider;

    public AIProvider resolveActiveProvider() {
        String configured = appProperties.ai() != null && appProperties.ai().provider() != null
                ? appProperties.ai().provider().trim().toLowerCase()
                : "mock";
        if ("gemini".equals(configured)) {
            return geminiAIProvider;
        }
        return mockAIProvider;
    }

    @Override
    public String getProviderName() {
        return resolveActiveProvider().getProviderName();
    }

    @Override
    public String getConfiguredModel() {
        return resolveActiveProvider().getConfiguredModel();
    }

    @Override
    public ExtractedResumeData extractMasterResume(String rawResumeText, Long userId) {
        return resolveActiveProvider().extractMasterResume(rawResumeText, userId);
    }

    @Override
    public JobAnalysisAiResult analyzeJobDescription(JobDescriptionContext jobContext, MasterResumeSnapshot masterResume, Long userId) {
        return resolveActiveProvider().analyzeJobDescription(jobContext, masterResume, userId);
    }

    @Override
    public TailoredResumeAiResult generateResume(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            JobAnalysisAiResult jobAnalysis,
            String additionalInstructions,
            String templateKey,
            String preferredTone,
            Long userId
    ) {
        return resolveActiveProvider().generateResume(
                masterResume, jobContext, jobAnalysis, additionalInstructions, templateKey, preferredTone, userId
        );
    }

    @Override
    public SectionRewriteResult improveProfessionalSummary(
            String currentSummary,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        return resolveActiveProvider().improveProfessionalSummary(
                currentSummary, masterResume, jobContext, actionType, additionalInstructions, userId
        );
    }

    @Override
    public SectionRewriteResult rewriteExperience(
            TailoredExperienceDto experience,
            ExperienceDto masterExperience,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        return resolveActiveProvider().rewriteExperience(
                experience, masterExperience, jobContext, actionType, additionalInstructions, userId
        );
    }

    @Override
    public SectionRewriteResult optimizeProjectDescription(
            TailoredProjectDto project,
            ProjectDto masterProject,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        return resolveActiveProvider().optimizeProjectDescription(
                project, masterProject, jobContext, actionType, additionalInstructions, userId
        );
    }

    @Override
    public ResumeEvaluationResult evaluateResume(
            TailoredResumeAiResult resumeContent,
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    ) {
        return resolveActiveProvider().evaluateResume(resumeContent, jobContext, masterResume, userId);
    }

    @Override
    public CoverLetterAiResult generateCoverLetter(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            TailoredResumeAiResult tailoredResume,
            String recipientName,
            String recipientTitle,
            String tone,
            String targetLanguage,
            String additionalInstructions,
            Long userId
    ) {
        return resolveActiveProvider().generateCoverLetter(
                masterResume, jobContext, tailoredResume, recipientName, recipientTitle,
                tone, targetLanguage, additionalInstructions, userId
        );
    }

    @Override
    public CoverLetterRefinementResult refineCoverLetter(
            CoverLetterAiResult currentLetter,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String targetLanguage,
            String tone,
            String additionalInstructions,
            Long userId
    ) {
        return resolveActiveProvider().refineCoverLetter(
                currentLetter, masterResume, jobContext, actionType,
                targetLanguage, tone, additionalInstructions, userId
        );
    }

    @Override
    public TranslatedResumePayload translateResume(
            TranslatedResumePayload sourceResume,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    ) {
        return resolveActiveProvider().translateResume(
                sourceResume, sourceLanguage, targetLanguage, preserveTechTermsAndCompanyNames, userId
        );
    }

    @Override
    public TranslatedCoverLetterPayload translateCoverLetter(
            TranslatedCoverLetterPayload sourceLetter,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    ) {
        return resolveActiveProvider().translateCoverLetter(
                sourceLetter, sourceLanguage, targetLanguage, preserveTechTermsAndCompanyNames, userId
        );
    }

    @Override
    public ScrapedJobNormalizationResult normalizeScrapedJobPosting(
            String rawPageText,
            String hintCompany,
            String hintTitle,
            String hintLocation,
            String sourceUrl,
            Long userId
    ) {
        return resolveActiveProvider().normalizeScrapedJobPosting(
                rawPageText, hintCompany, hintTitle, hintLocation, sourceUrl, userId
        );
    }

    @Override
    public ScreeningAnswersAiResult draftScreeningAnswers(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            AutoApplyDefaultsContext applyDefaults,
            java.util.List<String> questions,
            Long userId
    ) {
        return resolveActiveProvider().draftScreeningAnswers(
                masterResume, jobContext, applyDefaults, questions, userId
        );
    }

    @Override
    public MockTestQuestionSetAiResult generateMockTestQuestions(
            String jobPosition,
            java.util.List<String> skills,
            String difficulty,
            int mcqCount,
            int codingCount,
            java.util.List<String> existingQuestionStems,
            Long userId
    ) {
        return resolveActiveProvider().generateMockTestQuestions(
                jobPosition, skills, difficulty, mcqCount, codingCount, existingQuestionStems, userId
        );
    }

    @Override
    public MockCodeEvaluationAiResult evaluateMockTestCode(
            String questionText,
            String programmingLanguage,
            String sampleInput,
            String expectedOutput,
            String referenceSolution,
            String userCode,
            String difficulty,
            Long userId
    ) {
        return resolveActiveProvider().evaluateMockTestCode(
                questionText, programmingLanguage, sampleInput, expectedOutput, referenceSolution, userCode, difficulty, userId
        );
    }

    @Override
    public MockTestImprovementAiResult generateMockTestImprovementReport(
            String jobPosition,
            java.util.List<String> skills,
            String difficulty,
            int totalQuestions,
            int correctCount,
            int wrongCount,
            int unansweredCount,
            int scorePercentage,
            java.util.List<SkillBreakdownInput> skillBreakdown,
            java.util.List<String> missedTopicsAndNotes,
            Long userId
    ) {
        return resolveActiveProvider().generateMockTestImprovementReport(
                jobPosition, skills, difficulty, totalQuestions, correctCount, wrongCount,
                unansweredCount, scorePercentage, skillBreakdown, missedTopicsAndNotes, userId
        );
    }
}

