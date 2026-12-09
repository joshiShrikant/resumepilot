package com.resumepilot.masterresume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "master_resume_skills")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterResumeSkill extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "master_resume_version_id", nullable = false)
    private MasterResumeVersion version;

    @Column(nullable = false, length = 80)
    private String category;

    @Column(name = "skill_name", nullable = false, length = 150)
    private String skillName;

    @Column(name = "proficiency_level", length = 40)
    private String proficiencyLevel;

    @Column(name = "years_of_experience", precision = 4, scale = 1)
    private BigDecimal yearsOfExperience;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private int displayOrder = 0;

    @Column(name = "created_by")
    private Long createdBy;
}

