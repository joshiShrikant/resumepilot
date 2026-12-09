package com.resumepilot.autoapply;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "auto_apply_applications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoApplyApplication extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "job_description_id")
    private Long jobDescriptionId;

    @Column(name = "generated_resume_id")
    private Long generatedResumeId;

    @Column(name = "cover_letter_id")
    private Long coverLetterId;

    @Column(name = "source_url", nullable = false, length = 1000)
    private String sourceUrl;

    @Column(name = "apply_url", nullable = false, length = 1000)
    private String applyUrl;

    @Column(name = "ats_platform", nullable = false, length = 50)
    private String atsPlatform;

    @Column(name = "company_name", nullable = false, length = 200)
    private String companyName;

    @Column(name = "job_title", nullable = false, length = 200)
    private String jobTitle;

    @Column(name = "job_location", length = 150)
    private String jobLocation;

    @Column(name = "scrape_status", nullable = false, length = 40)
    @Builder.Default
    private String scrapeStatus = "SCRAPED";

    @Column(name = "scrape_message", length = 500)
    private String scrapeMessage;

    @Column(nullable = false, length = 40)
    @Builder.Default
    private String status = "PREPARING";

    @Lob
    @Column(name = "fill_payload_json", columnDefinition = "LONGTEXT")
    private String fillPayloadJson;

    @Lob
    @Column(name = "screening_qa_json", columnDefinition = "LONGTEXT")
    private String screeningQaJson;

    @Column(name = "fields_detected_count", nullable = false)
    @Builder.Default
    private int fieldsDetectedCount = 0;

    @Column(name = "fields_filled_count", nullable = false)
    @Builder.Default
    private int fieldsFilledCount = 0;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String notes;

    @Column(name = "applied_at")
    private Instant appliedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}
