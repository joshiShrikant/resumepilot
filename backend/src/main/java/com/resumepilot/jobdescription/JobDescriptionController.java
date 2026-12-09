package com.resumepilot.jobdescription;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.common.PageResponse;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/jobs")
@RequiredArgsConstructor
@Tag(name = "Job Descriptions", description = "Job application & job description management endpoints")
public class JobDescriptionController {

    private final JobDescriptionService jobDescriptionService;

    @PostMapping
    @Operation(summary = "Create a new job application with pasted job description")
    public ResponseEntity<ApiResponse<JobDescriptionDto>> createJob(@Valid @RequestBody CreateJobDescriptionRequest request) {
        JobDescriptionDto created = jobDescriptionService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Job description saved", created));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Create a job application by uploading a JD file (TXT, PDF, DOCX)")
    public ResponseEntity<ApiResponse<JobDescriptionDto>> uploadJob(
            @RequestParam("file") MultipartFile file,
            @RequestParam("companyName") @NotBlank String companyName,
            @RequestParam("jobTitle") @NotBlank String jobTitle,
            @RequestParam(value = "jobLocation", required = false) String jobLocation,
            @RequestParam(value = "jobUrl", required = false) String jobUrl,
            @RequestParam(value = "employmentType", required = false) String employmentType,
            @RequestParam(value = "additionalInstructions", required = false) String additionalInstructions
    ) {
        JobDescriptionDto created = jobDescriptionService.createFromFile(
                file, companyName, jobTitle, jobLocation, jobUrl, employmentType, additionalInstructions
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Job description uploaded and saved", created));
    }

    @GetMapping
    @Operation(summary = "List user's saved job descriptions with search and pagination")
    public ResponseEntity<ApiResponse<PageResponse<JobDescriptionDto>>> listJobs(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(jobDescriptionService.list(query, status, page, size)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a job description by ID")
    public ResponseEntity<ApiResponse<JobDescriptionDto>> getJob(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(jobDescriptionService.getById(id)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a saved job description")
    public ResponseEntity<ApiResponse<JobDescriptionDto>> updateJob(
            @PathVariable Long id,
            @Valid @RequestBody UpdateJobDescriptionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Job description updated", jobDescriptionService.update(id, request)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a job description")
    public ResponseEntity<ApiResponse<Void>> deleteJob(@PathVariable Long id) {
        jobDescriptionService.delete(id);
        return ResponseEntity.ok(ApiResponse.okMessage("Job description deleted"));
    }
}

