package com.resumepilot.coverletter;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "cover_letter_versions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CoverLetterVersion extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cover_letter_id", nullable = false)
    private CoverLetter coverLetter;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "version_note", length = 255)
    private String versionNote;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "language_code", nullable = false, length = 15)
    @Builder.Default
    private String languageCode = "en";

    @Column(nullable = false, length = 40)
    @Builder.Default
    private String tone = "PROFESSIONAL";

    @Lob
    @Column(name = "contact_info_json", columnDefinition = "LONGTEXT")
    private String contactInfoJson;

    @Column(name = "recipient_name", length = 180)
    private String recipientName;

    @Column(name = "recipient_title", length = 180)
    private String recipientTitle;

    @Column(name = "company_address", length = 350)
    private String companyAddress;

    @Column(name = "letter_date", length = 80)
    private String letterDate;

    @Column(name = "subject_line", length = 300)
    private String subjectLine;

    @Column(name = "salutation", length = 200)
    private String salutation;

    @Lob
    @Column(name = "opening_paragraph", columnDefinition = "LONGTEXT")
    private String openingParagraph;

    @Lob
    @Column(name = "body_paragraphs_json", columnDefinition = "LONGTEXT")
    private String bodyParagraphsJson;

    @Lob
    @Column(name = "closing_paragraph", columnDefinition = "LONGTEXT")
    private String closingParagraph;

    @Column(name = "sign_off", length = 150)
    private String signOff;

    @Column(name = "signature_name", length = 150)
    private String signatureName;

    @Lob
    @Column(name = "keywords_highlighted_json", columnDefinition = "LONGTEXT")
    private String keywordsHighlightedJson;

    @Lob
    @Column(name = "tailoring_notes", columnDefinition = "LONGTEXT")
    private String tailoringNotes;

    @Column(name = "ai_model", length = 100)
    private String aiModel;

    @Column(name = "prompt_version", length = 60)
    private String promptVersion;

    @Column(name = "created_by")
    private Long createdBy;
}

