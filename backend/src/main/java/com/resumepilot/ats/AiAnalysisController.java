package com.resumepilot.ats;

import com.resumepilot.ai.AIProvider;
import com.resumepilot.ats.dto.AtsDtos.*;
import com.resumepilot.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Analysis", description = "Job description analysis, ATS compatibility scoring, and AI provider status")
public class AiAnalysisController {

    private final AtsAnalysisService atsAnalysisService;
    private final AIProvider aiProvider;

    @PostMapping("/analyze-job/{jobId}")
    @Operation(summary = "Analyze a job description and compare against the user's active master resume")
    public ResponseEntity<ApiResponse<JobAnalysisDto>> analyzeJob(@PathVariable Long jobId) {
        return ResponseEntity.ok(ApiResponse.ok("Job description analyzed", atsAnalysisService.analyzeJobAndMatch(jobId, null)));
    }

    @PostMapping("/match-resume/{jobId}")
    @Operation(summary = "Match a master resume version against a job description")
    public ResponseEntity<ApiResponse<JobAnalysisDto>> matchResume(
            @PathVariable Long jobId,
            @RequestParam(value = "masterVersionId", required = false) Long masterVersionId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Resume matched against JD", atsAnalysisService.analyzeJobAndMatch(jobId, masterVersionId)));
    }

    @GetMapping("/analysis/{jobId}")
    @Operation(summary = "Get the latest ATS analysis for a job description")
    public ResponseEntity<ApiResponse<JobAnalysisDto>> getLatestAnalysis(@PathVariable Long jobId) {
        return ResponseEntity.ok(ApiResponse.ok(atsAnalysisService.getLatestAnalysis(jobId)));
    }

    @GetMapping("/status")
    @Operation(summary = "Get active AI provider and configured model status (no secrets exposed)")
    public ResponseEntity<ApiResponse<AiProviderStatusDto>> getProviderStatus() {
        String provider = aiProvider.getProviderName();
        return ResponseEntity.ok(ApiResponse.ok(new AiProviderStatusDto(
                provider,
                aiProvider.getConfiguredModel(),
                "mock".equalsIgnoreCase(provider)
        )));
    }
}

