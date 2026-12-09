package com.resumepilot.masterresume;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "master_resume_education")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterResumeEducation extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "master_resume_version_id", nullable = false)
    private MasterResumeVersion version;

    @Column(nullable = false, length = 255)
    private String institution;

    @Column(nullable = false, length = 200)
    private String degree;

    @Column(name = "field_of_study", length = 200)
    private String fieldOfStudy;

    @Column(length = 150)
    private String location;

    @Column(name = "start_date", length = 40)
    private String startDate;

    @Column(name = "end_date", length = 40)
    private String endDate;

    @Column(length = 30)
    private String gpa;

    @Column(length = 255)
    private String honors;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private int displayOrder = 0;

    @Column(name = "created_by")
    private Long createdBy;
}

