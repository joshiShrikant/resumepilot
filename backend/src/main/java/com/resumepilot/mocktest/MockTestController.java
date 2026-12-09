package com.resumepilot.mocktest;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.mocktest.dto.MockTestDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/mock-tests")
@RequiredArgsConstructor
@Tag(name = "Mock Tests", description = "AI-generated technical mock tests with MCQs, live coding tasks, timer, and improvement plans")
public class MockTestController {

    private final MockTestService mockTestService;

    @PostMapping("/generate")
    @Operation(summary = "Generate a fresh AI technical mock test (10, 20, 30, or 50 questions incl. 2-4 coding problems)")
    public ResponseEntity<ApiResponse<MockTestDetailDto>> generate(
            @Valid @RequestBody CreateMockTestRequest request
    ) {
        MockTestDetailDto created = mockTestService.generateAndStartTest(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("AI Mock Test generated and started", created));
    }

    @GetMapping
    @Operation(summary = "List past & active mock tests with summary metrics")
    public ResponseEntity<ApiResponse<MockTestListResponseDto>> list(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(mockTestService.listTests(query, status, page, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get mock test state, questions, remaining timer, and results")
    public ResponseEntity<ApiResponse<MockTestDetailDto>> getById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(mockTestService.getTest(id)));
    }

    @PostMapping("/{id}/questions/{questionId}/answer")
    @Operation(summary = "Submit/update an MCQ selection and get immediate correctness feedback if enabled")
    public ResponseEntity<ApiResponse<MockTestQuestionDto>> submitMcqAnswer(
            @PathVariable Long id,
            @PathVariable Long questionId,
            @Valid @RequestBody SubmitMcqAnswerRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(mockTestService.submitMcqAnswer(id, questionId, request)));
    }

    @PostMapping("/{id}/questions/{questionId}/code")
    @Operation(summary = "Save candidate code solution and optionally evaluate it immediately using AI")
    public ResponseEntity<ApiResponse<MockTestQuestionDto>> submitCodingAnswer(
            @PathVariable Long id,
            @PathVariable Long questionId,
            @Valid @RequestBody SubmitCodingAnswerRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(mockTestService.saveOrEvaluateCodingAnswer(id, questionId, request)));
    }

    @PostMapping("/{id}/submit")
    @Operation(summary = "Finalize and score mock test, evaluate coding questions, and generate improvement report")
    public ResponseEntity<ApiResponse<MockTestDetailDto>> submitTest(
            @PathVariable Long id,
            @RequestBody(required = false) SubmitMockTestRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Mock test completed", mockTestService.submitTest(id, request)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a mock test record")
    public ResponseEntity<ApiResponse<Void>> deleteTest(@PathVariable Long id) {
        mockTestService.deleteTest(id);
        return ResponseEntity.ok(ApiResponse.okMessage("Mock test deleted"));
    }
}
