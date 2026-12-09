package com.resumepilot.jobdescription;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "job_descriptions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobDescription extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "company_name", nullable = false, length = 200)
    private String companyName;

    @Column(name = "job_title", nullable = false, length = 200)
    private String jobTitle;

    @Column(name = "job_location", length = 150)
    private String jobLocation;

    @Column(name = "job_url", length = 1000)
    private String jobUrl;

    @Column(name = "employment_type", length = 80)
    private String employmentType;

    @Lob
    @Column(name = "description_text", nullable = false, columnDefinition = "LONGTEXT")
    private String descriptionText;

    @Lob
    @Column(name = "additional_instructions", columnDefinition = "LONGTEXT")
    private String additionalInstructions;

    @Column(name = "source_file_name", length = 255)
    private String sourceFileName;

    @Column(nullable = false, length = 40)
    @Builder.Default
    private String status = "SAVED";

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}

