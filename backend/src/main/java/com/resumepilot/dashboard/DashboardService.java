package com.resumepilot.dashboard;

import com.resumepilot.ai.AiGenerationLog;
import com.resumepilot.ai.AiGenerationLogRepository;
import com.resumepilot.ats.AtsAnalysisService;
import com.resumepilot.ats.JobAnalysis;
import com.resumepilot.ats.JobAnalysisRepository;
import com.resumepilot.ats.JobRequiredSkill;
import com.resumepilot.ats.JobRequiredSkillRepository;
import com.resumepilot.coverletter.CoverLetter;
import com.resumepilot.coverletter.CoverLetterRepository;
import com.resumepilot.coverletter.dto.CoverLetterDtos.CoverLetterSummaryDto;
import com.resumepilot.dashboard.DashboardDtos.*;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionRepository;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.JobDescriptionDto;
import com.resumepilot.masterresume.*;
import com.resumepilot.resume.GeneratedResume;
import com.resumepilot.resume.GeneratedResumeRepository;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeSummaryDto;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.template.TemplateService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final GeneratedResumeRepository resumeRepository;
    private final CoverLetterRepository coverLetterRepository;
    private final JobDescriptionRepository jobDescriptionRepository;
    private final JobDescriptionService jobDescriptionService;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final JobRequiredSkillRepository requiredSkillRepository;
    private final MasterResumeRepository masterResumeRepository;
    private final MasterResumeSkillRepository masterSkillRepository;
    private final MasterResumeExperienceRepository masterExperienceRepository;
    private final AiGenerationLogRepository aiLogRepository;
    private final TemplateService templateService;

    @Transactional(readOnly = true)
    public DashboardSummaryDto getSummary() {
        Long userId = SecurityUtils.getCurrentUserId();

        long totalResumes = resumeRepository.countByUserIdAndDeletedAtIsNull(userId);
        long totalCoverLetters = coverLetterRepository.countByUserIdAndDeletedAtIsNull(userId);
        long totalJobs = jobDescriptionRepository.countByUserIdAndDeletedAtIsNull(userId);
        Double avgScore = resumeRepository.findAverageAtsScoreByUserId(userId);
        if (avgScore == null) {
            avgScore = jobAnalysisRepository.findAverageScoreByUserId(userId);
        }
        double roundedAvg = avgScore == null ? 0.0 : Math.round(avgScore * 10.0) / 10.0;

        MasterResumeReadinessDto readiness = buildReadiness(userId);
        List<SkillFrequencyDto> topSkills = computeTopTargetedSkills(userId);

        List<JobDescriptionDto> recentJobs = jobDescriptionRepository
                .findTop5ByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId).stream()
                .map(jobDescriptionService::toDto)
                .toList();

        Map<Long, String> templateNames = new HashMap<>();
        templateService.listActiveTemplates().forEach(t -> templateNames.put(t.id(), t.name()));

        List<GeneratedResumeSummaryDto> recentResumes = resumeRepository
                .findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId).stream()
                .map(g -> new GeneratedResumeSummaryDto(
                        g.getId(),
                        g.getJobDescriptionId(),
                        g.getTemplateId(),
                        templateNames.getOrDefault(g.getTemplateId(), "Modern Professional"),
                        g.getTitle(),
                        g.getCompanyName(),
                        g.getJobTitle(),
                        g.getLanguageCode(),
                        g.getStatus(),
                        g.getEstimatedAtsScore(),
                        g.getCurrentVersionNumber(),
                        g.getLastEditedAt(),
                        g.getCreatedAt()
                ))
                .toList();

        List<CoverLetterSummaryDto> recentLetters = coverLetterRepository
                .findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId).stream()
                .map(c -> new CoverLetterSummaryDto(
                        c.getId(),
                        c.getJobDescriptionId(),
                        c.getGeneratedResumeId(),
                        c.getTemplateId(),
                        templateNames.getOrDefault(c.getTemplateId(), "Modern Professional"),
                        c.getTitle(),
                        c.getCompanyName(),
                        c.getJobTitle(),
                        c.getLanguageCode(),
                        c.getTone(),
                        c.getStatus(),
                        c.getCurrentVersionNumber(),
                        c.getLastEditedAt(),
                        c.getCreatedAt()
                ))
                .toList();

        return new DashboardSummaryDto(
                totalResumes,
                totalCoverLetters,
                totalJobs,
                roundedAvg,
                AtsAnalysisService.SCORE_DISCLAIMER,
                readiness,
                topSkills,
                recentJobs,
                recentResumes,
                recentLetters
        );
    }

    @Transactional(readOnly = true)
    public List<RecentActivityItemDto> getRecentActivity() {
        Long userId = SecurityUtils.getCurrentUserId();
        List<RecentActivityItemDto> items = new ArrayList<>();

        for (GeneratedResume r : resumeRepository.findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId)) {
            items.add(new RecentActivityItemDto(
                    "RESUME",
                    r.getTitle(),
                    "Tailored resume v" + r.getCurrentVersionNumber() + " for " + r.getCompanyName(),
                    r.getStatus(),
                    r.getUpdatedAt()
            ));
        }

        for (CoverLetter c : coverLetterRepository.findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId)) {
            items.add(new RecentActivityItemDto(
                    "COVER_LETTER",
                    c.getTitle(),
                    "Cover letter v" + c.getCurrentVersionNumber() + " [" + c.getLanguageCode().toUpperCase(Locale.ROOT) + "] for " + c.getCompanyName(),
                    c.getStatus(),
                    c.getUpdatedAt()
            ));
        }

        for (JobDescription j : jobDescriptionRepository.findTop5ByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId)) {
            items.add(new RecentActivityItemDto(
                    "JOB",
                    j.getJobTitle() + " @ " + j.getCompanyName(),
                    j.getJobLocation() != null ? j.getJobLocation() : "Saved job application",
                    j.getStatus(),
                    j.getCreatedAt()
            ));
        }

        for (AiGenerationLog log : aiLogRepository.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream().limit(5).toList()) {
            items.add(new RecentActivityItemDto(
                    "AI_OPERATION",
                    log.getOperationType().replace('_', ' '),
                    log.getProviderName() + " (" + log.getModelName() + ")",
                    log.getStatus(),
                    log.getCreatedAt()
            ));
        }

        items.sort(Comparator.comparing(RecentActivityItemDto::timestamp, Comparator.nullsLast(Comparator.reverseOrder())));
        return items.stream().limit(12).toList();
    }

    private MasterResumeReadinessDto buildReadiness(Long userId) {
        var masterOpt = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId);
        if (masterOpt.isEmpty() || masterOpt.get().getActiveVersionId() == null) {
            return new MasterResumeReadinessDto(false, 0, 0, 0, null);
        }
        MasterResume master = masterOpt.get();
        Long vid = master.getActiveVersionId();
        int skills = masterSkillRepository.findByVersionIdOrderByDisplayOrderAsc(vid).size();
        int exps = masterExperienceRepository.findByVersionIdOrderByDisplayOrderAsc(vid).size();
        boolean ready = skills > 0 || exps > 0;
        return new MasterResumeReadinessDto(ready, master.getCurrentVersionNumber(), skills, exps, master.getUpdatedAt());
    }

    private List<SkillFrequencyDto> computeTopTargetedSkills(Long userId) {
        List<JobAnalysis> analyses = jobAnalysisRepository.findByCreatedBy(userId);
        if (analyses.isEmpty()) {
            return List.of();
        }
        Map<String, Long> counts = new LinkedHashMap<>();
        for (JobAnalysis a : analyses) {
            for (JobRequiredSkill s : requiredSkillRepository.findByJobAnalysisIdOrderByIdAsc(a.getId())) {
                counts.merge(s.getSkillName(), 1L, Long::sum);
            }
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(10)
                .map(e -> new SkillFrequencyDto(e.getKey(), e.getValue()))
                .collect(Collectors.toList());
    }
}
