package com.resumepilot.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ai.prompt.PromptTemplateRegistry;
import com.resumepilot.ai.prompt.PromptTemplateRegistry.PromptType;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.AiProviderException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class GeminiAIProvider implements AIProvider {

    private static final String DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";
    private static final List<String> FALLBACK_GEMINI_MODELS = List.of(
            "gemini-3-flash-preview",
            "gemini-flash-lite-latest",
            "gemini-3.6-flash",
            "gemini-3.5-flash",
            "gemini-3.5-flash-lite",
            "gemini-3.1-flash-lite-preview",
            "gemini-3.7-flash",
            "gemini-3.8-flash"
    );

    private final RestClient.Builder restClientBuilder;
    private final AppProperties appProperties;
    private final PromptTemplateRegistry promptRegistry;
    private final AiResponseValidator responseValidator;
    private final AiLoggingService aiLoggingService;
    private final ObjectMapper objectMapper;

    @Override
    public String getProviderName() {
        return "gemini";
    }

    @Override
    public String getConfiguredModel() {
        if (appProperties.ai() != null && appProperties.ai().gemini() != null
                && appProperties.ai().gemini().model() != null
                && !appProperties.ai().gemini().model().isBlank()) {
            return normalizeModelId(appProperties.ai().gemini().model());
        }
        return DEFAULT_GEMINI_MODEL;
    }

    private String normalizeModelId(String raw) {
        if (raw == null || raw.isBlank()) {
            return DEFAULT_GEMINI_MODEL;
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("models/")) {
            trimmed = trimmed.substring("models/".length()).trim();
        }
        return trimmed.isEmpty() ? DEFAULT_GEMINI_MODEL : trimmed;
    }

    @Override
    public ExtractedResumeData extractMasterResume(String rawResumeText, Long userId) {
        String userPrompt = "Extract structured professional profile JSON from the following resume text:\n\n"
                + safeTruncate(rawResumeText, 28000);
        GeminiCallResult call = invokeGemini(
                PromptType.RESUME_EXTRACTION, "EXTRACT_MASTER_RESUME", userPrompt, userId, "MasterResumeExtraction"
        );
        return responseValidator.parseJsonSafely(call.text(), ExtractedResumeData.class, "extractMasterResume");
    }

    @Override
    public JobAnalysisAiResult analyzeJobDescription(
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    ) {
        String userPrompt = toJsonPayload(Map.of(
                "jobDescription", jobContext,
                "masterResume", sanitizeMasterForAi(masterResume)
        ));
        GeminiCallResult call = invokeGemini(
                PromptType.JD_ANALYSIS, "ANALYZE_JOB_DESCRIPTION", userPrompt, userId,
                "Company=" + jobContext.companyName() + ",Role=" + jobContext.jobTitle()
        );
        JobAnalysisAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), JobAnalysisAiResult.class, "analyzeJobDescription"
        );
        return new JobAnalysisAiResult(
                nonNull(parsed.requiredTechnicalSkills()),
                nonNull(parsed.preferredTechnicalSkills()),
                parsed.requiredExperienceSummary(),
                parsed.preferredExperienceSummary(),
                nonNull(parsed.requiredFrameworks()),
                nonNull(parsed.programmingLanguages()),
                nonNull(parsed.cloudPlatforms()),
                nonNull(parsed.databaseRequirements()),
                nonNull(parsed.domainKnowledge()),
                nonNull(parsed.responsibilities()),
                nonNull(parsed.leadershipRequirements()),
                parsed.educationRequirements(),
                nonNull(parsed.softSkills()),
                nonNull(parsed.importantAtsKeywords()),
                nonNull(parsed.matchingSkills()),
                nonNull(parsed.missingSkills()),
                nonNull(parsed.partialMatchingSkills()),
                nonNull(parsed.relevantExperiences()),
                nonNull(parsed.relevantProjects()),
                Math.max(0, Math.min(100, parsed.keywordCoveragePct())),
                parsed.experienceAlignmentSummary(),
                nonNull(parsed.potentialGaps()),
                nonNull(parsed.improvementSuggestions()),
                Math.max(0, Math.min(100, parsed.estimatedAtsScore())),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.JD_ANALYSIS)
        );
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
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("masterResume", sanitizeMasterForAi(masterResume));
        payload.put("jobContext", jobContext);
        payload.put("jobAnalysis", jobAnalysis);
        payload.put("templateKey", templateKey);
        payload.put("preferredTone", preferredTone);
        payload.put("additionalInstructions", additionalInstructions == null ? "" : additionalInstructions);

        GeminiCallResult call = invokeGemini(
                PromptType.COMPLETE_RESUME_GENERATION, "GENERATE_TAILORED_RESUME",
                toJsonPayload(payload), userId,
                "Template=" + templateKey + ",Role=" + jobContext.jobTitle()
        );
        TailoredResumeAiResult raw = responseValidator.parseJsonSafely(
                call.text(), TailoredResumeAiResult.class, "generateResume"
        );
        TailoredResumeAiResult enriched = new TailoredResumeAiResult(
                raw.professionalSummary(),
                raw.skillGroups(),
                raw.experiences(),
                raw.projects(),
                raw.education(),
                raw.certifications(),
                raw.awardsAndAchievements(),
                raw.otherInformation(),
                raw.prioritizedKeywordsUsed(),
                raw.unaddressedMissingSkills(),
                raw.tailoringNotes(),
                raw.estimatedAtsScore(),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.COMPLETE_RESUME_GENERATION)
        );
        return responseValidator.enforceFactualIntegrity(enriched, masterResume);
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
        Map<String, Object> payload = Map.of(
                "actionType", actionType == null ? "IMPROVE_WRITING" : actionType,
                "currentSummary", currentSummary == null ? "" : currentSummary,
                "verifiedSkills", masterResume.skills() == null ? List.of() : masterResume.skills(),
                "jobContext", jobContext == null ? Map.of() : jobContext,
                "additionalInstructions", additionalInstructions == null ? "" : additionalInstructions
        );
        GeminiCallResult call = invokeGemini(
                PromptType.PROFESSIONAL_SUMMARY_GENERATION, "IMPROVE_SUMMARY_" + actionType,
                toJsonPayload(payload), userId, "SummaryAction=" + actionType
        );
        SectionRewriteResult parsed = responseValidator.parseJsonSafely(
                call.text(), SectionRewriteResult.class, "improveProfessionalSummary"
        );
        return new SectionRewriteResult(
                "SUMMARY",
                parsed.suggestedText(),
                nonNull(parsed.suggestedBullets()),
                parsed.rationale(),
                nonNull(parsed.keywordsAligned()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.PROFESSIONAL_SUMMARY_GENERATION)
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
        Map<String, Object> payload = Map.of(
                "actionType", actionType == null ? "REWRITE_BULLETS" : actionType,
                "currentExperience", experience,
                "verifiedMasterExperience", masterExperience == null ? experience : masterExperience,
                "jobContext", jobContext == null ? Map.of() : jobContext,
                "additionalInstructions", additionalInstructions == null ? "" : additionalInstructions
        );
        GeminiCallResult call = invokeGemini(
                PromptType.EXPERIENCE_REWRITING, "REWRITE_EXPERIENCE_" + actionType,
                toJsonPayload(payload), userId, "ExperienceAction=" + actionType
        );
        SectionRewriteResult parsed = responseValidator.parseJsonSafely(
                call.text(), SectionRewriteResult.class, "rewriteExperience"
        );
        return new SectionRewriteResult(
                "EXPERIENCE",
                parsed.suggestedText(),
                nonNull(parsed.suggestedBullets()),
                parsed.rationale(),
                nonNull(parsed.keywordsAligned()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.EXPERIENCE_REWRITING)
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
        Map<String, Object> payload = Map.of(
                "actionType", actionType == null ? "IMPROVE_WRITING" : actionType,
                "currentProject", project,
                "verifiedMasterProject", masterProject == null ? project : masterProject,
                "jobContext", jobContext == null ? Map.of() : jobContext,
                "additionalInstructions", additionalInstructions == null ? "" : additionalInstructions
        );
        GeminiCallResult call = invokeGemini(
                PromptType.PROJECT_DESCRIPTION_OPTIMIZATION, "OPTIMIZE_PROJECT_" + actionType,
                toJsonPayload(payload), userId, "ProjectAction=" + actionType
        );
        SectionRewriteResult parsed = responseValidator.parseJsonSafely(
                call.text(), SectionRewriteResult.class, "optimizeProjectDescription"
        );
        return new SectionRewriteResult(
                "PROJECT",
                parsed.suggestedText(),
                nonNull(parsed.suggestedBullets()),
                parsed.rationale(),
                nonNull(parsed.keywordsAligned()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.PROJECT_DESCRIPTION_OPTIMIZATION)
        );
    }

    @Override
    public ResumeEvaluationResult evaluateResume(
            TailoredResumeAiResult resumeContent,
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    ) {
        Map<String, Object> payload = Map.of(
                "tailoredResume", resumeContent,
                "jobContext", jobContext,
                "masterResume", sanitizeMasterForAi(masterResume)
        );
        GeminiCallResult call = invokeGemini(
                PromptType.RESUME_QUALITY_EVALUATION, "EVALUATE_RESUME",
                toJsonPayload(payload), userId, "QualityEvaluation"
        );
        ResumeEvaluationResult parsed = responseValidator.parseJsonSafely(
                call.text(), ResumeEvaluationResult.class, "evaluateResume"
        );
        return new ResumeEvaluationResult(
                Math.max(0, Math.min(100, parsed.estimatedAtsScore())),
                Math.max(0, Math.min(100, parsed.factualAlignmentScore())),
                nonNull(parsed.strengths()),
                nonNull(parsed.warnings()),
                nonNull(parsed.suggestions()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.RESUME_QUALITY_EVALUATION)
        );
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
        SupportedLanguage lang = LanguageCatalog.resolve(targetLanguage);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("masterResume", sanitizeMasterForAi(masterResume));
        payload.put("jobContext", jobContext);
        if (tailoredResume != null) {
            payload.put("tailoredResume", tailoredResume);
        }
        payload.put("recipientName", recipientName == null ? "" : recipientName);
        payload.put("recipientTitle", recipientTitle == null ? "" : recipientTitle);
        payload.put("tone", tone == null || tone.isBlank() ? "PROFESSIONAL" : tone);
        payload.put("targetLanguage", lang.code() + " (" + lang.englishName() + " / " + lang.nativeName() + ")");
        payload.put("additionalInstructions", additionalInstructions == null ? "" : additionalInstructions);

        GeminiCallResult call = invokeGemini(
                PromptType.COVER_LETTER_GENERATION, "GENERATE_COVER_LETTER",
                toJsonPayload(payload), userId,
                "Lang=" + lang.code() + ",Role=" + (jobContext != null ? jobContext.jobTitle() : "")
        );
        CoverLetterAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), CoverLetterAiResult.class, "generateCoverLetter"
        );
        String defaultSubject = lang.subjectPrefix() + " " + (jobContext != null ? jobContext.jobTitle() : "");
        return new CoverLetterAiResult(
                fallback(parsed.subjectLine(), defaultSubject),
                fallback(parsed.salutation(), lang.defaultSalutation()),
                fallback(parsed.openingParagraph(), ""),
                nonNull(parsed.bodyParagraphs()),
                fallback(parsed.closingParagraph(), ""),
                fallback(parsed.signOff(), lang.defaultSignOff()),
                nonNull(parsed.keywordsHighlighted()),
                parsed.tailoringNotes(),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_GENERATION)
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
        SupportedLanguage lang = LanguageCatalog.resolve(targetLanguage);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("actionType", actionType == null || actionType.isBlank() ? "IMPROVE_WRITING" : actionType);
        payload.put("targetLanguage", lang.code() + " (" + lang.englishName() + " / " + lang.nativeName() + ")");
        payload.put("tone", tone == null || tone.isBlank() ? "PROFESSIONAL" : tone);
        payload.put("currentCoverLetter", currentLetter);
        payload.put("masterResume", sanitizeMasterForAi(masterResume));
        payload.put("jobContext", jobContext == null ? Map.of() : jobContext);
        payload.put("additionalInstructions", additionalInstructions == null ? "" : additionalInstructions);

        GeminiCallResult call = invokeGemini(
                PromptType.COVER_LETTER_REFINEMENT, "REFINE_COVER_LETTER_" + actionType,
                toJsonPayload(payload), userId,
                "Action=" + actionType + ",Lang=" + lang.code()
        );
        CoverLetterRefinementResult parsed = responseValidator.parseJsonSafely(
                call.text(), CoverLetterRefinementResult.class, "refineCoverLetter"
        );
        return new CoverLetterRefinementResult(
                fallback(parsed.actionType(), actionType),
                fallback(parsed.suggestedSubjectLine(), currentLetter != null ? currentLetter.subjectLine() : ""),
                fallback(parsed.suggestedSalutation(), currentLetter != null ? currentLetter.salutation() : lang.defaultSalutation()),
                fallback(parsed.suggestedOpeningParagraph(), currentLetter != null ? currentLetter.openingParagraph() : ""),
                parsed.suggestedBodyParagraphs() != null && !parsed.suggestedBodyParagraphs().isEmpty()
                        ? parsed.suggestedBodyParagraphs()
                        : (currentLetter != null ? nonNull(currentLetter.bodyParagraphs()) : List.of()),
                fallback(parsed.suggestedClosingParagraph(), currentLetter != null ? currentLetter.closingParagraph() : ""),
                fallback(parsed.suggestedSignOff(), currentLetter != null ? currentLetter.signOff() : lang.defaultSignOff()),
                parsed.rationale(),
                nonNull(parsed.keywordsAligned()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_REFINEMENT)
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
        SupportedLanguage srcLang = LanguageCatalog.resolve(sourceLanguage);
        SupportedLanguage tgtLang = LanguageCatalog.resolve(targetLanguage);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sourceLanguage", srcLang.code() + " (" + srcLang.englishName() + ")");
        payload.put("targetLanguage", tgtLang.code() + " (" + tgtLang.englishName() + " / " + tgtLang.nativeName() + ")");
        payload.put("preserveTechTermsAndCompanyNames", preserveTechTermsAndCompanyNames);
        payload.put("localizedSectionTitleSuggestions", tgtLang.sectionTitles());
        payload.put("resume", sourceResume);

        GeminiCallResult call = invokeGemini(
                PromptType.RESUME_TRANSLATION, "TRANSLATE_RESUME_" + tgtLang.code().toUpperCase(),
                toJsonPayload(payload), userId,
                srcLang.code() + "->" + tgtLang.code()
        );
        TranslatedResumePayload raw = responseValidator.parseJsonSafely(
                call.text(), TranslatedResumePayload.class, "translateResume"
        );
        TranslatedResumePayload validated = responseValidator.enforceTranslationIntegrity(
                sourceResume, raw, preserveTechTermsAndCompanyNames
        );
        return new TranslatedResumePayload(
                validated.professionalSummary(),
                validated.sections(),
                validated.translationNotes(),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.RESUME_TRANSLATION)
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
        SupportedLanguage srcLang = LanguageCatalog.resolve(sourceLanguage);
        SupportedLanguage tgtLang = LanguageCatalog.resolve(targetLanguage);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sourceLanguage", srcLang.code() + " (" + srcLang.englishName() + ")");
        payload.put("targetLanguage", tgtLang.code() + " (" + tgtLang.englishName() + " / " + tgtLang.nativeName() + ")");
        payload.put("preserveTechTermsAndCompanyNames", preserveTechTermsAndCompanyNames);
        payload.put("defaultSalutation", tgtLang.defaultSalutation());
        payload.put("defaultSignOff", tgtLang.defaultSignOff());
        payload.put("subjectPrefix", tgtLang.subjectPrefix());
        payload.put("coverLetter", sourceLetter);

        GeminiCallResult call = invokeGemini(
                PromptType.COVER_LETTER_TRANSLATION, "TRANSLATE_COVER_LETTER_" + tgtLang.code().toUpperCase(),
                toJsonPayload(payload), userId,
                srcLang.code() + "->" + tgtLang.code()
        );
        TranslatedCoverLetterPayload parsed = responseValidator.parseJsonSafely(
                call.text(), TranslatedCoverLetterPayload.class, "translateCoverLetter"
        );
        return new TranslatedCoverLetterPayload(
                fallback(parsed.subjectLine(), sourceLetter != null ? sourceLetter.subjectLine() : ""),
                fallback(parsed.salutation(), tgtLang.defaultSalutation()),
                fallback(parsed.openingParagraph(), sourceLetter != null ? sourceLetter.openingParagraph() : ""),
                parsed.bodyParagraphs() != null && !parsed.bodyParagraphs().isEmpty()
                        ? parsed.bodyParagraphs()
                        : (sourceLetter != null ? nonNull(sourceLetter.bodyParagraphs()) : List.of()),
                fallback(parsed.closingParagraph(), sourceLetter != null ? sourceLetter.closingParagraph() : ""),
                fallback(parsed.signOff(), tgtLang.defaultSignOff()),
                fallback(parsed.letterDate(), sourceLetter != null ? sourceLetter.letterDate() : ""),
                parsed.translationNotes(),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_TRANSLATION)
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
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sourceUrl", sourceUrl == null ? "" : sourceUrl);
        payload.put("hintCompany", hintCompany == null ? "" : hintCompany);
        payload.put("hintTitle", hintTitle == null ? "" : hintTitle);
        payload.put("hintLocation", hintLocation == null ? "" : hintLocation);
        payload.put("scrapedText", safeTruncate(rawPageText, 24000));

        GeminiCallResult call = invokeGemini(
                PromptType.JOB_POSTING_NORMALIZATION, "NORMALIZE_SCRAPED_JOB",
                toJsonPayload(payload), userId,
                safeTruncate(sourceUrl, 120)
        );
        ScrapedJobNormalizationResult parsed = responseValidator.parseJsonSafely(
                call.text(), ScrapedJobNormalizationResult.class, "normalizeScrapedJobPosting"
        );
        return new ScrapedJobNormalizationResult(
                fallback(parsed.companyName(), hintCompany),
                fallback(parsed.jobTitle(), hintTitle),
                fallback(parsed.jobLocation(), hintLocation),
                fallback(parsed.employmentType(), ""),
                fallback(parsed.cleanDescriptionText(), safeTruncate(rawPageText, 12000))
        );
    }

    @Override
    public ScreeningAnswersAiResult draftScreeningAnswers(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            AutoApplyDefaultsContext applyDefaults,
            List<String> questions,
            Long userId
    ) {
        List<String> cleanQuestions = questions == null ? List.of() : questions.stream()
                .filter(q -> q != null && !q.isBlank())
                .map(String::trim)
                .distinct()
                .limit(25)
                .toList();
        if (cleanQuestions.isEmpty()) {
            return new ScreeningAnswersAiResult(
                    List.of(),
                    getConfiguredModel(),
                    promptRegistry.getVersion(PromptType.SCREENING_ANSWERS)
            );
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("masterResume", sanitizeMasterForAi(masterResume));
        payload.put("jobContext", jobContext == null ? Map.of() : jobContext);
        payload.put("applyDefaults", applyDefaults == null ? Map.of() : applyDefaults);
        payload.put("questions", cleanQuestions);

        GeminiCallResult call = invokeGemini(
                PromptType.SCREENING_ANSWERS, "DRAFT_SCREENING_ANSWERS",
                toJsonPayload(payload), userId,
                "Questions=" + cleanQuestions.size()
        );
        ScreeningAnswersAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), ScreeningAnswersAiResult.class, "draftScreeningAnswers"
        );
        return new ScreeningAnswersAiResult(
                nonNull(parsed.answers()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.SCREENING_ANSWERS)
        );
    }

    @Override
    public MockTestQuestionSetAiResult generateMockTestQuestions(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int mcqCount,
            int codingCount,
            List<String> existingQuestionStems,
            Long userId
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("jobPosition", jobPosition == null ? "Software Engineer" : jobPosition);
        payload.put("skills", nonNull(skills));
        payload.put("difficulty", difficulty == null || difficulty.isBlank() ? "INTERMEDIATE" : difficulty);
        payload.put("mcqCount", mcqCount);
        payload.put("codingCount", codingCount);
        payload.put("totalRequestedInBatch", mcqCount + codingCount);
        payload.put("variationSeed", UUID.randomUUID().toString());
        if (existingQuestionStems != null && !existingQuestionStems.isEmpty()) {
            payload.put("existingQuestionStems", existingQuestionStems);
        }

        GeminiCallResult call = invokeGemini(
                PromptType.MOCK_TEST_GENERATION, "GENERATE_MOCK_TEST",
                toJsonPayload(payload), userId,
                "Pos=" + safeTruncate(jobPosition, 60) + ",MCQ=" + mcqCount + ",Code=" + codingCount,
                0.45
        );
        MockTestQuestionSetAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), MockTestQuestionSetAiResult.class, "generateMockTestQuestions"
        );
        List<GeneratedMockQuestionItem> sanitized = new ArrayList<>();
        if (parsed != null && parsed.questions() != null) {
            for (GeneratedMockQuestionItem q : parsed.questions()) {
                if (q == null || q.questionText() == null || q.questionText().isBlank()) {
                    continue;
                }
                String type = "CODING".equalsIgnoreCase(q.questionType()) ? "CODING" : "MCQ";
                List<String> opts = q.options() == null ? List.of() : q.options().stream()
                        .filter(o -> o != null && !o.isBlank())
                        .limit(4)
                        .toList();
                if ("MCQ".equals(type) && opts.size() < 2) {
                    continue;
                }
                int correctIdx = q.correctOptionIndex() == null ? 0
                        : Math.max(0, Math.min(Math.max(0, opts.size() - 1), q.correctOptionIndex()));
                sanitized.add(new GeneratedMockQuestionItem(
                        type,
                        fallback(q.topicSkill(), !nonNull(skills).isEmpty() ? skills.get(0) : "General Software Engineering"),
                        fallback(q.difficulty(), difficulty),
                        q.questionText().trim(),
                        opts,
                        "MCQ".equals(type) ? correctIdx : null,
                        fallback(q.explanation(), "Review core concepts for this topic."),
                        "CODING".equals(type) ? fallback(q.programmingLanguage(), "java") : "",
                        "CODING".equals(type) ? fallback(q.starterCode(), "// Write your solution here\n") : "",
                        "CODING".equals(type) ? fallback(q.sampleInput(), "") : "",
                        "CODING".equals(type) ? fallback(q.expectedOutput(), "") : "",
                        "CODING".equals(type) ? fallback(q.referenceSolution(), "") : ""
                ));
            }
        }
        return new MockTestQuestionSetAiResult(
                sanitized,
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_GENERATION)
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
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("questionText", questionText == null ? "" : questionText);
        payload.put("programmingLanguage", programmingLanguage == null ? "" : programmingLanguage);
        payload.put("sampleInput", sampleInput == null ? "" : sampleInput);
        payload.put("expectedOutput", expectedOutput == null ? "" : expectedOutput);
        payload.put("referenceSolution", referenceSolution == null ? "" : referenceSolution);
        payload.put("difficulty", difficulty == null ? "INTERMEDIATE" : difficulty);
        payload.put("candidateCode", userCode == null ? "" : userCode);

        GeminiCallResult call = invokeGemini(
                PromptType.MOCK_TEST_CODE_EVALUATION, "EVALUATE_MOCK_TEST_CODE",
                toJsonPayload(payload), userId,
                "Lang=" + programmingLanguage
        );
        MockCodeEvaluationAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), MockCodeEvaluationAiResult.class, "evaluateMockTestCode"
        );
        int clampedScore = Math.max(0, Math.min(100, parsed.score()));
        return new MockCodeEvaluationAiResult(
                parsed.passed() || clampedScore >= 60,
                clampedScore,
                fallback(parsed.feedback(), "Evaluated solution against problem requirements."),
                fallback(parsed.timeComplexity(), "O(n)"),
                fallback(parsed.spaceComplexity(), "O(1)"),
                nonNull(parsed.improvements()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_CODE_EVALUATION)
        );
    }

    @Override
    public MockTestImprovementAiResult generateMockTestImprovementReport(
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
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("jobPosition", jobPosition);
        payload.put("skills", nonNull(skills));
        payload.put("difficulty", difficulty);
        payload.put("totalQuestions", totalQuestions);
        payload.put("correctCount", correctCount);
        payload.put("wrongCount", wrongCount);
        payload.put("unansweredCount", unansweredCount);
        payload.put("scorePercentage", scorePercentage);
        payload.put("skillBreakdown", nonNull(skillBreakdown));
        payload.put("missedQuestionsAndCodingReviews", nonNull(missedTopicsAndNotes).stream().limit(25).toList());

        GeminiCallResult call = invokeGemini(
                PromptType.MOCK_TEST_IMPROVEMENT_REPORT, "MOCK_TEST_IMPROVEMENT_REPORT",
                toJsonPayload(payload), userId,
                "Score=" + scorePercentage + "%"
        );
        MockTestImprovementAiResult parsed = responseValidator.parseJsonSafely(
                call.text(), MockTestImprovementAiResult.class, "generateMockTestImprovementReport"
        );
        return new MockTestImprovementAiResult(
                fallback(parsed.overallVerdict(), "Completed assessment with " + scorePercentage + "% overall accuracy."),
                nonNull(parsed.strengths()),
                nonNull(parsed.weakTopics()),
                nonNull(parsed.improvementSuggestions()),
                nonNull(parsed.recommendedPracticePlan()),
                call.modelUsed(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_IMPROVEMENT_REPORT)
        );
    }

    private GeminiCallResult invokeGemini(
            PromptType promptType,
            String operationType,
            String userPrompt,
            Long userId,
            String metadataSummary
    ) {
        return invokeGemini(promptType, operationType, userPrompt, userId, metadataSummary, 0.2);
    }

    private GeminiCallResult invokeGemini(
            PromptType promptType,
            String operationType,
            String userPrompt,
            Long userId,
            String metadataSummary,
            double temperature
    ) {
        AppProperties.AiProperties.GeminiProperties geminiProps = appProperties.ai().gemini();
        String apiKey = geminiProps != null ? geminiProps.apiKey() : null;
        if (apiKey == null || apiKey.isBlank() || apiKey.startsWith("your_")) {
            throw new AiProviderException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_API_KEY_MISSING",
                    "Google Gemini API key is not configured. Set GEMINI_API_KEY or switch AI_PROVIDER=mock.");
        }

        String configuredModel = getConfiguredModel();
        String baseUrl = geminiProps.baseUrl() != null && !geminiProps.baseUrl().isBlank()
                ? geminiProps.baseUrl().replaceAll("/+$", "")
                : "https://generativelanguage.googleapis.com/v1beta";

        Map<String, Object> requestBody = Map.of(
                "systemInstruction", Map.of(
                        "parts", List.of(Map.of("text", promptRegistry.getSystemPrompt(promptType)))
                ),
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", userPrompt))
                )),
                "generationConfig", Map.of(
                        "temperature", temperature,
                        "responseMimeType", "application/json"
                )
        );

        int maxRetries = Math.max(0, geminiProps.maxRetries());
        List<String> candidateModels = buildCandidateModels(configuredModel);
        int maxModelWindow = candidateModels.size();

        long start = System.currentTimeMillis();
        RestClient client = restClientBuilder.build();

        int modelIndex = 0;
        int sameModelRetries = 0;

        while (modelIndex < maxModelWindow) {
            String activeModel = candidateModels.get(modelIndex);
            String endpoint = baseUrl + "/models/" + activeModel + ":generateContent";
            try {
                String rawJson = client.post()
                        .uri(endpoint)
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);

                JsonNode root = objectMapper.readTree(rawJson);
                String text = extractCandidateText(root);
                if (text.isBlank()) {
                    throw new AiProviderException(HttpStatus.BAD_GATEWAY, "GEMINI_EMPTY_CANDIDATE",
                            "Gemini returned an empty response candidate.");
                }

                JsonNode usage = root.path("usageMetadata");
                Integer promptTokens = usage.has("promptTokenCount") ? usage.get("promptTokenCount").asInt() : null;
                Integer completionTokens = usage.has("candidatesTokenCount") ? usage.get("candidatesTokenCount").asInt() : null;
                Integer totalTokens = usage.has("totalTokenCount") ? usage.get("totalTokenCount").asInt() : null;

                recordSuccessSafely(
                        userId, operationType, getProviderName(), activeModel,
                        promptRegistry.getVersion(promptType),
                        promptTokens, completionTokens, totalTokens,
                        System.currentTimeMillis() - start, metadataSummary
                );
                return new GeminiCallResult(text, activeModel, promptTokens, completionTokens, totalTokens);

            } catch (HttpClientErrorException ex) {
                int code = ex.getStatusCode().value();
                String apiMsg = extractGoogleErrorMessage(ex.getResponseBodyAsString());
                if (code == 404 && modelIndex + 1 < maxModelWindow) {
                    log.warn("Gemini model '{}' unavailable (HTTP 404: {}). Falling back to '{}'.",
                            activeModel, apiMsg, candidateModels.get(modelIndex + 1));
                    modelIndex++;
                    sameModelRetries = 0;
                    continue;
                }
                if (code == 429) {
                    if (maxRetries > 0 && modelIndex + 1 < maxModelWindow) {
                        log.warn("Gemini model '{}' rate-limited (HTTP 429). Switching to fallback model '{}'.",
                                activeModel, candidateModels.get(modelIndex + 1));
                        modelIndex++;
                        sameModelRetries = 0;
                        continue;
                    }
                    if (sameModelRetries < maxRetries) {
                        sameModelRetries++;
                        sleepBackoff(sameModelRetries - 1);
                        continue;
                    }
                }
                recordFailureSafely(userId, operationType, getProviderName(), activeModel,
                        promptRegistry.getVersion(promptType), System.currentTimeMillis() - start,
                        "HTTP " + code + (apiMsg.isBlank() ? "" : ": " + apiMsg), metadataSummary);
                if (code == 429) {
                    throw new AiProviderException(HttpStatus.TOO_MANY_REQUESTS, "GEMINI_QUOTA_EXCEEDED",
                            "Google Gemini API rate limit or quota exceeded. Please try again later.");
                }
                if (code == 401 || code == 403) {
                    throw new AiProviderException(HttpStatus.BAD_GATEWAY, "GEMINI_AUTH_ERROR",
                            "Google Gemini API authentication failed. Please verify GEMINI_API_KEY.");
                }
                String detail = apiMsg.isBlank() ? "" : ": " + apiMsg;
                throw new AiProviderException(HttpStatus.BAD_GATEWAY, "GEMINI_CLIENT_ERROR",
                        "Google Gemini request failed (HTTP " + code + ", model=" + activeModel + ")" + detail);

            } catch (HttpServerErrorException | ResourceAccessException ex) {
                if (modelIndex + 1 < maxModelWindow) {
                    log.warn("Gemini model '{}' transiently failed ({}). Switching to fallback model '{}'.",
                            activeModel, ex.getClass().getSimpleName(), candidateModels.get(modelIndex + 1));
                    modelIndex++;
                    sameModelRetries = 0;
                    continue;
                }
                if (sameModelRetries < maxRetries) {
                    sameModelRetries++;
                    sleepBackoff(sameModelRetries - 1);
                    continue;
                }
                recordFailureSafely(userId, operationType, getProviderName(), activeModel,
                        promptRegistry.getVersion(promptType), System.currentTimeMillis() - start,
                        ex.getClass().getSimpleName(), metadataSummary);
                throw new AiProviderException(HttpStatus.GATEWAY_TIMEOUT, "GEMINI_UNAVAILABLE",
                        "Google Gemini API timed out or is temporarily unavailable.");

            } catch (AiProviderException ex) {
                recordFailureSafely(userId, operationType, getProviderName(), activeModel,
                        promptRegistry.getVersion(promptType), System.currentTimeMillis() - start,
                        ex.getErrorCode(), metadataSummary);
                throw ex;
            } catch (Exception ex) {
                log.warn("Unexpected error invoking Gemini model '{}': {}", activeModel, ex.getMessage(), ex);
                recordFailureSafely(userId, operationType, getProviderName(), activeModel,
                        promptRegistry.getVersion(promptType), System.currentTimeMillis() - start,
                        ex.getMessage(), metadataSummary);
                throw new AiProviderException("Failed to invoke Google Gemini API", ex);
            }
        }
        throw new AiProviderException(HttpStatus.BAD_GATEWAY, "GEMINI_RETRY_EXHAUSTED",
                "Gemini request failed after trying candidate models");
    }

    private void recordSuccessSafely(
            Long userId, String operationType, String providerName, String modelName, String promptVersion,
            Integer promptTokens, Integer completionTokens, Integer totalTokens, long latencyMs, String metadataSummary
    ) {
        try {
            aiLoggingService.recordSuccess(
                    userId, operationType, providerName, modelName, promptVersion,
                    promptTokens, completionTokens, totalTokens, latencyMs, metadataSummary
            );
        } catch (Exception logEx) {
            log.warn("Skipped AI success audit log write: {}", logEx.getMessage());
        }
    }

    private void recordFailureSafely(
            Long userId, String operationType, String providerName, String modelName, String promptVersion,
            long latencyMs, String errorMessage, String metadataSummary
    ) {
        try {
            aiLoggingService.recordFailure(
                    userId, operationType, providerName, modelName, promptVersion,
                    latencyMs, errorMessage, metadataSummary
            );
        } catch (Exception logEx) {
            log.warn("Skipped AI failure audit log write: {}", logEx.getMessage());
        }
    }

    private String extractCandidateText(JsonNode root) {
        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
        if (!parts.isArray()) {
            return "";
        }
        String fallbackText = "";
        for (JsonNode part : parts) {
            String t = part.path("text").asText("");
            if (t.isBlank()) {
                continue;
            }
            if (!part.path("thought").asBoolean(false)) {
                return t;
            }
            if (fallbackText.isBlank()) {
                fallbackText = t;
            }
        }
        return fallbackText;
    }

    private List<String> buildCandidateModels(String primaryModel) {
        Set<String> ordered = new LinkedHashSet<>();
        ordered.add(normalizeModelId(primaryModel));
        ordered.addAll(FALLBACK_GEMINI_MODELS);
        return new ArrayList<>(ordered);
    }

    private String extractGoogleErrorMessage(String body) {
        if (body == null || body.isBlank()) {
            return "";
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            String msg = root.path("error").path("message").asText("").trim();
            if (!msg.isEmpty()) {
                return safeTruncate(msg, 240);
            }
        } catch (Exception ignored) {
            // Fall through cleanly
        }
        return safeTruncate(body.replaceAll("\\s+", " ").trim(), 160);
    }

    private void sleepBackoff(int attempt) {
        try {
            Thread.sleep(600L * (attempt + 1));
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
    }

    /**
     * Strips unnecessary personal contact fields (email/phone) before sending career data to an external LLM.
     */
    private Map<String, Object> sanitizeMasterForAi(MasterResumeSnapshot master) {
        if (master == null) {
            return Map.of();
        }
        Map<String, Object> clean = new LinkedHashMap<>();
        clean.put("professionalSummary", master.professionalSummary() == null ? "" : master.professionalSummary());
        clean.put("skills", master.skills() == null ? List.of() : master.skills());
        clean.put("experiences", master.experiences() == null ? List.of() : master.experiences());
        clean.put("projects", master.projects() == null ? List.of() : master.projects());
        clean.put("education", master.education() == null ? List.of() : master.education());
        clean.put("certifications", master.certifications() == null ? List.of() : master.certifications());
        clean.put("awardsAndAchievements", master.awardsAndAchievements() == null ? List.of() : master.awardsAndAchievements());
        clean.put("otherInformation", master.otherInformation() == null ? List.of() : master.otherInformation());
        return clean;
    }

    private String toJsonPayload(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize AI prompt input", e);
        }
    }

    private String safeTruncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private String fallback(String candidate, String fallback) {
        return candidate != null && !candidate.isBlank() ? candidate : (fallback != null ? fallback : "");
    }

    private <T> List<T> nonNull(List<T> input) {
        return input == null ? List.of() : input;
    }

    private record GeminiCallResult(String text, String modelUsed, Integer promptTokens, Integer completionTokens, Integer totalTokens) {
    }
}

