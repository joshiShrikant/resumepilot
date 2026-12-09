package com.resumepilot.autoapply;

import com.resumepilot.autoapply.dto.AutoApplyDtos.*;
import com.resumepilot.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auto-apply")
@RequiredArgsConstructor
@Tag(name = "Auto-Apply Co-Pilot", description = "URL scraping, auto-tailoring, screening Q&A, Co-Pilot form-fill packets, and application tracking")
public class AutoApplyController {

    private final AutoApplyService autoApplyService;

    @GetMapping("/profile")
    @Operation(summary = "Get user's Auto-Apply Co-Pilot fill defaults")
    public ResponseEntity<ApiResponse<AutoApplyProfileDto>> getProfile() {
        return ResponseEntity.ok(ApiResponse.ok(autoApplyService.getProfile()));
    }

    @PutMapping("/profile")
    @Operation(summary = "Save or update Auto-Apply Co-Pilot fill defaults")
    public ResponseEntity<ApiResponse<AutoApplyProfileDto>> updateProfile(
            @Valid @RequestBody UpdateAutoApplyProfileRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Auto-Apply defaults saved", autoApplyService.updateProfile(request)));
    }

    @PostMapping("/inspect-url")
    @Operation(summary = "Inspect a job posting URL or apply link, detect ATS platform, and extract JD")
    public ResponseEntity<ApiResponse<ScrapedJobPreviewDto>> inspectUrl(
            @Valid @RequestBody InspectJobUrlRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(autoApplyService.inspectUrl(request.url())));
    }

    @PostMapping("/capture-tab")
    @Operation(summary = "Capture job posting directly from the user's open browser tab via Co-Pilot extension")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> captureFromTab(
            @Valid @RequestBody CaptureTabJobRequest request
    ) {
        AutoApplyApplicationDto created = autoApplyService.captureFromBrowserTab(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Captured job & prepared Auto-Apply Co-Pilot packet", created));
    }

    @PostMapping("/prepare")
    @Operation(summary = "Generate tailored CV, optional cover letter, and Co-Pilot fill packet for a job URL")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> prepareApplication(
            @Valid @RequestBody PrepareAutoApplyRequest request
    ) {
        AutoApplyApplicationDto created = autoApplyService.prepareApplication(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Auto-Apply Co-Pilot packet ready", created));
    }

    @GetMapping
    @Operation(summary = "List Auto-Apply applications and summary pipeline counters")
    public ResponseEntity<ApiResponse<AutoApplyListResponseDto>> listApplications(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(autoApplyService.listApplications(query, status, page, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get single Auto-Apply Co-Pilot packet & details")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> getApplication(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(autoApplyService.getApplication(id)));
    }

    @GetMapping("/match")
    @Operation(summary = "Find matching Auto-Apply Co-Pilot packet for an open browser tab URL")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> matchForUrl(
            @RequestParam("url") String url
    ) {
        return ResponseEntity.ok(ApiResponse.ok(autoApplyService.findMatchingForUrl(url)));
    }

    @PostMapping("/{id}/answer-questions")
    @Operation(summary = "Draft truthful AI answers or update candidate answers for screening questions")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> answerQuestions(
            @PathVariable Long id,
            @Valid @RequestBody AnswerQuestionsRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Screening answers updated",
                autoApplyService.answerQuestions(id, request)
        ));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update application Co-Pilot review status or mark as Applied")
    public ResponseEntity<ApiResponse<AutoApplyApplicationDto>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateAutoApplyStatusRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Application status updated",
                autoApplyService.updateStatus(id, request)
        ));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove an Auto-Apply item from tracker")
    public ResponseEntity<ApiResponse<Void>> deleteApplication(@PathVariable Long id) {
        autoApplyService.deleteApplication(id);
        return ResponseEntity.ok(ApiResponse.okMessage("Auto-Apply entry deleted"));
    }

    @GetMapping("/extension/download")
    @Operation(summary = "Download the unpacked ResumePilot Chrome Co-Pilot Extension as ZIP")
    public ResponseEntity<byte[]> downloadExtensionZip() {
        byte[] zip = autoApplyService.buildChromeExtensionZip();
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename("ResumePilot-CoPilot-Extension.zip")
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .contentLength(zip.length)
                .body(zip);
    }
}
