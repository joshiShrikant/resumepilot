package com.resumepilot.resume;

import com.resumepilot.ai.dto.AiResumeModels.ResumeEvaluationResult;
import com.resumepilot.common.ApiResponse;
import com.resumepilot.common.PageResponse;
import com.resumepilot.resume.dto.ResumeDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/resumes")
@RequiredArgsConstructor
@Tag(name = "Resumes", description = "Tailored resume generation, editing, versioning, and AI section actions")
public class ResumeController {

    private final ResumeGenerationService resumeService;

    @PostMapping("/generate")
    @Operation(summary = "Generate a tailored resume for a job description from the active master resume")
    public ResponseEntity<ApiResponse<GeneratedResumeDto>> generate(@Valid @RequestBody GenerateResumeRequest request) {
        GeneratedResumeDto generated = resumeService.generate(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Tailored resume generated", generated));
    }

    @GetMapping
    @Operation(summary = "List user's generated resumes with filtering and pagination")
    public ResponseEntity<ApiResponse<PageResponse<GeneratedResumeSummaryDto>>> listResumes(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(resumeService.list(query, status, page, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a generated resume (optionally at a specific version)")
    public ResponseEntity<ApiResponse<GeneratedResumeDto>> getResume(
            @PathVariable Long id,
            @RequestParam(value = "versionId", required = false) Long versionId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(resumeService.getById(id, versionId)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Save manual edits, section ordering, or template selection (no AI call)")
    public ResponseEntity<ApiResponse<GeneratedResumeDto>> updateResume(
            @PathVariable Long id,
            @Valid @RequestBody UpdateResumeRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Resume saved", resumeService.update(id, request)));
    }

    @PostMapping("/{id}/regenerate-section")
    @Operation(summary = "Generate an AI suggestion for a single section without overwriting current content")
    public ResponseEntity<ApiResponse<RegenerateSectionResponse>> regenerateSection(
            @PathVariable Long id,
            @Valid @RequestBody RegenerateSectionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "AI suggestion generated — review and accept to apply",
                resumeService.regenerateSection(id, request)
        ));
    }

    @PostMapping("/{id}/evaluate")
    @Operation(summary = "Run AI quality and factual alignment evaluation on the tailored resume")
    public ResponseEntity<ApiResponse<ResumeEvaluationResult>> evaluateResume(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(resumeService.evaluateResume(id)));
    }

    @PostMapping("/{id}/translate")
    @Operation(summary = "Convert and localize a tailored resume into German or any supported EU language")
    public ResponseEntity<ApiResponse<GeneratedResumeDto>> translateResume(
            @PathVariable Long id,
            @Valid @RequestBody TranslateResumeRequest request
    ) {
        GeneratedResumeDto translated = resumeService.translate(id, request);
        return ResponseEntity.ok(ApiResponse.ok("Resume localized into target language", translated));
    }

    @PostMapping("/{id}/duplicate")
    @Operation(summary = "Duplicate an existing generated resume")
    public ResponseEntity<ApiResponse<GeneratedResumeDto>> duplicateResume(@PathVariable Long id) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Resume duplicated", resumeService.duplicate(id)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete a generated resume")
    public ResponseEntity<ApiResponse<Void>> deleteResume(@PathVariable Long id) {
        resumeService.delete(id);
        return ResponseEntity.ok(ApiResponse.okMessage("Resume deleted"));
    }
}

