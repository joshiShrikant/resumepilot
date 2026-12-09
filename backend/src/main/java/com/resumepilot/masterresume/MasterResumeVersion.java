package com.resumepilot.masterresume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "master_resume_versions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterResumeVersion extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "master_resume_id", nullable = false)
    private MasterResume masterResume;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "version_label", length = 150)
    private String versionLabel;

    @Column(name = "is_current", nullable = false)
    @Builder.Default
    private boolean current = true;

    @Column(name = "full_name", length = 150)
    private String fullName;

    @Column(length = 255)
    private String email;

    @Column(length = 40)
    private String phone;

    @Column(length = 150)
    private String location;

    @Column(name = "linkedin_url", length = 500)
    private String linkedinUrl;

    @Column(name = "github_url", length = 500)
    private String githubUrl;

    @Column(name = "portfolio_url", length = 500)
    private String portfolioUrl;

    @Lob
    @Column(name = "photo_url", columnDefinition = "LONGTEXT")
    private String photoUrl;

    @Column(name = "include_photo", nullable = false)
    @Builder.Default
    private boolean includePhoto = false;

    @Lob
    @Column(name = "professional_summary", columnDefinition = "LONGTEXT")
    private String professionalSummary;

    @Lob
    @Column(name = "awards_json", columnDefinition = "LONGTEXT")
    private String awardsJson;

    @Lob
    @Column(name = "other_info_json", columnDefinition = "LONGTEXT")
    private String otherInfoJson;

    @Lob
    @Column(name = "raw_extracted_text", columnDefinition = "LONGTEXT")
    private String rawExtractedText;

    @Column(name = "source_type", nullable = false, length = 30)
    @Builder.Default
    private String sourceType = "MANUAL";

    @Column(name = "created_by")
    private Long createdBy;
}

