package com.resumepilot.masterresume;

import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.common.FileStorageService;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.document.DocumentTextExtractor;
import com.resumepilot.document.FileValidationService;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ConflictException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.masterresume.dto.MasterResumeDtos;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.User;
import com.resumepilot.user.UserDataCleanupHook;
import com.resumepilot.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MasterResumeService implements UserDataCleanupHook {

    private final MasterResumeRepository masterResumeRepository;
    private final MasterResumeVersionRepository versionRepository;
    private final MasterResumeExperienceRepository experienceRepository;
    private final MasterResumeSkillRepository skillRepository;
    private final MasterResumeProjectRepository projectRepository;
    private final MasterResumeEducationRepository educationRepository;
    private final MasterResumeCertificationRepository certificationRepository;
    private final UserRepository userRepository;
    private final FileValidationService fileValidationService;
    private final FileStorageService fileStorageService;
    private final DocumentTextExtractor documentTextExtractor;
    private final AIProvider aiProvider;
    private final JsonUtils jsonUtils;
    private final MasterResumeMapper mapper;
    private final List<MasterResumeVersionUsageChecker> versionUsageCheckers;
    private final TransactionTemplate transactionTemplate;

    public MasterResumeDto uploadAndExtract(MultipartFile file) {
        Long userId = SecurityUtils.getCurrentUserId();
        FileValidationService.ValidatedUpload validated = fileValidationService.validateResumeFile(file);
        String rawText = documentTextExtractor.extractText(validated);
        String storedPath = fileStorageService.storeUserFile(userId, validated.originalFilename(), validated.bytes());

        ExtractedResumeData extracted = aiProvider.extractMasterResume(rawText, userId);

        return transactionTemplate.execute(status -> {
            MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                    .orElseGet(() -> masterResumeRepository.save(MasterResume.builder()
                            .userId(userId)
                            .currentVersionNumber(0)
                            .createdBy(userId)
                            .build()));

            // Clean up any previous uploaded raw file if replaced
            if (master.getStoredFilePath() != null && !master.getStoredFilePath().equals(storedPath)) {
                fileStorageService.deleteStoredFile(master.getStoredFilePath());
            }

            int nextVersion = master.getCurrentVersionNumber() + 1;
            versionRepository.clearCurrentFlag(master.getId());

            PersonalDetailsDto pd = extracted.personalDetails();
            User user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);

            MasterResumeVersion version = MasterResumeVersion.builder()
                    .masterResume(master)
                    .versionNumber(nextVersion)
                    .versionLabel("Uploaded: " + TextSanitizer.sanitizeOriginalFilename(validated.originalFilename()))
                    .current(true)
                    .fullName(fallbackIfBlank(pd != null ? pd.fullName() : null, user != null ? user.getFullName() : ""))
                    .email(fallbackIfBlank(pd != null ? pd.email() : null, user != null ? user.getEmail() : ""))
                    .phone(pd != null ? TextSanitizer.stripHtml(pd.phone()) : "")
                    .location(pd != null ? TextSanitizer.stripHtml(pd.location()) : "")
                    .linkedinUrl(pd != null ? TextSanitizer.cleanText(pd.linkedinUrl()) : "")
                    .githubUrl(pd != null ? TextSanitizer.cleanText(pd.githubUrl()) : "")
                    .portfolioUrl(pd != null ? TextSanitizer.cleanText(pd.portfolioUrl()) : "")
                    .professionalSummary(TextSanitizer.stripHtml(extracted.professionalSummary()))
                    .awardsJson(jsonUtils.toJson(cleanStringList(extracted.awardsAndAchievements())))
                    .otherInfoJson(jsonUtils.toJson(cleanStringList(extracted.otherInformation())))
                    .rawExtractedText(rawText)
                    .sourceType("UPLOAD")
                    .createdBy(userId)
                    .build();
            MasterResumeVersion savedVersion = versionRepository.save(version);

            saveExtractedChildren(savedVersion, extracted, userId);

            master.setActiveVersionId(savedVersion.getId());
            master.setCurrentVersionNumber(nextVersion);
            master.setOriginalFileName(TextSanitizer.sanitizeOriginalFilename(validated.originalFilename()));
            master.setStoredFilePath(storedPath);
            master.setFileMimeType(validated.mimeType());
            master.setFileSizeBytes((long) validated.bytes().length);
            master.setLastExtractedAt(Instant.now());
            masterResumeRepository.save(master);

            return loadVersionDto(master, savedVersion);
        });
    }

    @Transactional
    public MasterResumeDto getCurrentMasterResume() {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> initializeEmptyMasterResume(userId));
        MasterResumeVersion activeVersion = resolveActiveVersion(master);
        return loadVersionDto(master, activeVersion);
    }

    @Transactional
    public MasterResumeDto updateMasterResume(UpdateMasterResumeRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> initializeEmptyMasterResume(userId));
        MasterResumeVersion currentVersion = resolveActiveVersion(master);

        boolean referencedElsewhere = versionUsageCheckers.stream()
                .anyMatch(checker -> checker.isVersionReferenced(currentVersion.getId()));
        boolean explicitNewVersion = Boolean.TRUE.equals(request.createNewVersion());

        MasterResumeVersion targetVersion;
        if (referencedElsewhere || explicitNewVersion) {
            int nextVersion = master.getCurrentVersionNumber() + 1;
            versionRepository.clearCurrentFlag(master.getId());
            targetVersion = MasterResumeVersion.builder()
                    .masterResume(master)
                    .versionNumber(nextVersion)
                    .versionLabel(request.versionLabel() != null && !request.versionLabel().isBlank()
                            ? TextSanitizer.stripHtml(request.versionLabel())
                            : "Master v" + nextVersion)
                    .current(true)
                    .sourceType("MANUAL")
                    .rawExtractedText(currentVersion.getRawExtractedText())
                    .createdBy(userId)
                    .build();
            targetVersion = versionRepository.save(targetVersion);
            master.setCurrentVersionNumber(nextVersion);
            master.setActiveVersionId(targetVersion.getId());
            masterResumeRepository.save(master);
        } else {
            targetVersion = currentVersion;
            if (request.versionLabel() != null && !request.versionLabel().isBlank()) {
                targetVersion.setVersionLabel(TextSanitizer.stripHtml(request.versionLabel()));
            }
        }

        applyUpdateToVersion(targetVersion, request, userId);
        return loadVersionDto(master, targetVersion);
    }

    @Transactional(readOnly = true)
    public List<MasterResumeVersionSummaryDto> listVersions() {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId).orElse(null);
        if (master == null) {
            return List.of();
        }
        return versionRepository.findByMasterResumeIdOrderByVersionNumberDesc(master.getId()).stream()
                .map(mapper::toVersionSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public MasterResumeDto getVersionById(Long versionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResumeVersion version = versionRepository.findByIdAndMasterResumeUserId(versionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Master resume version not found"));
        return loadVersionDto(version.getMasterResume(), version);
    }

    @Transactional
    public MasterResumeDto createNewVersionSnapshot(CreateMasterVersionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> initializeEmptyMasterResume(userId));

        MasterResumeVersion source = request != null && request.sourceVersionId() != null
                ? versionRepository.findByIdAndMasterResumeUserId(request.sourceVersionId(), userId)
                .orElseThrow(() -> new ResourceNotFoundException("Source master resume version not found"))
                : resolveActiveVersion(master);

        int nextNumber = master.getCurrentVersionNumber() + 1;
        versionRepository.clearCurrentFlag(master.getId());

        String label = request != null && request.versionLabel() != null && !request.versionLabel().isBlank()
                ? TextSanitizer.stripHtml(request.versionLabel())
                : "Snapshot v" + nextNumber;

        MasterResumeVersion cloned = MasterResumeVersion.builder()
                .masterResume(master)
                .versionNumber(nextNumber)
                .versionLabel(label)
                .current(true)
                .fullName(source.getFullName())
                .email(source.getEmail())
                .phone(source.getPhone())
                .location(source.getLocation())
                .linkedinUrl(source.getLinkedinUrl())
                .githubUrl(source.getGithubUrl())
                .portfolioUrl(source.getPortfolioUrl())
                .photoUrl(source.getPhotoUrl())
                .includePhoto(source.isIncludePhoto())
                .professionalSummary(source.getProfessionalSummary())
                .awardsJson(source.getAwardsJson())
                .otherInfoJson(source.getOtherInfoJson())
                .rawExtractedText(source.getRawExtractedText())
                .sourceType("SNAPSHOT")
                .createdBy(userId)
                .build();
        MasterResumeVersion savedClone = versionRepository.save(cloned);

        cloneChildren(source.getId(), savedClone, userId);

        master.setCurrentVersionNumber(nextNumber);
        master.setActiveVersionId(savedClone.getId());
        masterResumeRepository.save(master);

        return loadVersionDto(master, savedClone);
    }

    @Transactional
    public MasterResumeDto activateVersion(Long versionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResumeVersion version = versionRepository.findByIdAndMasterResumeUserId(versionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Master resume version not found"));
        MasterResume master = version.getMasterResume();
        versionRepository.clearCurrentFlag(master.getId());
        version.setCurrent(true);
        versionRepository.save(version);
        master.setActiveVersionId(version.getId());
        masterResumeRepository.save(master);
        return loadVersionDto(master, version);
    }

    @Transactional
    public MasterResumeDto deleteVersion(Long versionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResumeVersion version = versionRepository.findByIdAndMasterResumeUserId(versionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Master resume version not found"));
        MasterResume master = version.getMasterResume();

        if (versionRepository.countByMasterResumeId(master.getId()) <= 1) {
            throw new BadRequestException("Cannot delete the only remaining master resume version.");
        }

        boolean referenced = versionUsageCheckers.stream().anyMatch(c -> c.isVersionReferenced(versionId));
        if (referenced) {
            throw new ConflictException("Cannot delete this master resume version because it is referenced by saved job analyses, tailored resumes, or cover letters.");
        }

        boolean wasActive = version.isCurrent() || Objects.equals(master.getActiveVersionId(), versionId);

        skillRepository.deleteByVersionId(versionId);
        experienceRepository.deleteByVersionId(versionId);
        projectRepository.deleteByVersionId(versionId);
        educationRepository.deleteByVersionId(versionId);
        certificationRepository.deleteByVersionId(versionId);
        skillRepository.flush();

        versionRepository.delete(version);
        versionRepository.flush();

        List<MasterResumeVersion> remaining = versionRepository.findByMasterResumeIdOrderByVersionNumberDesc(master.getId());
        MasterResumeVersion nextActive = wasActive
                ? remaining.stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("No remaining master resume version found"))
                : remaining.stream()
                        .filter(v -> Objects.equals(v.getId(), master.getActiveVersionId()) || v.isCurrent())
                        .findFirst()
                        .orElseGet(() -> remaining.get(0));

        if (!nextActive.isCurrent()) {
            versionRepository.clearCurrentFlag(master.getId());
            nextActive.setCurrent(true);
            versionRepository.save(nextActive);
        }
        master.setActiveVersionId(nextActive.getId());
        master.setCurrentVersionNumber(nextActive.getVersionNumber());
        masterResumeRepository.save(master);

        return loadVersionDto(master, nextActive);
    }

    @Transactional
    public void deleteUploadedFile() {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Master resume not found"));
        if (master.getStoredFilePath() != null) {
            fileStorageService.deleteStoredFile(master.getStoredFilePath());
        }
        master.setStoredFilePath(null);
        master.setOriginalFileName(null);
        master.setFileMimeType(null);
        master.setFileSizeBytes(null);
        masterResumeRepository.save(master);
    }

    @Transactional
    public MasterResumeDto addSkillsToMasterResume(List<String> skills, String defaultCategory) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> initializeEmptyMasterResume(userId));
        MasterResumeVersion version = resolveActiveVersion(master);

        List<MasterResumeSkill> existing = skillRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId());
        Set<String> existingLower = existing.stream()
                .map(s -> s.getSkillName().trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());

        int nextOrder = existing.stream().mapToInt(MasterResumeSkill::getDisplayOrder).max().orElse(0) + 1;
        boolean addedAny = false;

        for (String raw : skills) {
            if (raw == null || raw.isBlank()) continue;
            String clean = TextSanitizer.stripHtml(raw).trim();
            if (clean.isBlank() || existingLower.contains(clean.toLowerCase(Locale.ROOT))) continue;

            String cat = (defaultCategory != null && !defaultCategory.isBlank())
                    ? defaultCategory.trim()
                    : classifySkill(clean);

            skillRepository.save(MasterResumeSkill.builder()
                    .version(version)
                    .category(cat)
                    .skillName(clean)
                    .proficiencyLevel("ADVANCED")
                    .yearsOfExperience(null)
                    .displayOrder(nextOrder++)
                    .createdBy(userId)
                    .build());
            existingLower.add(clean.toLowerCase(Locale.ROOT));
            addedAny = true;
        }

        if (addedAny) {
            skillRepository.flush();
            version.setUpdatedAt(Instant.now());
            versionRepository.save(version);
        }

        return loadVersionDto(master, version);
    }

    @Transactional
    public MasterResumeDto addNotesToMasterResume(List<String> notes) {
        Long userId = SecurityUtils.getCurrentUserId();
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> initializeEmptyMasterResume(userId));
        MasterResumeVersion version = resolveActiveVersion(master);

        List<String> existingNotes = jsonUtils.fromStringListJson(version.getOtherInfoJson());
        List<String> updatedNotes = new ArrayList<>(existingNotes != null ? existingNotes : List.of());
        Set<String> existingLower = updatedNotes.stream()
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());

        boolean addedAny = false;
        for (String raw : notes) {
            if (raw == null || raw.isBlank()) continue;
            String clean = TextSanitizer.stripHtml(raw).trim();
            if (clean.isBlank() || existingLower.contains(clean.toLowerCase(Locale.ROOT))) continue;
            updatedNotes.add(clean);
            existingLower.add(clean.toLowerCase(Locale.ROOT));
            addedAny = true;
        }

        if (addedAny) {
            version.setOtherInfoJson(jsonUtils.toJson(updatedNotes));
            version.setUpdatedAt(Instant.now());
            versionRepository.save(version);
        }

        return loadVersionDto(master, version);
    }

    private String classifySkill(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.matches(".*\\b(jasmine|karma|junit|mockito|jest|cypress|playwright|selenium|testng|vitest|tdd|protractor|unit testing|integration testing|testing|test)\\b.*")) {
            return "TESTING";
        }
        if (n.matches(".*\\b(docker|kubernetes|k8s|ci/cd|jenkins|github actions|gitlab ci|terraform|ansible|linux|maven|gradle|nginx)\\b.*")) {
            return "DEVOPS";
        }
        if (n.matches(".*\\b(aws|azure|gcp|google cloud|cloud|serverless|lambda|s3|ec2)\\b.*")) {
            return "CLOUD";
        }
        if (n.matches(".*\\b(mysql|postgresql|postgres|mongodb|redis|oracle|sqlite|cassandra|dynamodb|elasticsearch|liquibase|flyway|sql)\\b.*")) {
            return "DATABASES";
        }
        if (n.matches(".*\\b(angular|react|vue|svelte|typescript|javascript|html|css|scss|sass|tailwind|bootstrap|redux|rxjs|next\\.js|nuxt)\\b.*")) {
            return "FRONTEND";
        }
        if (n.matches(".*\\b(java|spring|spring boot|python|django|fastapi|node|express|go|golang|c#|\\.net|ruby|php|rust|scala|kotlin|microservices|rest|restful|graphql|grpc)\\b.*")) {
            return "BACKEND";
        }
        if (n.matches(".*\\b(kafka|rabbitmq|hibernate|jpa|security)\\b.*")) {
            return "FRAMEWORKS";
        }
        return "OTHER";
    }

    @Transactional(readOnly = true)
    public MasterResumeVersion getActiveVersionEntityForUser(Long userId) {
        MasterResume master = masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Please create or upload your Master Resume first"));
        return resolveActiveVersion(master);
    }

    @Transactional(readOnly = true)
    public MasterResumeSnapshot getActiveSnapshotForUser(Long userId) {
        MasterResumeVersion active = getActiveVersionEntityForUser(userId);
        MasterResumeDto dto = loadVersionDto(active.getMasterResume(), active);
        return MasterResumeDtos.toSnapshot(dto);
    }

    @Transactional(readOnly = true)
    public MasterResumeSnapshot getSnapshotByVersionId(Long versionId, Long userId) {
        MasterResumeVersion version = versionRepository.findByIdAndMasterResumeUserId(versionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Master resume version not found"));
        return MasterResumeDtos.toSnapshot(loadVersionDto(version.getMasterResume(), version));
    }

    @Override
    public int getOrder() {
        return 30;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        masterResumeRepository.findByUserIdAndDeletedAtIsNull(userId).ifPresent(m -> {
            if (m.getStoredFilePath() != null) {
                fileStorageService.deleteStoredFile(m.getStoredFilePath());
            }
        });
        masterResumeRepository.deleteByUserId(userId);
    }

    // Internal helpers

    private MasterResume initializeEmptyMasterResume(Long userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        MasterResume master = masterResumeRepository.save(MasterResume.builder()
                .userId(userId)
                .currentVersionNumber(1)
                .createdBy(userId)
                .build());
        MasterResumeVersion v1 = versionRepository.save(MasterResumeVersion.builder()
                .masterResume(master)
                .versionNumber(1)
                .versionLabel("Master v1")
                .current(true)
                .fullName(user.getFullName())
                .email(user.getEmail())
                .awardsJson("[]")
                .otherInfoJson("[]")
                .sourceType("MANUAL")
                .createdBy(userId)
                .build());
        master.setActiveVersionId(v1.getId());
        return masterResumeRepository.save(master);
    }

    private MasterResumeVersion resolveActiveVersion(MasterResume master) {
        if (master.getActiveVersionId() != null) {
            var opt = versionRepository.findById(master.getActiveVersionId());
            if (opt.isPresent()) {
                return opt.get();
            }
        }
        return versionRepository.findFirstByMasterResumeIdAndCurrentTrueOrderByVersionNumberDesc(master.getId())
                .orElseThrow(() -> new ResourceNotFoundException("No active master resume version found"));
    }

    private MasterResumeDto loadVersionDto(MasterResume master, MasterResumeVersion version) {
        Long vid = version.getId();
        return mapper.toDto(
                master,
                version,
                skillRepository.findByVersionIdOrderByDisplayOrderAsc(vid),
                experienceRepository.findByVersionIdOrderByDisplayOrderAsc(vid),
                projectRepository.findByVersionIdOrderByDisplayOrderAsc(vid),
                educationRepository.findByVersionIdOrderByDisplayOrderAsc(vid),
                certificationRepository.findByVersionIdOrderByDisplayOrderAsc(vid)
        );
    }

    private void applyUpdateToVersion(MasterResumeVersion version, UpdateMasterResumeRequest request, Long userId) {
        if (request.personalDetails() != null) {
            PersonalDetailsPayload pd = request.personalDetails();
            version.setFullName(TextSanitizer.stripHtml(pd.fullName()));
            version.setEmail(TextSanitizer.cleanText(pd.email()));
            version.setPhone(TextSanitizer.stripHtml(pd.phone()));
            version.setLocation(TextSanitizer.stripHtml(pd.location()));
            version.setLinkedinUrl(TextSanitizer.cleanText(pd.linkedinUrl()));
            version.setGithubUrl(TextSanitizer.cleanText(pd.githubUrl()));
            version.setPortfolioUrl(TextSanitizer.cleanText(pd.portfolioUrl()));
            if (pd.photoUrl() != null) {
                version.setPhotoUrl(pd.photoUrl().trim());
            }
            if (pd.includePhoto() != null) {
                version.setIncludePhoto(pd.includePhoto());
            }
        }
        version.setProfessionalSummary(TextSanitizer.stripHtml(request.professionalSummary()));
        version.setAwardsJson(jsonUtils.toJson(cleanStringList(request.awardsAndAchievements())));
        version.setOtherInfoJson(jsonUtils.toJson(cleanStringList(request.otherInformation())));
        versionRepository.save(version);

        Long vid = version.getId();
        skillRepository.deleteByVersionId(vid);
        experienceRepository.deleteByVersionId(vid);
        projectRepository.deleteByVersionId(vid);
        educationRepository.deleteByVersionId(vid);
        certificationRepository.deleteByVersionId(vid);
        skillRepository.flush();

        if (request.skills() != null) {
            int i = 0;
            for (SkillPayload s : request.skills()) {
                skillRepository.save(MasterResumeSkill.builder()
                        .version(version)
                        .category(TextSanitizer.stripHtml(s.category()))
                        .skillName(TextSanitizer.stripHtml(s.skillName()))
                        .proficiencyLevel(TextSanitizer.stripHtml(s.proficiencyLevel()))
                        .yearsOfExperience(s.yearsOfExperience())
                        .displayOrder(s.displayOrder() != null ? s.displayOrder() : i)
                        .createdBy(userId)
                        .build());
                i++;
            }
        }
        if (request.experiences() != null) {
            int i = 0;
            for (ExperiencePayload e : request.experiences()) {
                experienceRepository.save(MasterResumeExperience.builder()
                        .version(version)
                        .companyName(TextSanitizer.stripHtml(e.companyName()))
                        .jobTitle(TextSanitizer.stripHtml(e.jobTitle()))
                        .location(TextSanitizer.stripHtml(e.location()))
                        .startDate(TextSanitizer.stripHtml(e.startDate()))
                        .endDate(TextSanitizer.stripHtml(e.endDate()))
                        .current(e.current())
                        .responsibilitiesJson(jsonUtils.toJson(cleanStringList(e.responsibilities())))
                        .achievementsJson(jsonUtils.toJson(cleanStringList(e.achievements())))
                        .technologiesJson(jsonUtils.toJson(cleanStringList(e.technologies())))
                        .displayOrder(e.displayOrder() != null ? e.displayOrder() : i)
                        .createdBy(userId)
                        .build());
                i++;
            }
        }
        if (request.projects() != null) {
            int i = 0;
            for (ProjectPayload p : request.projects()) {
                projectRepository.save(MasterResumeProject.builder()
                        .version(version)
                        .projectName(TextSanitizer.stripHtml(p.projectName()))
                        .role(TextSanitizer.stripHtml(p.role()))
                        .description(TextSanitizer.stripHtml(p.description()))
                        .startDate(TextSanitizer.stripHtml(p.startDate()))
                        .endDate(p.current() ? "Present" : TextSanitizer.stripHtml(p.endDate()))
                        .current(p.current())
                        .technologiesJson(jsonUtils.toJson(cleanStringList(p.technologies())))
                        .responsibilitiesJson(jsonUtils.toJson(cleanStringList(p.responsibilities())))
                        .achievementsJson(jsonUtils.toJson(cleanStringList(p.achievements())))
                        .projectUrl(TextSanitizer.cleanText(p.projectUrl()))
                        .displayOrder(p.displayOrder() != null ? p.displayOrder() : i)
                        .createdBy(userId)
                        .build());
                i++;
            }
        }
        if (request.education() != null) {
            int i = 0;
            for (EducationPayload ed : request.education()) {
                educationRepository.save(MasterResumeEducation.builder()
                        .version(version)
                        .institution(TextSanitizer.stripHtml(ed.institution()))
                        .degree(TextSanitizer.stripHtml(ed.degree()))
                        .fieldOfStudy(TextSanitizer.stripHtml(ed.fieldOfStudy()))
                        .location(TextSanitizer.stripHtml(ed.location()))
                        .startDate(TextSanitizer.stripHtml(ed.startDate()))
                        .endDate(TextSanitizer.stripHtml(ed.endDate()))
                        .gpa(TextSanitizer.stripHtml(ed.gpa()))
                        .honors(TextSanitizer.stripHtml(ed.honors()))
                        .displayOrder(ed.displayOrder() != null ? ed.displayOrder() : i)
                        .createdBy(userId)
                        .build());
                i++;
            }
        }
        if (request.certifications() != null) {
            int i = 0;
            for (CertificationPayload c : request.certifications()) {
                certificationRepository.save(MasterResumeCertification.builder()
                        .version(version)
                        .name(TextSanitizer.stripHtml(c.name()))
                        .issuingOrganization(TextSanitizer.stripHtml(c.issuingOrganization()))
                        .issueDate(TextSanitizer.stripHtml(c.issueDate()))
                        .expirationDate(TextSanitizer.stripHtml(c.expirationDate()))
                        .credentialId(TextSanitizer.stripHtml(c.credentialId()))
                        .credentialUrl(TextSanitizer.cleanText(c.credentialUrl()))
                        .displayOrder(c.displayOrder() != null ? c.displayOrder() : i)
                        .createdBy(userId)
                        .build());
                i++;
            }
        }
    }

    private void saveExtractedChildren(MasterResumeVersion version, ExtractedResumeData data, Long userId) {
        if (data.skills() != null) {
            int i = 0;
            for (SkillDto s : data.skills()) {
                if (s.skillName() == null || s.skillName().isBlank()) continue;
                skillRepository.save(MasterResumeSkill.builder()
                        .version(version)
                        .category(fallbackIfBlank(s.category(), "OTHER"))
                        .skillName(TextSanitizer.stripHtml(s.skillName()))
                        .proficiencyLevel(TextSanitizer.stripHtml(s.proficiencyLevel()))
                        .yearsOfExperience(s.yearsOfExperience())
                        .displayOrder(i++)
                        .createdBy(userId)
                        .build());
            }
        }
        if (data.experiences() != null) {
            int i = 0;
            for (ExperienceDto e : data.experiences()) {
                experienceRepository.save(MasterResumeExperience.builder()
                        .version(version)
                        .companyName(fallbackIfBlank(e.companyName(), "Organization"))
                        .jobTitle(fallbackIfBlank(e.jobTitle(), "Role"))
                        .location(TextSanitizer.stripHtml(e.location()))
                        .startDate(TextSanitizer.stripHtml(e.startDate()))
                        .endDate(TextSanitizer.stripHtml(e.endDate()))
                        .current(e.current())
                        .responsibilitiesJson(jsonUtils.toJson(cleanStringList(e.responsibilities())))
                        .achievementsJson(jsonUtils.toJson(cleanStringList(e.achievements())))
                        .technologiesJson(jsonUtils.toJson(cleanStringList(e.technologies())))
                        .displayOrder(i++)
                        .createdBy(userId)
                        .build());
            }
        }
        if (data.projects() != null) {
            int i = 0;
            for (ProjectDto p : data.projects()) {
                if (p.projectName() == null || p.projectName().isBlank()) continue;
                projectRepository.save(MasterResumeProject.builder()
                        .version(version)
                        .projectName(TextSanitizer.stripHtml(p.projectName()))
                        .role(TextSanitizer.stripHtml(p.role()))
                        .description(TextSanitizer.stripHtml(p.description()))
                        .startDate(TextSanitizer.stripHtml(p.startDate()))
                        .endDate(Boolean.TRUE.equals(p.current()) ? "Present" : TextSanitizer.stripHtml(p.endDate()))
                        .current(Boolean.TRUE.equals(p.current()))
                        .technologiesJson(jsonUtils.toJson(cleanStringList(p.technologies())))
                        .responsibilitiesJson(jsonUtils.toJson(cleanStringList(p.responsibilities())))
                        .achievementsJson(jsonUtils.toJson(cleanStringList(p.achievements())))
                        .projectUrl(TextSanitizer.cleanText(p.projectUrl()))
                        .displayOrder(i++)
                        .createdBy(userId)
                        .build());
            }
        }
        if (data.education() != null) {
            int i = 0;
            for (EducationDto ed : data.education()) {
                educationRepository.save(MasterResumeEducation.builder()
                        .version(version)
                        .institution(fallbackIfBlank(ed.institution(), "Institution"))
                        .degree(fallbackIfBlank(ed.degree(), "Degree"))
                        .fieldOfStudy(TextSanitizer.stripHtml(ed.fieldOfStudy()))
                        .location(TextSanitizer.stripHtml(ed.location()))
                        .startDate(TextSanitizer.stripHtml(ed.startDate()))
                        .endDate(TextSanitizer.stripHtml(ed.endDate()))
                        .gpa(TextSanitizer.stripHtml(ed.gpa()))
                        .honors(TextSanitizer.stripHtml(ed.honors()))
                        .displayOrder(i++)
                        .createdBy(userId)
                        .build());
            }
        }
        if (data.certifications() != null) {
            int i = 0;
            for (CertificationDto c : data.certifications()) {
                if (c.name() == null || c.name().isBlank()) continue;
                certificationRepository.save(MasterResumeCertification.builder()
                        .version(version)
                        .name(TextSanitizer.stripHtml(c.name()))
                        .issuingOrganization(TextSanitizer.stripHtml(c.issuingOrganization()))
                        .issueDate(TextSanitizer.stripHtml(c.issueDate()))
                        .expirationDate(TextSanitizer.stripHtml(c.expirationDate()))
                        .credentialId(TextSanitizer.stripHtml(c.credentialId()))
                        .credentialUrl(TextSanitizer.cleanText(c.credentialUrl()))
                        .displayOrder(i++)
                        .createdBy(userId)
                        .build());
            }
        }
    }

    private void cloneChildren(Long sourceVersionId, MasterResumeVersion targetVersion, Long userId) {
        skillRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersionId).forEach(s ->
                skillRepository.save(MasterResumeSkill.builder()
                        .version(targetVersion)
                        .category(s.getCategory())
                        .skillName(s.getSkillName())
                        .proficiencyLevel(s.getProficiencyLevel())
                        .yearsOfExperience(s.getYearsOfExperience())
                        .displayOrder(s.getDisplayOrder())
                        .createdBy(userId)
                        .build()));
        experienceRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersionId).forEach(e ->
                experienceRepository.save(MasterResumeExperience.builder()
                        .version(targetVersion)
                        .companyName(e.getCompanyName())
                        .jobTitle(e.getJobTitle())
                        .location(e.getLocation())
                        .startDate(e.getStartDate())
                        .endDate(e.getEndDate())
                        .current(e.isCurrent())
                        .responsibilitiesJson(e.getResponsibilitiesJson())
                        .achievementsJson(e.getAchievementsJson())
                        .technologiesJson(e.getTechnologiesJson())
                        .displayOrder(e.getDisplayOrder())
                        .createdBy(userId)
                        .build()));
        projectRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersionId).forEach(p ->
                projectRepository.save(MasterResumeProject.builder()
                        .version(targetVersion)
                        .projectName(p.getProjectName())
                        .role(p.getRole())
                        .description(p.getDescription())
                        .startDate(p.getStartDate())
                        .endDate(p.getEndDate())
                        .current(p.isCurrent())
                        .technologiesJson(p.getTechnologiesJson())
                        .responsibilitiesJson(p.getResponsibilitiesJson())
                        .achievementsJson(p.getAchievementsJson())
                        .projectUrl(p.getProjectUrl())
                        .displayOrder(p.getDisplayOrder())
                        .createdBy(userId)
                        .build()));
        educationRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersionId).forEach(ed ->
                educationRepository.save(MasterResumeEducation.builder()
                        .version(targetVersion)
                        .institution(ed.getInstitution())
                        .degree(ed.getDegree())
                        .fieldOfStudy(ed.getFieldOfStudy())
                        .location(ed.getLocation())
                        .startDate(ed.getStartDate())
                        .endDate(ed.getEndDate())
                        .gpa(ed.getGpa())
                        .honors(ed.getHonors())
                        .displayOrder(ed.getDisplayOrder())
                        .createdBy(userId)
                        .build()));
        certificationRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersionId).forEach(c ->
                certificationRepository.save(MasterResumeCertification.builder()
                        .version(targetVersion)
                        .name(c.getName())
                        .issuingOrganization(c.getIssuingOrganization())
                        .issueDate(c.getIssueDate())
                        .expirationDate(c.getExpirationDate())
                        .credentialId(c.getCredentialId())
                        .credentialUrl(c.getCredentialUrl())
                        .displayOrder(c.getDisplayOrder())
                        .createdBy(userId)
                        .build()));
    }

    private List<String> cleanStringList(List<String> input) {
        if (input == null) return List.of();
        return input.stream()
                .map(TextSanitizer::stripHtml)
                .filter(s -> s != null && !s.isBlank())
                .toList();
    }

    private String fallbackIfBlank(String candidate, String fallback) {
        if (candidate != null && !candidate.isBlank()) {
            return TextSanitizer.stripHtml(candidate);
        }
        return fallback;
    }
}
