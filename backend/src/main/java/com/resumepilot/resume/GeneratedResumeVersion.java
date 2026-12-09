package com.resumepilot.resume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "generated_resume_versions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GeneratedResumeVersion extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "generated_resume_id", nullable = false)
    private GeneratedResume generatedResume;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "version_note", length = 255)
    private String versionNote;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "language_code", nullable = false, length = 15)
    @Builder.Default
    private String languageCode = "en";

    @Column(name = "estimated_ats_score")
    private Integer estimatedAtsScore;

    @Lob
    @Column(name = "contact_info_json", columnDefinition = "LONGTEXT")
    private String contactInfoJson;

    @Lob
    @Column(name = "professional_summary", columnDefinition = "LONGTEXT")
    private String professionalSummary;

    @Lob
    @Column(name = "tailoring_notes", columnDefinition = "LONGTEXT")
    private String tailoringNotes;

    @Column(name = "created_by")
    private Long createdBy;
}

