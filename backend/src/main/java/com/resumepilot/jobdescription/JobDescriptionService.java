package com.resumepilot.jobdescription;

import com.resumepilot.ai.dto.AiResumeModels.JobDescriptionContext;
import com.resumepilot.common.PageResponse;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.document.DocumentTextExtractor;
import com.resumepilot.document.FileValidationService;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.*;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class JobDescriptionService implements UserDataCleanupHook {

    private final JobDescriptionRepository repository;
    private final FileValidationService fileValidationService;
    private final DocumentTextExtractor documentTextExtractor;

    @Transactional
    public JobDescriptionDto create(CreateJobDescriptionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription entity = JobDescription.builder()
                .userId(userId)
                .companyName(TextSanitizer.stripHtml(request.companyName()))
                .jobTitle(TextSanitizer.stripHtml(request.jobTitle()))
                .jobLocation(TextSanitizer.stripHtml(request.jobLocation()))
                .jobUrl(TextSanitizer.cleanText(request.jobUrl()))
                .employmentType(TextSanitizer.stripHtml(request.employmentType()))
                .descriptionText(TextSanitizer.stripHtml(request.descriptionText()))
                .additionalInstructions(TextSanitizer.stripHtml(request.additionalInstructions()))
                .status("SAVED")
                .createdBy(userId)
                .build();
        return toDto(repository.save(entity));
    }

    @Transactional
    public JobDescriptionDto createFromFile(
            MultipartFile file,
            String companyName,
            String jobTitle,
            String jobLocation,
            String jobUrl,
            String employmentType,
            String additionalInstructions
    ) {
        Long userId = SecurityUtils.getCurrentUserId();
        FileValidationService.ValidatedUpload validated = fileValidationService.validateJobDescriptionFile(file);
        String extractedText = documentTextExtractor.extractText(validated);
        if (extractedText.length() < 30) {
            throw new BadRequestException("Extracted job description text is too short (minimum 30 characters)");
        }
        JobDescription entity = JobDescription.builder()
                .userId(userId)
                .companyName(TextSanitizer.stripHtml(companyName))
                .jobTitle(TextSanitizer.stripHtml(jobTitle))
                .jobLocation(TextSanitizer.stripHtml(jobLocation))
                .jobUrl(TextSanitizer.cleanText(jobUrl))
                .employmentType(TextSanitizer.stripHtml(employmentType))
                .descriptionText(TextSanitizer.stripHtml(extractedText))
                .additionalInstructions(TextSanitizer.stripHtml(additionalInstructions))
                .sourceFileName(TextSanitizer.sanitizeOriginalFilename(validated.originalFilename()))
                .status("SAVED")
                .createdBy(userId)
                .build();
        return toDto(repository.save(entity));
    }

    @Transactional(readOnly = true)
    public PageResponse<JobDescriptionDto> list(String query, String status, int page, int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        Page<JobDescription> pageResult = repository.searchUserJobs(
                userId,
                query != null ? query.trim() : null,
                status != null ? status.trim() : null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PageResponse.from(pageResult, this::toDto);
    }

    @Transactional(readOnly = true)
    public JobDescriptionDto getById(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        return toDto(getOwnedEntity(id, userId));
    }

    @Transactional
    public JobDescriptionDto update(Long id, UpdateJobDescriptionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription entity = getOwnedEntity(id, userId);
        entity.setCompanyName(TextSanitizer.stripHtml(request.companyName()));
        entity.setJobTitle(TextSanitizer.stripHtml(request.jobTitle()));
        entity.setJobLocation(TextSanitizer.stripHtml(request.jobLocation()));
        entity.setJobUrl(TextSanitizer.cleanText(request.jobUrl()));
        entity.setEmploymentType(TextSanitizer.stripHtml(request.employmentType()));
        entity.setDescriptionText(TextSanitizer.stripHtml(request.descriptionText()));
        entity.setAdditionalInstructions(TextSanitizer.stripHtml(request.additionalInstructions()));
        if (request.status() != null && !request.status().isBlank()) {
            entity.setStatus(TextSanitizer.stripHtml(request.status()));
        }
        return toDto(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription entity = getOwnedEntity(id, userId);
        entity.setDeletedAt(Instant.now());
        repository.save(entity);
    }

    @Transactional(readOnly = true)
    public JobDescription getOwnedEntity(Long id, Long userId) {
        return repository.findByIdAndUserIdAndDeletedAtIsNull(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Job application not found with id: " + id));
    }

    public JobDescriptionContext toAiContext(JobDescription jd) {
        return new JobDescriptionContext(
                jd.getCompanyName(),
                jd.getJobTitle(),
                jd.getJobLocation(),
                jd.getEmploymentType(),
                jd.getDescriptionText(),
                jd.getAdditionalInstructions()
        );
    }

    public JobDescriptionDto toDto(JobDescription jd) {
        return new JobDescriptionDto(
                jd.getId(),
                jd.getCompanyName(),
                jd.getJobTitle(),
                jd.getJobLocation(),
                jd.getJobUrl(),
                jd.getEmploymentType(),
                jd.getDescriptionText(),
                jd.getAdditionalInstructions(),
                jd.getSourceFileName(),
                jd.getStatus(),
                jd.getCreatedAt(),
                jd.getUpdatedAt()
        );
    }

    @Override
    public int getOrder() {
        return 20;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        repository.deleteByUserId(userId);
    }
}

