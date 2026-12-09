package com.resumepilot.coverletter;

import com.resumepilot.ai.dto.AiResumeModels.CoverLetterRefinementResult;
import com.resumepilot.common.ApiResponse;
import com.resumepilot.common.PageResponse;
import com.resumepilot.coverletter.dto.CoverLetterDtos.*;
import com.resumepilot.document.CoverLetterExportService;
import com.resumepilot.document.CoverLetterExportService.CoverLetterExportDto;
import com.resumepilot.document.DocumentExportService.ExportedFile;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/cover-letters")
@RequiredArgsConstructor
@Tag(name = "Cover Letters", description = "Tailored cover letter generation, editing, localization, and document exports")
public class CoverLetterController {

    private final CoverLetterService coverLetterService;
    private final CoverLetterExportService exportService;

    @PostMapping("/generate")
    @Operation(summary = "Generate a tailored cover letter strictly grounded in Master Resume and Job Description")
    public ResponseEntity<ApiResponse<CoverLetterDto>> generate(
            @Valid @RequestBody GenerateCoverLetterRequest request
    ) {
        CoverLetterDto created = coverLetterService.generate(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tailored cover letter generated", created));
    }

    @GetMapping
    @Operation(summary = "List user's cover letters with filtering and pagination")
    public ResponseEntity<ApiResponse<PageResponse<CoverLetterSummaryDto>>> list(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "languageCode", required = false) String languageCode,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(coverLetterService.list(query, status, languageCode, page, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a cover letter (optionally at a specific version)")
    public ResponseEntity<ApiResponse<CoverLetterDto>> getById(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(coverLetterService.getById(id, versionId)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Save manual edits, tone, template, recipient block, or new version (no AI call)")
    public ResponseEntity<ApiResponse<CoverLetterDto>> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateCoverLetterRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cover letter saved", coverLetterService.update(id, request)));
    }

    @PostMapping("/{id}/improve")
    @Operation(summary = "Generate AI writing refinement suggestions for a cover letter without overwriting saved text")
    public ResponseEntity<ApiResponse<CoverLetterRefinementResult>> improve(
            @PathVariable Long id,
            @Valid @RequestBody ImproveCoverLetterRequest request
    ) {
        CoverLetterRefinementResult result = coverLetterService.improve(id, request);
        return ResponseEntity.ok(ApiResponse.ok("AI refinement suggestion ready — review and accept to apply", result));
    }

    @PostMapping("/{id}/translate")
    @Operation(summary = "Convert and localize a cover letter into German or any supported EU language")
    public ResponseEntity<ApiResponse<CoverLetterDto>> translate(
            @PathVariable Long id,
            @Valid @RequestBody TranslateCoverLetterRequest request
    ) {
        CoverLetterDto translated = coverLetterService.translate(id, request);
        return ResponseEntity.ok(ApiResponse.ok("Cover letter localized into target language", translated));
    }

    @PostMapping("/{id}/duplicate")
    @Operation(summary = "Duplicate an existing cover letter")
    public ResponseEntity<ApiResponse<CoverLetterDto>> duplicate(@PathVariable Long id) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Cover letter duplicated", coverLetterService.duplicate(id)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete a cover letter")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        coverLetterService.delete(id);
        return ResponseEntity.ok(ApiResponse.okMessage("Cover letter deleted"));
    }

    @PostMapping("/{id}/export/docx")
    @Operation(summary = "Export tailored cover letter as an editable Word DOCX document")
    public ResponseEntity<byte[]> exportDocx(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        return buildDownloadResponse(exportService.exportDocx(id, versionId));
    }

    @PostMapping("/{id}/export/pdf")
    @Operation(summary = "Export tailored cover letter as a Unicode PDF document")
    public ResponseEntity<byte[]> exportPdf(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        return buildDownloadResponse(exportService.exportPdf(id, versionId));
    }

    @GetMapping("/{id}/exports")
    @Operation(summary = "List past exports for a cover letter")
    public ResponseEntity<ApiResponse<List<CoverLetterExportDto>>> listExports(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(exportService.listExportsForCoverLetter(id)));
    }

    private ResponseEntity<byte[]> buildDownloadResponse(ExportedFile file) {
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.fileName())
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.bytes().length)
                .body(file.bytes());
    }
}

