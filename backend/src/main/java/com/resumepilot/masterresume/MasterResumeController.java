package com.resumepilot.masterresume;

import com.resumepilot.common.ApiResponse;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/master-resume")
@RequiredArgsConstructor
@Tag(name = "Master Resume", description = "Master resume upload, AI extraction, management, and versioning endpoints")
public class MasterResumeController {

    private final MasterResumeService masterResumeService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a PDF or DOCX master resume and extract structured data using AI")
    public ResponseEntity<ApiResponse<MasterResumeDto>> uploadMasterResume(@RequestParam("file") MultipartFile file) {
        MasterResumeDto dto = masterResumeService.uploadAndExtract(file);
        return ResponseEntity.ok(ApiResponse.ok("Resume uploaded and structured successfully", dto));
    }

    @GetMapping
    @Operation(summary = "Get current user's active master resume")
    public ResponseEntity<ApiResponse<MasterResumeDto>> getMasterResume() {
        return ResponseEntity.ok(ApiResponse.ok(masterResumeService.getCurrentMasterResume()));
    }

    @PutMapping
    @Operation(summary = "Update current user's master resume (automatically snapshots if referenced by tailored resumes)")
    public ResponseEntity<ApiResponse<MasterResumeDto>> updateMasterResume(
            @Valid @RequestBody UpdateMasterResumeRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Master resume saved", masterResumeService.updateMasterResume(request)));
    }

    @PostMapping("/skills")
    @Operation(summary = "Add one or more skills directly to the user's active master resume")
    public ResponseEntity<ApiResponse<MasterResumeDto>> addSkills(
            @Valid @RequestBody AddSkillsRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Skills added to master resume",
                masterResumeService.addSkillsToMasterResume(request.skills(), request.defaultCategory())));
    }

    @PostMapping("/notes")
    @Operation(summary = "Add one or more notes or gap recommendations directly to the user's active master resume")
    public ResponseEntity<ApiResponse<MasterResumeDto>> addNotes(
            @Valid @RequestBody AddNotesRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Notes added to master resume",
                masterResumeService.addNotesToMasterResume(request.notes())));
    }

    @GetMapping("/versions")
    @Operation(summary = "List all saved master resume versions")
    public ResponseEntity<ApiResponse<List<MasterResumeVersionSummaryDto>>> listVersions() {
        return ResponseEntity.ok(ApiResponse.ok(masterResumeService.listVersions()));
    }

    @GetMapping("/versions/{id}")
    @Operation(summary = "Get a specific master resume version")
    public ResponseEntity<ApiResponse<MasterResumeDto>> getVersion(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(masterResumeService.getVersionById(id)));
    }

    @PostMapping("/versions")
    @Operation(summary = "Create a new named snapshot version of the master resume")
    public ResponseEntity<ApiResponse<MasterResumeDto>> createVersion(
            @Valid @RequestBody(required = false) CreateMasterVersionRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Version snapshot created", masterResumeService.createNewVersionSnapshot(request)));
    }

    @PostMapping("/versions/{id}/activate")
    @Operation(summary = "Set an existing master resume version as the active version")
    public ResponseEntity<ApiResponse<MasterResumeDto>> activateVersion(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Version activated", masterResumeService.activateVersion(id)));
    }

    @DeleteMapping("/versions/{id}")
    @Operation(summary = "Delete a master resume version if unreferenced and not the last version")
    public ResponseEntity<ApiResponse<MasterResumeDto>> deleteVersion(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Version deleted", masterResumeService.deleteVersion(id)));
    }

    @DeleteMapping("/uploaded-file")
    @Operation(summary = "Delete the user's stored original uploaded resume file")
    public ResponseEntity<ApiResponse<Void>> deleteUploadedFile() {
        masterResumeService.deleteUploadedFile();
        return ResponseEntity.ok(ApiResponse.okMessage("Uploaded resume file removed"));
    }
}

