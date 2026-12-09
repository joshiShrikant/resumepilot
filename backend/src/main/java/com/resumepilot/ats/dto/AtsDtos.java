package com.resumepilot.ats.dto;

import java.time.Instant;
import java.util.List;

public final class AtsDtos {

    private AtsDtos() {
    }

    public record JobRequiredSkillDto(
            String skillName,
            String category,
            String requirementLevel,
            String matchStatus
    ) {
    }

    public record JobAnalysisDto(
            Long id,
            Long jobDescriptionId,
            Long masterResumeVersionId,
            int estimatedAtsScore,
            String scoreDisclaimer,
            String requiredExperienceSummary,
            String preferredExperienceSummary,
            String educationRequirements,
            String experienceAlignmentSummary,
            int keywordCoveragePct,
            List<String> matchingSkills,
            List<String> missingSkills,
            List<String> partialMatchingSkills,
            List<String> relevantExperiences,
            List<String> relevantProjects,
            List<String> importantAtsKeywords,
            List<String> softSkills,
            List<String> domainKnowledge,
            List<String> responsibilities,
            List<String> leadershipRequirements,
            List<String> potentialGaps,
            List<String> improvementSuggestions,
            List<JobRequiredSkillDto> requiredSkillsBreakdown,
            String aiModel,
            String promptVersion,
            Instant createdAt
    ) {
    }

    public record AiProviderStatusDto(
            String activeProvider,
            String configuredModel,
            boolean mockMode
    ) {
    }
}

