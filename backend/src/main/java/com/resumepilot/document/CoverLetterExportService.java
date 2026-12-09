package com.resumepilot.document;

import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.coverletter.CoverLetter;
import com.resumepilot.coverletter.CoverLetterRepository;
import com.resumepilot.coverletter.CoverLetterService;
import com.resumepilot.coverletter.dto.CoverLetterDtos.CoverLetterDto;
import com.resumepilot.document.DocumentExportService.ExportedFile;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class CoverLetterExportService implements UserDataCleanupHook {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE;

    private final CoverLetterService coverLetterService;
    private final CoverLetterRepository coverLetterRepository;
    private final CoverLetterRenderModelBuilder renderModelBuilder;
    private final DocxCoverLetterRenderer docxRenderer;
    private final PdfCoverLetterRenderer pdfRenderer;
    private final CoverLetterExportRepository exportRepository;

    @Transactional
    public ExportedFile exportDocx(Long coverLetterId, Long versionId) {
        return export(coverLetterId, versionId, "DOCX");
    }

    @Transactional
    public ExportedFile exportPdf(Long coverLetterId, Long versionId) {
        return export(coverLetterId, versionId, "PDF");
    }

    @Transactional(readOnly = true)
    public List<CoverLetterExportDto> listExportsForCoverLetter(Long coverLetterId) {
        Long userId = SecurityUtils.getCurrentUserId();
        coverLetterService.getOwnedCoverLetter(coverLetterId, userId);
        return exportRepository.findByCoverLetterIdAndUserIdOrderByCreatedAtDesc(coverLetterId, userId).stream()
                .map(e -> new CoverLetterExportDto(
                        e.getId(), e.getCoverLetterId(), e.getCoverLetterVersionId(),
                        e.getTemplateId(), e.getLanguageCode(), e.getExportFormat(),
                        e.getFileName(), e.getFileSizeBytes(), e.getCreatedAt()
                ))
                .toList();
    }

    private ExportedFile export(Long coverLetterId, Long versionId, String format) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetterDto dto = coverLetterService.getById(coverLetterId, versionId);
        CoverLetterRenderModel model = renderModelBuilder.build(dto);

        byte[] content = "DOCX".equals(format)
                ? docxRenderer.render(model)
                : pdfRenderer.render(model);

        String extension = "DOCX".equals(format) ? "docx" : "pdf";
        String mediaType = "DOCX".equals(format)
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "application/pdf";

        String candidateName = (dto.contactInfo() != null) ? dto.contactInfo().fullName() : null;
        String fileName = TextSanitizer.buildExportFileName(
                candidateName,
                dto.companyName(),
                dto.jobTitle(),
                dto.title(),
                extension
        );

        String langCode = LanguageCatalog.normalizeCode(dto.languageCode());

        exportRepository.save(CoverLetterExport.builder()
                .userId(userId)
                .coverLetterId(dto.id())
                .coverLetterVersionId(dto.activeVersionId())
                .templateId(dto.templateId())
                .languageCode(langCode)
                .exportFormat(format)
                .fileName(fileName)
                .fileSizeBytes((long) content.length)
                .createdBy(userId)
                .build());

        CoverLetter entity = coverLetterService.getOwnedCoverLetter(coverLetterId, userId);
        if ("DRAFT".equalsIgnoreCase(entity.getStatus())) {
            entity.setStatus("EXPORTED");
            coverLetterRepository.save(entity);
        }

        return new ExportedFile(fileName, mediaType, content);
    }

    @Override
    public int getOrder() {
        return 4;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        exportRepository.deleteByUserId(userId);
    }

    public record CoverLetterExportDto(
            Long id,
            Long coverLetterId,
            Long coverLetterVersionId,
            Long templateId,
            String languageCode,
            String exportFormat,
            String fileName,
            Long fileSizeBytes,
            Instant createdAt
    ) {
    }
}

