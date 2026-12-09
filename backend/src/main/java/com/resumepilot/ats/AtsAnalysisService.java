package com.resumepilot.ats;

import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ats.dto.AtsDtos.*;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionRepository;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.masterresume.MasterResumeService;
import com.resumepilot.masterresume.MasterResumeVersion;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class AtsAnalysisService implements UserDataCleanupHook {

    public static final String SCORE_DISCLAIMER =
            "Estimated Compatibility Indicator (0-100): Heuristic/AI comparison between your verified Master Resume and this Job Description — not an official score from an external ATS platform.";

    private final JobAnalysisRepository jobAnalysisRepository;
    private final JobRequiredSkillRepository requiredSkillRepository;
    private final JobDescriptionService jobDescriptionService;
    private final JobDescriptionRepository jobDescriptionRepository;
    private final MasterResumeService masterResumeService;
    private final AIProvider aiProvider;
    private final JsonUtils jsonUtils;

    @Transactional
    public JobAnalysisDto analyzeJobAndMatch(Long jobId, Long explicitMasterVersionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription jd = jobDescriptionService.getOwnedEntity(jobId, userId);

        MasterResumeVersion masterVersion = masterResumeService.getActiveVersionEntityForUser(userId);
        Long targetMasterVersionId = explicitMasterVersionId != null ? explicitMasterVersionId : masterVersion.getId();
        MasterResumeSnapshot snapshot = explicitMasterVersionId != null
                ? masterResumeService.getSnapshotByVersionId(explicitMasterVersionId, userId)
                : masterResumeService.getActiveSnapshotForUser(userId);

        JobDescriptionContext context = jobDescriptionService.toAiContext(jd);
        JobAnalysisAiResult aiResult = aiProvider.analyzeJobDescription(context, snapshot, userId);

        JobAnalysis saved = jobAnalysisRepository.save(JobAnalysis.builder()
                .jobDescriptionId(jd.getId())
                .masterResumeVersionId(targetMasterVersionId)
                .estimatedAtsScore(aiResult.estimatedAtsScore())
                .scoreDisclaimer(SCORE_DISCLAIMER)
                .requiredExperienceSummary(aiResult.requiredExperienceSummary())
                .preferredExperienceSummary(aiResult.preferredExperienceSummary())
                .educationRequirements(aiResult.educationRequirements())
                .experienceAlignmentSummary(aiResult.experienceAlignmentSummary())
                .keywordCoveragePct(aiResult.keywordCoveragePct())
                .matchingSkillsJson(jsonUtils.toJson(aiResult.matchingSkills()))
                .missingSkillsJson(jsonUtils.toJson(aiResult.missingSkills()))
                .partialSkillsJson(jsonUtils.toJson(aiResult.partialMatchingSkills()))
                .relevantExperiencesJson(jsonUtils.toJson(aiResult.relevantExperiences()))
                .relevantProjectsJson(jsonUtils.toJson(aiResult.relevantProjects()))
                .atsKeywordsJson(jsonUtils.toJson(aiResult.importantAtsKeywords()))
                .softSkillsJson(jsonUtils.toJson(aiResult.softSkills()))
                .domainKnowledgeJson(jsonUtils.toJson(aiResult.domainKnowledge()))
                .responsibilitiesJson(jsonUtils.toJson(aiResult.responsibilities()))
                .leadershipRequirementsJson(jsonUtils.toJson(aiResult.leadershipRequirements()))
                .potentialGapsJson(jsonUtils.toJson(aiResult.potentialGaps()))
                .improvementSuggestionsJson(jsonUtils.toJson(aiResult.improvementSuggestions()))
                .aiModel(aiResult.modelUsed())
                .promptVersion(aiResult.promptVersion())
                .createdBy(userId)
                .build());

        persistRequiredSkills(saved.getId(), aiResult);

        jd.setStatus("ANALYZED");
        jobDescriptionRepository.save(jd);

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public JobAnalysisDto getLatestAnalysis(Long jobId) {
        Long userId = SecurityUtils.getCurrentUserId();
        jobDescriptionService.getOwnedEntity(jobId, userId);
        JobAnalysis analysis = jobAnalysisRepository.findTopByJobDescriptionIdOrderByCreatedAtDesc(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("No analysis found yet for job id: " + jobId));
        return toDto(analysis);
    }

    @Transactional(readOnly = true)
    public Optional<JobAnalysisAiResult> findLatestAsAiResult(Long jobId) {
        return jobAnalysisRepository.findTopByJobDescriptionIdOrderByCreatedAtDesc(jobId)
                .map(this::toAiResult);
    }

    @Override
    public int getOrder() {
        return 15;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        List<JobAnalysis> analyses = jobAnalysisRepository.findByCreatedBy(userId);
        for (JobAnalysis analysis : analyses) {
            requiredSkillRepository.deleteByJobAnalysisId(analysis.getId());
        }
        jobAnalysisRepository.deleteAll(analyses);
    }

    private void persistRequiredSkills(Long analysisId, JobAnalysisAiResult aiResult) {
        Set<String> matchedLower = lowerSet(aiResult.matchingSkills());
        Set<String> partialLower = lowerSet(aiResult.partialMatchingSkills());
        Set<String> languagesLower = lowerSet(aiResult.programmingLanguages());
        Set<String> frameworksLower = lowerSet(aiResult.requiredFrameworks());
        Set<String> cloudsLower = lowerSet(aiResult.cloudPlatforms());
        Set<String> dbLower = lowerSet(aiResult.databaseRequirements());

        Set<String> seen = new HashSet<>();
        saveSkillBatch(analysisId, aiResult.requiredTechnicalSkills(), "REQUIRED",
                matchedLower, partialLower, languagesLower, frameworksLower, cloudsLower, dbLower, seen);
        saveSkillBatch(analysisId, aiResult.preferredTechnicalSkills(), "PREFERRED",
                matchedLower, partialLower, languagesLower, frameworksLower, cloudsLower, dbLower, seen);
    }

    private void saveSkillBatch(
            Long analysisId,
            List<String> skills,
            String level,
            Set<String> matched,
            Set<String> partial,
            Set<String> langs,
            Set<String> frameworks,
            Set<String> clouds,
            Set<String> dbs,
            Set<String> seen
    ) {
        if (skills == null) return;
        for (String skill : skills) {
            if (skill == null || skill.isBlank()) continue;
            String key = skill.trim().toLowerCase(Locale.ROOT);
            if (!seen.add(key)) continue;
            String status = matched.contains(key) ? "MATCHED" : (partial.contains(key) ? "PARTIAL" : "MISSING");
            String category = "TECHNICAL";
            if (langs.contains(key)) category = "PROGRAMMING_LANGUAGES";
            else if (frameworks.contains(key)) category = "FRAMEWORKS";
            else if (clouds.contains(key)) category = "CLOUD";
            else if (dbs.contains(key)) category = "DATABASES";

            requiredSkillRepository.save(JobRequiredSkill.builder()
                    .jobAnalysisId(analysisId)
                    .skillName(skill.trim())
                    .category(category)
                    .requirementLevel(level)
                    .matchStatus(status)
                    .build());
        }
    }

    private Set<String> lowerSet(List<String> list) {
        if (list == null) return Set.of();
        Set<String> set = new HashSet<>();
        for (String s : list) {
            if (s != null) set.add(s.trim().toLowerCase(Locale.ROOT));
        }
        return set;
    }

    public JobAnalysisDto toDto(JobAnalysis a) {
        List<JobRequiredSkillDto> breakdown = requiredSkillRepository.findByJobAnalysisIdOrderByIdAsc(a.getId()).stream()
                .map(s -> new JobRequiredSkillDto(s.getSkillName(), s.getCategory(), s.getRequirementLevel(), s.getMatchStatus()))
                .toList();

        return new JobAnalysisDto(
                a.getId(),
                a.getJobDescriptionId(),
                a.getMasterResumeVersionId(),
                a.getEstimatedAtsScore() != null ? a.getEstimatedAtsScore() : 0,
                a.getScoreDisclaimer() != null ? a.getScoreDisclaimer() : SCORE_DISCLAIMER,
                a.getRequiredExperienceSummary(),
                a.getPreferredExperienceSummary(),
                a.getEducationRequirements(),
                a.getExperienceAlignmentSummary(),
                a.getKeywordCoveragePct() != null ? a.getKeywordCoveragePct() : 0,
                jsonUtils.fromStringListJson(a.getMatchingSkillsJson()),
                jsonUtils.fromStringListJson(a.getMissingSkillsJson()),
                jsonUtils.fromStringListJson(a.getPartialSkillsJson()),
                jsonUtils.fromStringListJson(a.getRelevantExperiencesJson()),
                jsonUtils.fromStringListJson(a.getRelevantProjectsJson()),
                jsonUtils.fromStringListJson(a.getAtsKeywordsJson()),
                jsonUtils.fromStringListJson(a.getSoftSkillsJson()),
                jsonUtils.fromStringListJson(a.getDomainKnowledgeJson()),
                jsonUtils.fromStringListJson(a.getResponsibilitiesJson()),
                jsonUtils.fromStringListJson(a.getLeadershipRequirementsJson()),
                jsonUtils.fromStringListJson(a.getPotentialGapsJson()),
                jsonUtils.fromStringListJson(a.getImprovementSuggestionsJson()),
                breakdown,
                a.getAiModel(),
                a.getPromptVersion(),
                a.getCreatedAt()
        );
    }

    private JobAnalysisAiResult toAiResult(JobAnalysis a) {
        List<JobRequiredSkill> skills = requiredSkillRepository.findByJobAnalysisIdOrderByIdAsc(a.getId());
        List<String> required = skills.stream().filter(s -> "REQUIRED".equals(s.getRequirementLevel())).map(JobRequiredSkill::getSkillName).toList();
        List<String> preferred = skills.stream().filter(s -> "PREFERRED".equals(s.getRequirementLevel())).map(JobRequiredSkill::getSkillName).toList();
        return new JobAnalysisAiResult(
                required,
                preferred,
                a.getRequiredExperienceSummary(),
                a.getPreferredExperienceSummary(),
                List.of(), List.of(), List.of(), List.of(),
                jsonUtils.fromStringListJson(a.getDomainKnowledgeJson()),
                jsonUtils.fromStringListJson(a.getResponsibilitiesJson()),
                jsonUtils.fromStringListJson(a.getLeadershipRequirementsJson()),
                a.getEducationRequirements(),
                jsonUtils.fromStringListJson(a.getSoftSkillsJson()),
                jsonUtils.fromStringListJson(a.getAtsKeywordsJson()),
                jsonUtils.fromStringListJson(a.getMatchingSkillsJson()),
                jsonUtils.fromStringListJson(a.getMissingSkillsJson()),
                jsonUtils.fromStringListJson(a.getPartialSkillsJson()),
                jsonUtils.fromStringListJson(a.getRelevantExperiencesJson()),
                jsonUtils.fromStringListJson(a.getRelevantProjectsJson()),
                a.getKeywordCoveragePct() != null ? a.getKeywordCoveragePct() : 0,
                a.getExperienceAlignmentSummary(),
                jsonUtils.fromStringListJson(a.getPotentialGapsJson()),
                jsonUtils.fromStringListJson(a.getImprovementSuggestionsJson()),
                a.getEstimatedAtsScore() != null ? a.getEstimatedAtsScore() : 0,
                a.getAiModel(),
                a.getPromptVersion()
        );
    }
}
