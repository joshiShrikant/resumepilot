package com.resumepilot.masterresume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "master_resume_projects")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterResumeProject extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "master_resume_version_id", nullable = false)
    private MasterResumeVersion version;

    @Column(name = "project_name", nullable = false, length = 200)
    private String projectName;

    @Column(length = 150)
    private String role;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String description;

    @Lob
    @Column(name = "technologies_json", columnDefinition = "LONGTEXT")
    private String technologiesJson;

    @Lob
    @Column(name = "responsibilities_json", columnDefinition = "LONGTEXT")
    private String responsibilitiesJson;

    @Lob
    @Column(name = "achievements_json", columnDefinition = "LONGTEXT")
    private String achievementsJson;

    @Column(name = "start_date", length = 40)
    private String startDate;

    @Column(name = "end_date", length = 40)
    private String endDate;

    @Column(name = "is_current", nullable = false)
    @Builder.Default
    private boolean current = false;

    @Column(name = "project_url", length = 500)
    private String projectUrl;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private int displayOrder = 0;

    @Column(name = "created_by")
    private Long createdBy;
}

