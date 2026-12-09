package com.resumepilot.masterresume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "master_resume_experiences")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterResumeExperience extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "master_resume_version_id", nullable = false)
    private MasterResumeVersion version;

    @Column(name = "company_name", nullable = false, length = 200)
    private String companyName;

    @Column(name = "job_title", nullable = false, length = 200)
    private String jobTitle;

    @Column(length = 150)
    private String location;

    @Column(name = "start_date", length = 40)
    private String startDate;

    @Column(name = "end_date", length = 40)
    private String endDate;

    @Column(name = "is_current", nullable = false)
    @Builder.Default
    private boolean current = false;

    @Lob
    @Column(name = "responsibilities_json", columnDefinition = "LONGTEXT")
    private String responsibilitiesJson;

    @Lob
    @Column(name = "achievements_json", columnDefinition = "LONGTEXT")
    private String achievementsJson;

    @Lob
    @Column(name = "technologies_json", columnDefinition = "LONGTEXT")
    private String technologiesJson;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private int displayOrder = 0;

    @Column(name = "created_by")
    private Long createdBy;
}

