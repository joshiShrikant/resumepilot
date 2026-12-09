package com.resumepilot.user;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "user_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserSettings extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "default_template_id")
    private Long defaultTemplateId;

    @Column(name = "autosave_enabled", nullable = false)
    @Builder.Default
    private boolean autosaveEnabled = true;

    @Column(name = "autosave_interval_sec", nullable = false)
    @Builder.Default
    private int autosaveIntervalSec = 10;

    @Column(name = "preferred_ai_tone", nullable = false, length = 50)
    @Builder.Default
    private String preferredAiTone = "PROFESSIONAL";

    @Column(name = "include_ats_warnings", nullable = false)
    @Builder.Default
    private boolean includeAtsWarnings = true;
}

