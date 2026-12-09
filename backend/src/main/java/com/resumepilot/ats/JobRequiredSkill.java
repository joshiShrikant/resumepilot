package com.resumepilot.ats;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "job_required_skills")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobRequiredSkill extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "job_analysis_id", nullable = false)
    private Long jobAnalysisId;

    @Column(name = "skill_name", nullable = false, length = 150)
    private String skillName;

    @Column(length = 80)
    private String category;

    @Column(name = "requirement_level", nullable = false, length = 30)
    private String requirementLevel;

    @Column(name = "match_status", length = 30)
    private String matchStatus;
}

