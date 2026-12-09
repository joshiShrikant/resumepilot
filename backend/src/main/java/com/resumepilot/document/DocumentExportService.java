package com.resumepilot.document;

import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.resume.GeneratedResume;
import com.resumepilot.resume.GeneratedResumeRepository;
import com.resumepilot.resume.ResumeGenerationService;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeDto;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DocumentExportService implements UserDataCleanupHook {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE;

    private final ResumeGenerationService resumeService;
    private final GeneratedResumeRepository generatedResumeRepository;
    private final ResumeRenderModelBuilder renderModelBuilder;
    private final DocxResumeRenderer docxResumeRenderer;
    private final PdfResumeRenderer pdfResumeRenderer;
    private final DocumentExportRepository exportRepository;

    @Transactional
    public ExportedFile exportDocx(Long resumeId, Long versionId) {
        return export(resumeId, versionId, "DOCX");
    }

    @Transactional
    public ExportedFile exportPdf(Long resumeId, Long versionId) {
        return export(resumeId, versionId, "PDF");
    }

    @Transactional(readOnly = true)
    public List<DocumentExportDto> listExportsForResume(Long resumeId) {
        Long userId = SecurityUtils.getCurrentUserId();
        resumeService.getOwnedResume(resumeId, userId);
        return exportRepository.findByGeneratedResumeIdAndUserIdOrderByCreatedAtDesc(resumeId, userId).stream()
                .map(e -> new DocumentExportDto(
                        e.getId(), e.getGeneratedResumeId(), e.getGeneratedResumeVersionId(),
                        e.getTemplateId(), e.getLanguageCode(), e.getExportFormat(), e.getFileName(), e.getFileSizeBytes(), e.getCreatedAt()
                ))
                .toList();
    }

    private ExportedFile export(Long resumeId, Long versionId, String format) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResumeDto dto = resumeService.getById(resumeId, versionId);
        ResumeRenderModel model = renderModelBuilder.build(dto);

        byte[] content = "DOCX".equals(format)
                ? docxResumeRenderer.render(model)
                : pdfResumeRenderer.render(model);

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

        exportRepository.save(DocumentExport.builder()
                .userId(userId)
                .generatedResumeId(dto.id())
                .generatedResumeVersionId(dto.activeVersionId())
                .templateId(dto.templateId())
                .languageCode(langCode)
                .exportFormat(format)
                .fileName(fileName)
                .fileSizeBytes((long) content.length)
                .createdBy(userId)
                .build());

        GeneratedResume entity = resumeService.getOwnedResume(resumeId, userId);
        if ("DRAFT".equalsIgnoreCase(entity.getStatus())) {
            entity.setStatus("EXPORTED");
            generatedResumeRepository.save(entity);
        }

        return new ExportedFile(fileName, mediaType, content);
    }

    @Override
    public int getOrder() {
        return 5;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        exportRepository.deleteByUserId(userId);
    }

    public record ExportedFile(String fileName, String contentType, byte[] bytes) {
    }

    public record DocumentExportDto(
            Long id,
            Long generatedResumeId,
            Long generatedResumeVersionId,
            Long templateId,
            String languageCode,
            String exportFormat,
            String fileName,
            Long fileSizeBytes,
            Instant createdAt
    ) {
    }
}

