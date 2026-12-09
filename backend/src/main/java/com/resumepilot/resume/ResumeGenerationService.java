package com.resumepilot.resume;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.AiResponseValidator;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ats.AtsAnalysisService;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import com.resumepilot.common.PageResponse;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionRepository;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.masterresume.MasterResumeService;
import com.resumepilot.masterresume.MasterResumeVersion;
import com.resumepilot.resume.dto.ResumeDtos.*;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.template.ResumeTemplate;
import com.resumepilot.template.TemplateService;
import com.resumepilot.user.UserDataCleanupHook;
import com.resumepilot.user.UserSettings;
import com.resumepilot.user.UserSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ResumeGenerationService implements UserDataCleanupHook {

    private final GeneratedResumeRepository resumeRepository;
    private final GeneratedResumeVersionRepository versionRepository;
    private final GeneratedResumeSectionRepository sectionRepository;
    private final JobDescriptionService jobDescriptionService;
    private final JobDescriptionRepository jobDescriptionRepository;
    private final MasterResumeService masterResumeService;
    private final AtsAnalysisService atsAnalysisService;
    private final TemplateService templateService;
    private final UserSettingsRepository userSettingsRepository;
    private final AIProvider aiProvider;
    private final AiResponseValidator aiResponseValidator;
    private final JsonUtils jsonUtils;
    private final ObjectMapper objectMapper;

    @Transactional
    public GeneratedResumeDto generate(GenerateResumeRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription jd = jobDescriptionService.getOwnedEntity(request.jobDescriptionId(), userId);

        MasterResumeVersion activeMaster = masterResumeService.getActiveVersionEntityForUser(userId);
        Long targetMasterVersionId = request.masterResumeVersionId() != null
                ? request.masterResumeVersionId()
                : activeMaster.getId();
        MasterResumeSnapshot masterSnapshot = masterResumeService.getSnapshotByVersionId(targetMasterVersionId, userId);

        UserSettings settings = userSettingsRepository.findByUserId(userId).orElse(null);
        Long preferredTemplateId = request.templateId() != null
                ? request.templateId()
                : (settings != null ? settings.getDefaultTemplateId() : null);
        ResumeTemplate template = templateService.resolveTemplateOrDefault(preferredTemplateId);

        JobAnalysisAiResult analysisResult = atsAnalysisService.findLatestAsAiResult(jd.getId())
                .orElseGet(() -> {
                    atsAnalysisService.analyzeJobAndMatch(jd.getId(), targetMasterVersionId);
                    return atsAnalysisService.findLatestAsAiResult(jd.getId()).orElse(null);
                });

        String preferredTone = settings != null ? settings.getPreferredAiTone() : "PROFESSIONAL";
        String instructions = request.additionalInstructions() != null
                ? request.additionalInstructions()
                : jd.getAdditionalInstructions();

        TailoredResumeAiResult rawTailored = aiProvider.generateResume(
                masterSnapshot,
                jobDescriptionService.toAiContext(jd),
                analysisResult,
                instructions,
                template.getTemplateKey(),
                preferredTone,
                userId
        );
        TailoredResumeAiResult tailored = aiResponseValidator.enforceFactualIntegrity(rawTailored, masterSnapshot);

        String title = request.title() != null && !request.title().isBlank()
                ? TextSanitizer.stripHtml(request.title())
                : jd.getCompanyName() + " - " + jd.getJobTitle();

        String targetLang = "en";
        if (request.targetLanguage() != null && !request.targetLanguage().isBlank()) {
            if (!LanguageCatalog.isSupported(request.targetLanguage())) {
                throw new BadRequestException("Unsupported target language code: " + request.targetLanguage());
            }
            targetLang = LanguageCatalog.normalizeCode(request.targetLanguage());
        }

        if (!"en".equals(targetLang) && request.title() == null) {
            title = title + " [" + targetLang.toUpperCase(Locale.ROOT) + "]";
        }

        GeneratedResume resume = resumeRepository.save(GeneratedResume.builder()
                .userId(userId)
                .jobDescriptionId(jd.getId())
                .masterResumeVersionId(targetMasterVersionId)
                .templateId(template.getId())
                .title(title)
                .companyName(jd.getCompanyName())
                .jobTitle(jd.getJobTitle())
                .languageCode(targetLang)
                .status("DRAFT")
                .estimatedAtsScore(tailored.estimatedAtsScore())
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        GeneratedResumeVersion version = versionRepository.save(GeneratedResumeVersion.builder()
                .generatedResume(resume)
                .versionNumber(1)
                .versionNote("Initial AI tailored generation" + ("en".equals(targetLang) ? "" : " (" + LanguageCatalog.resolve(targetLang).englishName() + ")"))
                .templateId(template.getId())
                .languageCode(targetLang)
                .estimatedAtsScore(tailored.estimatedAtsScore())
                .contactInfoJson(jsonUtils.toJson(masterSnapshot.personalDetails()))
                .professionalSummary(tailored.professionalSummary())
                .tailoringNotes(tailored.tailoringNotes())
                .createdBy(userId)
                .build());

        resume.setActiveVersionId(version.getId());
        resumeRepository.save(resume);

        saveInitialSections(version, tailored, targetLang, userId);

        if (!"en".equals(targetLang)) {
            TranslatedResumePayload sourcePayload = buildTranslationPayload(version);
            TranslatedResumePayload translatedPayload = aiProvider.translateResume(
                    sourcePayload, "en", targetLang, true, userId
            );
            applyTranslatedPayload(version, translatedPayload, targetLang, userId);
        }

        jd.setStatus("RESUME_GENERATED");
        jobDescriptionRepository.save(jd);

        return loadResumeDto(resume, version);
    }

    @Transactional(readOnly = true)
    public PageResponse<GeneratedResumeSummaryDto> list(String query, String status, int page, int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        Page<GeneratedResume> pageData = resumeRepository.searchUserResumes(
                userId,
                query != null ? query.trim() : null,
                status != null ? status.trim() : null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt"))
        );

        Map<Long, String> templateNames = new HashMap<>();
        templateService.listActiveTemplates().forEach(t -> templateNames.put(t.id(), t.name()));

        return PageResponse.from(pageData, g -> new GeneratedResumeSummaryDto(
                g.getId(),
                g.getJobDescriptionId(),
                g.getTemplateId(),
                templateNames.getOrDefault(g.getTemplateId(), "Modern Professional"),
                g.getTitle(),
                g.getCompanyName(),
                g.getJobTitle(),
                g.getLanguageCode(),
                g.getStatus(),
                g.getEstimatedAtsScore(),
                g.getCurrentVersionNumber(),
                g.getLastEditedAt(),
                g.getCreatedAt()
        ));
    }

    @Transactional(readOnly = true)
    public GeneratedResumeDto getById(Long id, Long versionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume resume = getOwnedResume(id, userId);
        GeneratedResumeVersion version = resolveVersion(resume, versionId);
        return loadResumeDto(resume, version);
    }

    @Transactional
    public GeneratedResumeDto update(Long id, UpdateResumeRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume resume = getOwnedResume(id, userId);
        GeneratedResumeVersion activeVersion = resolveVersion(resume, null);

        Long nextTemplateId = request.templateId() != null
                ? templateService.getEntityById(request.templateId()).getId()
                : resume.getTemplateId();

        String nextLang = activeVersion.getLanguageCode() != null ? activeVersion.getLanguageCode() : resume.getLanguageCode();
        if (request.languageCode() != null && !request.languageCode().isBlank()) {
            if (!LanguageCatalog.isSupported(request.languageCode())) {
                throw new BadRequestException("Unsupported language code: " + request.languageCode());
            }
            nextLang = LanguageCatalog.normalizeCode(request.languageCode());
        }

        GeneratedResumeVersion targetVersion;
        if (Boolean.TRUE.equals(request.createNewVersion())) {
            int nextNum = resume.getCurrentVersionNumber() + 1;
            targetVersion = versionRepository.save(GeneratedResumeVersion.builder()
                    .generatedResume(resume)
                    .versionNumber(nextNum)
                    .versionNote(request.versionNote() != null && !request.versionNote().isBlank()
                            ? TextSanitizer.stripHtml(request.versionNote())
                            : "Edited v" + nextNum)
                    .templateId(nextTemplateId)
                    .languageCode(nextLang)
                    .estimatedAtsScore(activeVersion.getEstimatedAtsScore())
                    .contactInfoJson(activeVersion.getContactInfoJson())
                    .professionalSummary(activeVersion.getProfessionalSummary())
                    .tailoringNotes(activeVersion.getTailoringNotes())
                    .createdBy(userId)
                    .build());
            resume.setCurrentVersionNumber(nextNum);
            resume.setActiveVersionId(targetVersion.getId());
        } else {
            targetVersion = activeVersion;
            targetVersion.setTemplateId(nextTemplateId);
            targetVersion.setLanguageCode(nextLang);
            if (request.versionNote() != null && !request.versionNote().isBlank()) {
                targetVersion.setVersionNote(TextSanitizer.stripHtml(request.versionNote()));
            }
        }

        if (request.title() != null && !request.title().isBlank()) {
            resume.setTitle(TextSanitizer.stripHtml(request.title()));
        }
        if (request.status() != null && !request.status().isBlank()) {
            resume.setStatus(TextSanitizer.stripHtml(request.status()));
        }
        resume.setLanguageCode(nextLang);
        resume.setTemplateId(nextTemplateId);
        resume.setLastEditedAt(Instant.now());

        if (request.contactInfo() != null) {
            targetVersion.setContactInfoJson(jsonUtils.toJson(request.contactInfo()));
        }
        if (request.professionalSummary() != null) {
            targetVersion.setProfessionalSummary(TextSanitizer.stripHtml(request.professionalSummary()));
        }
        versionRepository.save(targetVersion);
        resumeRepository.save(resume);

        if (request.sections() != null) {
            sectionRepository.deleteByVersionId(targetVersion.getId());
            sectionRepository.flush();
            int idx = 0;
            for (ResumeSectionDto sec : request.sections()) {
                sectionRepository.save(GeneratedResumeSection.builder()
                        .version(targetVersion)
                        .sectionType(TextSanitizer.stripHtml(sec.sectionType()))
                        .sectionTitle(TextSanitizer.stripHtml(sec.sectionTitle()))
                        .displayOrder(sec.displayOrder() >= 0 ? sec.displayOrder() : idx)
                        .visible(sec.visible())
                        .contentJson(sec.content() != null ? sec.content().toString() : "{}")
                        .createdBy(userId)
                        .build());
                idx++;
            }
        }

        return loadResumeDto(resume, targetVersion);
    }

    @Transactional
    public RegenerateSectionResponse regenerateSection(Long resumeId, RegenerateSectionRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume resume = getOwnedResume(resumeId, userId);
        GeneratedResumeVersion activeVersion = resolveVersion(resume, null);
        JobDescription jd = jobDescriptionService.getOwnedEntity(resume.getJobDescriptionId(), userId);
        JobDescriptionContext jobContext = jobDescriptionService.toAiContext(jd);
        MasterResumeSnapshot masterSnapshot = masterResumeService.getSnapshotByVersionId(
                resume.getMasterResumeVersionId(), userId);

        String type = request.sectionType().trim().toUpperCase(Locale.ROOT);
        SectionRewriteResult result;

        switch (type) {
            case "SUMMARY" -> {
                String currentSummary = request.currentText() != null
                        ? request.currentText()
                        : activeVersion.getProfessionalSummary();
                result = aiProvider.improveProfessionalSummary(
                        currentSummary, masterSnapshot, jobContext,
                        request.actionType(), request.additionalInstructions(), userId
                );
            }
            case "EXPERIENCE" -> {
                TailoredExperienceDto exp = parseExperienceItem(request.currentItem(), activeVersion, request.itemIndex());
                ExperienceDto matchingMasterExp = masterSnapshot.experiences().stream()
                        .filter(m -> m.companyName().equalsIgnoreCase(exp.companyName())
                                && m.jobTitle().equalsIgnoreCase(exp.jobTitle()))
                        .findFirst()
                        .orElse(null);
                result = aiProvider.rewriteExperience(
                        exp, matchingMasterExp, jobContext,
                        request.actionType(), request.additionalInstructions(), userId
                );
            }
            case "PROJECT", "PROJECTS" -> {
                TailoredProjectDto proj = parseProjectItem(request.currentItem(), activeVersion, request.itemIndex());
                ProjectDto matchingMasterProj = masterSnapshot.projects().stream()
                        .filter(m -> m.projectName().equalsIgnoreCase(proj.projectName()))
                        .findFirst()
                        .orElse(null);
                result = aiProvider.optimizeProjectDescription(
                        proj, matchingMasterProj, jobContext,
                        request.actionType(), request.additionalInstructions(), userId
                );
            }
            default -> throw new BadRequestException("AI section regeneration supports SUMMARY, EXPERIENCE, or PROJECTS");
        }

        return new RegenerateSectionResponse(
                result.sectionType(),
                request.actionType(),
                result.suggestedText(),
                result.suggestedBullets(),
                result.rationale(),
                result.keywordsAligned(),
                result.modelUsed(),
                result.promptVersion()
        );
    }

    @Transactional
    public ResumeEvaluationResult evaluateResume(Long resumeId) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume resume = getOwnedResume(resumeId, userId);
        GeneratedResumeVersion version = resolveVersion(resume, null);
        JobDescription jd = jobDescriptionService.getOwnedEntity(resume.getJobDescriptionId(), userId);
        MasterResumeSnapshot masterSnapshot = masterResumeService.getSnapshotByVersionId(
                resume.getMasterResumeVersionId(), userId);

        TailoredResumeAiResult content = toAiContentSnapshot(version);
        return aiProvider.evaluateResume(content, jobDescriptionService.toAiContext(jd), masterSnapshot, userId);
    }

    @Transactional
    public GeneratedResumeDto translate(Long id, TranslateResumeRequest request) {
        if (!LanguageCatalog.isSupported(request.targetLanguage())) {
            throw new BadRequestException("Unsupported target language code: " + request.targetLanguage());
        }
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume source = getOwnedResume(id, userId);
        GeneratedResumeVersion sourceVersion = resolveVersion(source, null);
        String sourceLang = LanguageCatalog.normalizeCode(sourceVersion.getLanguageCode());
        SupportedLanguage targetLang = LanguageCatalog.resolve(request.targetLanguage());
        boolean preserveFacts = request.preserveTechTermsAndCompanyNames() == null || request.preserveTechTermsAndCompanyNames();
        boolean newVersionMode = "NEW_VERSION".equalsIgnoreCase(request.mode());

        TranslatedResumePayload sourcePayload = buildTranslationPayload(sourceVersion);
        TranslatedResumePayload translatedPayload = aiProvider.translateResume(
                sourcePayload, sourceLang, targetLang.code(), preserveFacts, userId
        );

        if (newVersionMode) {
            int nextNum = source.getCurrentVersionNumber() + 1;
            GeneratedResumeVersion newVersion = versionRepository.save(GeneratedResumeVersion.builder()
                    .generatedResume(source)
                    .versionNumber(nextNum)
                    .versionNote("Converted to " + targetLang.englishName() + " (" + targetLang.nativeName() + ")")
                    .templateId(sourceVersion.getTemplateId())
                    .languageCode(targetLang.code())
                    .estimatedAtsScore(sourceVersion.getEstimatedAtsScore())
                    .contactInfoJson(sourceVersion.getContactInfoJson())
                    .professionalSummary(translatedPayload.professionalSummary())
                    .tailoringNotes(appendTranslationNote(sourceVersion.getTailoringNotes(), translatedPayload.translationNotes()))
                    .createdBy(userId)
                    .build());

            saveTranslatedSections(newVersion, translatedPayload.sections(), userId);
            source.setCurrentVersionNumber(nextNum);
            source.setActiveVersionId(newVersion.getId());
            source.setLanguageCode(targetLang.code());
            source.setLastEditedAt(Instant.now());
            resumeRepository.save(source);
            return loadResumeDto(source, newVersion);
        }

        // Default: NEW_COPY preserves original resume untouched
        String baseTitle = source.getTitle().replaceAll("\\s*\\[[A-Z]{2,5}\\]$", "").trim();
        GeneratedResume copy = resumeRepository.save(GeneratedResume.builder()
                .userId(userId)
                .jobDescriptionId(source.getJobDescriptionId())
                .masterResumeVersionId(source.getMasterResumeVersionId())
                .templateId(source.getTemplateId())
                .title(baseTitle + " [" + targetLang.code().toUpperCase(Locale.ROOT) + "]")
                .companyName(source.getCompanyName())
                .jobTitle(source.getJobTitle())
                .languageCode(targetLang.code())
                .status("DRAFT")
                .estimatedAtsScore(source.getEstimatedAtsScore())
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        GeneratedResumeVersion copyVersion = versionRepository.save(GeneratedResumeVersion.builder()
                .generatedResume(copy)
                .versionNumber(1)
                .versionNote("Localized to " + targetLang.englishName() + " (" + targetLang.nativeName() + ") from v" + sourceVersion.getVersionNumber())
                .templateId(sourceVersion.getTemplateId())
                .languageCode(targetLang.code())
                .estimatedAtsScore(sourceVersion.getEstimatedAtsScore())
                .contactInfoJson(sourceVersion.getContactInfoJson())
                .professionalSummary(translatedPayload.professionalSummary())
                .tailoringNotes(appendTranslationNote(sourceVersion.getTailoringNotes(), translatedPayload.translationNotes()))
                .createdBy(userId)
                .build());

        saveTranslatedSections(copyVersion, translatedPayload.sections(), userId);
        copy.setActiveVersionId(copyVersion.getId());
        resumeRepository.save(copy);
        return loadResumeDto(copy, copyVersion);
    }

    @Transactional
    public GeneratedResumeDto duplicate(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume source = getOwnedResume(id, userId);
        GeneratedResumeVersion sourceVersion = resolveVersion(source, null);

        GeneratedResume copy = resumeRepository.save(GeneratedResume.builder()
                .userId(userId)
                .jobDescriptionId(source.getJobDescriptionId())
                .masterResumeVersionId(source.getMasterResumeVersionId())
                .templateId(source.getTemplateId())
                .title(source.getTitle() + " (Copy)")
                .companyName(source.getCompanyName())
                .jobTitle(source.getJobTitle())
                .languageCode(source.getLanguageCode())
                .status("DRAFT")
                .estimatedAtsScore(source.getEstimatedAtsScore())
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        GeneratedResumeVersion copyVersion = versionRepository.save(GeneratedResumeVersion.builder()
                .generatedResume(copy)
                .versionNumber(1)
                .versionNote("Duplicated from '" + source.getTitle() + "'")
                .templateId(sourceVersion.getTemplateId())
                .languageCode(sourceVersion.getLanguageCode())
                .estimatedAtsScore(sourceVersion.getEstimatedAtsScore())
                .contactInfoJson(sourceVersion.getContactInfoJson())
                .professionalSummary(sourceVersion.getProfessionalSummary())
                .tailoringNotes(sourceVersion.getTailoringNotes())
                .createdBy(userId)
                .build());

        copy.setActiveVersionId(copyVersion.getId());
        resumeRepository.save(copy);

        sectionRepository.findByVersionIdOrderByDisplayOrderAsc(sourceVersion.getId()).forEach(sec ->
                sectionRepository.save(GeneratedResumeSection.builder()
                        .version(copyVersion)
                        .sectionType(sec.getSectionType())
                        .sectionTitle(sec.getSectionTitle())
                        .displayOrder(sec.getDisplayOrder())
                        .visible(sec.isVisible())
                        .contentJson(sec.getContentJson())
                        .createdBy(userId)
                        .build()));

        return loadResumeDto(copy, copyVersion);
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        GeneratedResume resume = getOwnedResume(id, userId);
        resume.setDeletedAt(Instant.now());
        resumeRepository.save(resume);
    }

    @Transactional(readOnly = true)
    public GeneratedResume getOwnedResume(Long id, Long userId) {
        return resumeRepository.findByIdAndUserIdAndDeletedAtIsNull(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Generated resume not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public GeneratedResumeVersion resolveVersion(GeneratedResume resume, Long versionId) {
        if (versionId != null) {
            return versionRepository.findByIdAndGeneratedResumeId(versionId, resume.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Resume version not found"));
        }
        if (resume.getActiveVersionId() != null) {
            var opt = versionRepository.findById(resume.getActiveVersionId());
            if (opt.isPresent()) {
                return opt.get();
            }
        }
        return versionRepository.findByGeneratedResumeIdOrderByVersionNumberDesc(resume.getId()).stream()
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No versions found for generated resume"));
    }

    @Override
    public int getOrder() {
        return 10;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        resumeRepository.deleteByUserId(userId);
    }

    // Internal helpers

    private void saveInitialSections(
            GeneratedResumeVersion version,
            TailoredResumeAiResult tailored,
            String languageCode,
            Long userId
    ) {
        int order = 0;
        saveSection(version, "SKILLS", LanguageCatalog.formatSectionTitle("SKILLS", null, languageCode), order++, true,
                Map.of("groups", tailored.skillGroups() != null ? tailored.skillGroups() : List.of()), userId);
        saveSection(version, "EXPERIENCE", LanguageCatalog.formatSectionTitle("EXPERIENCE", null, languageCode), order++, true,
                Map.of("items", tailored.experiences() != null ? tailored.experiences() : List.of()), userId);
        if (tailored.projects() != null && !tailored.projects().isEmpty()) {
            saveSection(version, "PROJECTS", LanguageCatalog.formatSectionTitle("PROJECTS", null, languageCode), order++, true,
                    Map.of("items", tailored.projects()), userId);
        }
        if (tailored.education() != null && !tailored.education().isEmpty()) {
            saveSection(version, "EDUCATION", LanguageCatalog.formatSectionTitle("EDUCATION", null, languageCode), order++, true,
                    Map.of("items", tailored.education()), userId);
        }
        if (tailored.certifications() != null && !tailored.certifications().isEmpty()) {
            saveSection(version, "CERTIFICATIONS", LanguageCatalog.formatSectionTitle("CERTIFICATIONS", null, languageCode), order++, true,
                    Map.of("items", tailored.certifications()), userId);
        }
        if (tailored.awardsAndAchievements() != null && !tailored.awardsAndAchievements().isEmpty()) {
            saveSection(version, "AWARDS", LanguageCatalog.formatSectionTitle("AWARDS", null, languageCode), order++, true,
                    Map.of("items", tailored.awardsAndAchievements()), userId);
        }
        if (tailored.otherInformation() != null && !tailored.otherInformation().isEmpty()) {
            saveSection(version, "OTHER", LanguageCatalog.formatSectionTitle("OTHER", null, languageCode), order, true,
                    Map.of("items", tailored.otherInformation()), userId);
        }
    }

    private TranslatedResumePayload buildTranslationPayload(GeneratedResumeVersion version) {
        List<GeneratedResumeSection> dbSections = sectionRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId());
        List<TranslatedSectionPayload> payloads = new ArrayList<>();
        for (GeneratedResumeSection sec : dbSections) {
            JsonNode content = parseNode(sec.getContentJson());
            String type = sec.getSectionType() != null ? sec.getSectionType().toUpperCase(Locale.ROOT) : "CUSTOM";
            List<SkillCategoryGroupDto> skillGroups = List.of();
            List<TailoredExperienceDto> experiences = List.of();
            List<TailoredProjectDto> projects = List.of();
            List<EducationDto> education = List.of();
            List<CertificationDto> certifications = List.of();
            List<String> flatItems = List.of();
            String customText = null;

            switch (type) {
                case "SKILLS" -> skillGroups = convertList(content.path("groups"), new TypeReference<>() {});
                case "EXPERIENCE" -> experiences = convertList(content.path("items"), new TypeReference<>() {});
                case "PROJECTS" -> projects = convertList(content.path("items"), new TypeReference<>() {});
                case "EDUCATION" -> education = convertList(content.path("items"), new TypeReference<>() {});
                case "CERTIFICATIONS" -> certifications = convertList(content.path("items"), new TypeReference<>() {});
                default -> {
                    flatItems = convertList(content.path("items"), new TypeReference<>() {});
                    String txt = content.path("text").asText("");
                    if (!txt.isBlank()) customText = txt;
                }
            }

            payloads.add(new TranslatedSectionPayload(
                    type, sec.getSectionTitle(), sec.getDisplayOrder(), sec.isVisible(),
                    skillGroups, experiences, projects, education, certifications, flatItems, customText
            ));
        }

        return new TranslatedResumePayload(
                version.getProfessionalSummary(),
                payloads,
                "",
                "",
                ""
        );
    }

    private void applyTranslatedPayload(
            GeneratedResumeVersion version,
            TranslatedResumePayload payload,
            String languageCode,
            Long userId
    ) {
        if (payload.professionalSummary() != null && !payload.professionalSummary().isBlank()) {
            version.setProfessionalSummary(payload.professionalSummary());
        }
        version.setLanguageCode(languageCode);
        version.setTailoringNotes(appendTranslationNote(version.getTailoringNotes(), payload.translationNotes()));
        versionRepository.save(version);
        sectionRepository.deleteByVersionId(version.getId());
        sectionRepository.flush();
        saveTranslatedSections(version, payload.sections(), userId);
    }

    private void saveTranslatedSections(
            GeneratedResumeVersion version,
            List<TranslatedSectionPayload> sections,
            Long userId
    ) {
        if (sections == null) return;
        for (int i = 0; i < sections.size(); i++) {
            TranslatedSectionPayload sec = sections.get(i);
            String type = sec.sectionType() != null ? sec.sectionType().toUpperCase(Locale.ROOT) : "CUSTOM";
            Object payloadObj = switch (type) {
                case "SKILLS" -> Map.of("groups", sec.skillGroups() != null ? sec.skillGroups() : List.of());
                case "EXPERIENCE" -> Map.of("items", sec.experiences() != null ? sec.experiences() : List.of());
                case "PROJECTS" -> Map.of("items", sec.projects() != null ? sec.projects() : List.of());
                case "EDUCATION" -> Map.of("items", sec.education() != null ? sec.education() : List.of());
                case "CERTIFICATIONS" -> Map.of("items", sec.certifications() != null ? sec.certifications() : List.of());
                default -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("items", sec.flatItems() != null ? sec.flatItems() : List.of());
                    if (sec.customText() != null && !sec.customText().isBlank()) {
                        m.put("text", sec.customText());
                    }
                    yield m;
                }
            };
            saveSection(version, type, sec.sectionTitle(),
                    sec.displayOrder() >= 0 ? sec.displayOrder() : i, sec.visible(), payloadObj, userId);
        }
    }

    private <T> List<T> convertList(JsonNode node, TypeReference<List<T>> typeRef) {
        if (node == null || !node.isArray()) return List.of();
        try {
            return objectMapper.convertValue(node, typeRef);
        } catch (Exception e) {
            return List.of();
        }
    }

    private String appendTranslationNote(String existing, String addition) {
        if (addition == null || addition.isBlank()) return existing;
        if (existing == null || existing.isBlank()) return addition;
        return existing + " | " + addition;
    }

    private void saveSection(
            GeneratedResumeVersion version,
            String type,
            String title,
            int order,
            boolean visible,
            Object payload,
            Long userId
    ) {
        sectionRepository.save(GeneratedResumeSection.builder()
                .version(version)
                .sectionType(type)
                .sectionTitle(title)
                .displayOrder(order)
                .visible(visible)
                .contentJson(jsonUtils.toJson(payload))
                .createdBy(userId)
                .build());
    }

    private GeneratedResumeDto loadResumeDto(GeneratedResume resume, GeneratedResumeVersion version) {
        List<ResumeSectionDto> sections = sectionRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId()).stream()
                .map(s -> new ResumeSectionDto(
                        s.getId(), s.getSectionType(), s.getSectionTitle(),
                        s.getDisplayOrder(), s.isVisible(), parseNode(s.getContentJson())
                ))
                .toList();

        List<GeneratedResumeVersionSummaryDto> versions = versionRepository
                .findByGeneratedResumeIdOrderByVersionNumberDesc(resume.getId()).stream()
                .map(v -> new GeneratedResumeVersionSummaryDto(
                        v.getId(), v.getVersionNumber(), v.getVersionNote(),
                        v.getTemplateId(), v.getLanguageCode(), v.getEstimatedAtsScore(), v.getCreatedAt()
                ))
                .toList();

        PersonalDetailsDto contact = jsonUtils.fromJson(version.getContactInfoJson(), PersonalDetailsDto.class);
        var templateDto = templateService.getTemplateById(version.getTemplateId());
        String resolvedLanguage = version.getLanguageCode() != null ? version.getLanguageCode() : resume.getLanguageCode();

        return new GeneratedResumeDto(
                resume.getId(),
                resume.getJobDescriptionId(),
                resume.getMasterResumeVersionId(),
                version.getId(),
                version.getVersionNumber(),
                version.getTemplateId(),
                templateDto,
                resume.getTitle(),
                resume.getCompanyName(),
                resume.getJobTitle(),
                resolvedLanguage,
                resume.getStatus(),
                version.getEstimatedAtsScore() != null ? version.getEstimatedAtsScore() : resume.getEstimatedAtsScore(),
                contact,
                version.getProfessionalSummary(),
                version.getTailoringNotes(),
                sections,
                versions,
                resume.getLastEditedAt(),
                resume.getCreatedAt(),
                resume.getUpdatedAt()
        );
    }

    private JsonNode parseNode(String json) {
        try {
            return objectMapper.readTree(json == null || json.isBlank() ? "{}" : json);
        } catch (Exception e) {
            return objectMapper.createObjectNode();
        }
    }

    private TailoredExperienceDto parseExperienceItem(JsonNode itemNode, GeneratedResumeVersion version, Integer itemIndex) {
        if (itemNode != null && !itemNode.isNull()) {
            try {
                return objectMapper.treeToValue(itemNode, TailoredExperienceDto.class);
            } catch (Exception e) {
                throw new BadRequestException("Invalid experience item payload");
            }
        }
        List<GeneratedResumeSection> sections = sectionRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId());
        for (GeneratedResumeSection sec : sections) {
            if ("EXPERIENCE".equalsIgnoreCase(sec.getSectionType())) {
                JsonNode items = parseNode(sec.getContentJson()).path("items");
                int idx = itemIndex != null ? itemIndex : 0;
                if (items.isArray() && idx >= 0 && idx < items.size()) {
                    try {
                        return objectMapper.treeToValue(items.get(idx), TailoredExperienceDto.class);
                    } catch (Exception e) {
                        throw new BadRequestException("Failed to read experience item");
                    }
                }
            }
        }
        throw new BadRequestException("Experience entry not found for regeneration");
    }

    private TailoredProjectDto parseProjectItem(JsonNode itemNode, GeneratedResumeVersion version, Integer itemIndex) {
        if (itemNode != null && !itemNode.isNull()) {
            try {
                return objectMapper.treeToValue(itemNode, TailoredProjectDto.class);
            } catch (Exception e) {
                throw new BadRequestException("Invalid project item payload");
            }
        }
        List<GeneratedResumeSection> sections = sectionRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId());
        for (GeneratedResumeSection sec : sections) {
            if ("PROJECTS".equalsIgnoreCase(sec.getSectionType())) {
                JsonNode items = parseNode(sec.getContentJson()).path("items");
                int idx = itemIndex != null ? itemIndex : 0;
                if (items.isArray() && idx >= 0 && idx < items.size()) {
                    try {
                        return objectMapper.treeToValue(items.get(idx), TailoredProjectDto.class);
                    } catch (Exception e) {
                        throw new BadRequestException("Failed to read project item");
                    }
                }
            }
        }
        throw new BadRequestException("Project entry not found for regeneration");
    }

    private TailoredResumeAiResult toAiContentSnapshot(GeneratedResumeVersion version) {
        List<GeneratedResumeSection> dbSections = sectionRepository.findByVersionIdOrderByDisplayOrderAsc(version.getId());
        List<SkillCategoryGroupDto> skillGroups = new ArrayList<>();
        List<TailoredExperienceDto> experiences = new ArrayList<>();
        List<TailoredProjectDto> projects = new ArrayList<>();
        List<EducationDto> education = new ArrayList<>();
        List<CertificationDto> certifications = new ArrayList<>();
        List<String> awards = new ArrayList<>();
        List<String> other = new ArrayList<>();

        for (GeneratedResumeSection sec : dbSections) {
            JsonNode content = parseNode(sec.getContentJson());
            String type = sec.getSectionType() != null ? sec.getSectionType().toUpperCase(Locale.ROOT) : "CUSTOM";
            switch (type) {
                case "SKILLS" -> skillGroups.addAll(convertList(content.path("groups"), new TypeReference<>() {}));
                case "EXPERIENCE" -> experiences.addAll(convertList(content.path("items"), new TypeReference<>() {}));
                case "PROJECTS" -> projects.addAll(convertList(content.path("items"), new TypeReference<>() {}));
                case "EDUCATION" -> education.addAll(convertList(content.path("items"), new TypeReference<>() {}));
                case "CERTIFICATIONS" -> certifications.addAll(convertList(content.path("items"), new TypeReference<>() {}));
                case "AWARDS" -> awards.addAll(convertList(content.path("items"), new TypeReference<>() {}));
                case "OTHER" -> other.addAll(convertList(content.path("items"), new TypeReference<>() {}));
            }
        }

        return new TailoredResumeAiResult(
                version.getProfessionalSummary(),
                skillGroups,
                experiences,
                projects,
                education,
                certifications,
                awards,
                other,
                List.of(),
                List.of(),
                version.getTailoringNotes(),
                version.getEstimatedAtsScore() != null ? version.getEstimatedAtsScore() : 0,
                "editor",
                "v1"
        );
    }
}
