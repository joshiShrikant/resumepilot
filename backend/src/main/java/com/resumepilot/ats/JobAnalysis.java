package com.resumepilot.ats;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "job_analysis")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobAnalysis extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "job_description_id", nullable = false)
    private Long jobDescriptionId;

    @Column(name = "master_resume_version_id")
    private Long masterResumeVersionId;

    @Column(name = "estimated_ats_score")
    private Integer estimatedAtsScore;

    @Column(name = "score_disclaimer", length = 500)
    private String scoreDisclaimer;

    @Column(name = "required_experience_summary", length = 500)
    private String requiredExperienceSummary;

    @Column(name = "preferred_experience_summary", length = 500)
    private String preferredExperienceSummary;

    @Column(name = "education_requirements", length = 500)
    private String educationRequirements;

    @Lob
    @Column(name = "experience_alignment_summary", columnDefinition = "LONGTEXT")
    private String experienceAlignmentSummary;

    @Column(name = "keyword_coverage_pct")
    private Integer keywordCoveragePct;

    @Lob
    @Column(name = "matching_skills_json", columnDefinition = "LONGTEXT")
    private String matchingSkillsJson;

    @Lob
    @Column(name = "missing_skills_json", columnDefinition = "LONGTEXT")
    private String missingSkillsJson;

    @Lob
    @Column(name = "partial_skills_json", columnDefinition = "LONGTEXT")
    private String partialSkillsJson;

    @Lob
    @Column(name = "relevant_experiences_json", columnDefinition = "LONGTEXT")
    private String relevantExperiencesJson;

    @Lob
    @Column(name = "relevant_projects_json", columnDefinition = "LONGTEXT")
    private String relevantProjectsJson;

    @Lob
    @Column(name = "ats_keywords_json", columnDefinition = "LONGTEXT")
    private String atsKeywordsJson;

    @Lob
    @Column(name = "soft_skills_json", columnDefinition = "LONGTEXT")
    private String softSkillsJson;

    @Lob
    @Column(name = "domain_knowledge_json", columnDefinition = "LONGTEXT")
    private String domainKnowledgeJson;

    @Lob
    @Column(name = "responsibilities_json", columnDefinition = "LONGTEXT")
    private String responsibilitiesJson;

    @Lob
    @Column(name = "leadership_requirements_json", columnDefinition = "LONGTEXT")
    private String leadershipRequirementsJson;

    @Lob
    @Column(name = "potential_gaps_json", columnDefinition = "LONGTEXT")
    private String potentialGapsJson;

    @Lob
    @Column(name = "improvement_suggestions_json", columnDefinition = "LONGTEXT")
    private String improvementSuggestionsJson;

    @Column(name = "ai_model", length = 100)
    private String aiModel;

    @Column(name = "prompt_version", length = 50)
    private String promptVersion;

    @Column(name = "created_by")
    private Long createdBy;
}

