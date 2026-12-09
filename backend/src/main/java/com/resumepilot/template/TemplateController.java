package com.resumepilot.template;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.template.dto.CreateTemplateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/templates")
@RequiredArgsConstructor
@Tag(name = "Templates", description = "Resume template catalog endpoints")
public class TemplateController {

    private final TemplateService templateService;

    @GetMapping
    @Operation(summary = "List all active resume templates")
    public ResponseEntity<ApiResponse<List<ResumeTemplateDto>>> listTemplates() {
        return ResponseEntity.ok(ApiResponse.ok(templateService.listActiveTemplates()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a resume template by ID")
    public ResponseEntity<ApiResponse<ResumeTemplateDto>> getTemplate(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(templateService.getTemplateById(id)));
    }

    @PostMapping
    @Operation(summary = "Create a new custom resume template")
    public ResponseEntity<ApiResponse<ResumeTemplateDto>> createTemplate(
            @Valid @RequestBody CreateTemplateRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Template created", templateService.createTemplate(request)));
    }
}

