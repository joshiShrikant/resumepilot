package com.resumepilot.document;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

@Entity
@Table(name = "document_exports")
@EntityListeners(AuditingEntityListener.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentExport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "generated_resume_id", nullable = false)
    private Long generatedResumeId;

    @Column(name = "generated_resume_version_id", nullable = false)
    private Long generatedResumeVersionId;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "language_code", nullable = false, length = 15)
    @Builder.Default
    private String languageCode = "en";

    @Column(name = "export_format", nullable = false, length = 20)
    private String exportFormat;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_size_bytes")
    private Long fileSizeBytes;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "created_by")
    private Long createdBy;
}

