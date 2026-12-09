package com.resumepilot.document;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.document.DocumentExportService.DocumentExportDto;
import com.resumepilot.document.DocumentExportService.ExportedFile;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/resumes")
@RequiredArgsConstructor
@Tag(name = "Document Export", description = "DOCX and PDF resume export and export history endpoints")
public class DocumentExportController {

    private final DocumentExportService exportService;

    @PostMapping("/{id}/export/docx")
    @Operation(summary = "Export generated resume as an editable Word DOCX document")
    public ResponseEntity<byte[]> exportDocx(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        ExportedFile file = exportService.exportDocx(id, versionId);
        return buildDownloadResponse(file);
    }

    @PostMapping("/{id}/export/pdf")
    @Operation(summary = "Export generated resume as a formatted, selectable PDF document")
    public ResponseEntity<byte[]> exportPdf(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        ExportedFile file = exportService.exportPdf(id, versionId);
        return buildDownloadResponse(file);
    }

    @GetMapping("/{id}/exports")
    @Operation(summary = "List past document exports for a resume")
    public ResponseEntity<ApiResponse<List<DocumentExportDto>>> listExports(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(exportService.listExportsForResume(id)));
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

