package com.resumepilot.autoapply;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "auto_apply_profiles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoApplyProfile extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "work_authorization", length = 160)
    private String workAuthorization;

    @Column(name = "requires_sponsorship", nullable = false)
    @Builder.Default
    private boolean requiresSponsorship = false;

    @Column(name = "notice_period", length = 120)
    private String noticePeriod;

    @Column(name = "salary_expectation", length = 120)
    private String salaryExpectation;

    @Column(name = "willing_to_relocate", nullable = false)
    @Builder.Default
    private boolean willingToRelocate = true;

    @Column(name = "remote_preference", length = 80)
    private String remotePreference;

    @Column(name = "years_experience", length = 40)
    private String yearsExperience;

    @Column(name = "current_company", length = 160)
    private String currentCompany;

    @Column(name = "current_title", length = 160)
    private String currentTitle;

    @Column(name = "city", length = 120)
    private String city;

    @Column(name = "country", length = 120)
    private String country;

    @Lob
    @Column(name = "default_cover_note", columnDefinition = "LONGTEXT")
    private String defaultCoverNote;

    @Lob
    @Column(name = "custom_qa_json", columnDefinition = "LONGTEXT")
    private String customQaJson;
}
