package com.resumepilot.resume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "generated_resumes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GeneratedResume extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "job_description_id", nullable = false)
    private Long jobDescriptionId;

    @Column(name = "master_resume_version_id", nullable = false)
    private Long masterResumeVersionId;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "company_name", nullable = false, length = 200)
    private String companyName;

    @Column(name = "job_title", nullable = false, length = 200)
    private String jobTitle;

    @Column(nullable = false, length = 40)
    @Builder.Default
    private String status = "DRAFT";

    @Column(name = "language_code", nullable = false, length = 15)
    @Builder.Default
    private String languageCode = "en";

    @Column(name = "estimated_ats_score")
    private Integer estimatedAtsScore;

    @Column(name = "current_version_number", nullable = false)
    @Builder.Default
    private int currentVersionNumber = 1;

    @Column(name = "active_version_id")
    private Long activeVersionId;

    @Column(name = "last_edited_at")
    private Instant lastEditedAt;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}

