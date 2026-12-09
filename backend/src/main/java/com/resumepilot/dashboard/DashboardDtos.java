package com.resumepilot.dashboard;

import com.resumepilot.coverletter.dto.CoverLetterDtos.CoverLetterSummaryDto;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.JobDescriptionDto;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeSummaryDto;

import java.time.Instant;
import java.util.List;

public final class DashboardDtos {

    private DashboardDtos() {
    }

    public record SkillFrequencyDto(
            String skillName,
            long count
    ) {
    }

    public record MasterResumeReadinessDto(
            boolean hasMasterResume,
            int currentVersionNumber,
            int skillsCount,
            int experiencesCount,
            Instant lastUpdatedAt
    ) {
    }

    public record DashboardSummaryDto(
            long totalGeneratedResumes,
            long totalCoverLetters,
            long totalJobApplications,
            double averageEstimatedAtsScore,
            String scoreDisclaimer,
            MasterResumeReadinessDto masterResumeReadiness,
            List<SkillFrequencyDto> topTargetedSkills,
            List<JobDescriptionDto> recentJobApplications,
            List<GeneratedResumeSummaryDto> recentlyEditedResumes,
            List<CoverLetterSummaryDto> recentCoverLetters
    ) {
    }

    public record RecentActivityItemDto(
            String activityType,
            String title,
            String subtitle,
            String status,
            Instant timestamp
    ) {
    }
}
