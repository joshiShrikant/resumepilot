package com.resumepilot.coverletter;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import com.resumepilot.common.PageResponse;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.coverletter.dto.CoverLetterDtos.*;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.masterresume.MasterResumeService;
import com.resumepilot.masterresume.MasterResumeVersion;
import com.resumepilot.resume.ResumeGenerationService;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeDto;
import com.resumepilot.resume.dto.ResumeDtos.ResumeSectionDto;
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
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class CoverLetterService implements UserDataCleanupHook {

    private final CoverLetterRepository coverLetterRepository;
    private final CoverLetterVersionRepository versionRepository;
    private final JobDescriptionService jobDescriptionService;
    private final MasterResumeService masterResumeService;
    private final ResumeGenerationService resumeService;
    private final TemplateService templateService;
    private final UserSettingsRepository userSettingsRepository;
    private final AIProvider aiProvider;
    private final JsonUtils jsonUtils;
    private final ObjectMapper objectMapper;

    @Transactional
    public CoverLetterDto generate(GenerateCoverLetterRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        JobDescription jd = jobDescriptionService.getOwnedEntity(request.jobDescriptionId(), userId);

        GeneratedResumeDto linkedResume = null;
        if (request.generatedResumeId() != null) {
            linkedResume = resumeService.getById(request.generatedResumeId(), null);
        }

        MasterResumeVersion activeMaster = masterResumeService.getActiveVersionEntityForUser(userId);
        Long targetMasterVersionId = request.masterResumeVersionId() != null
                ? request.masterResumeVersionId()
                : (linkedResume != null && linkedResume.masterResumeVersionId() != null
                ? linkedResume.masterResumeVersionId()
                : activeMaster.getId());
        MasterResumeSnapshot masterSnapshot = masterResumeService.getSnapshotByVersionId(targetMasterVersionId, userId);

        UserSettings settings = userSettingsRepository.findByUserId(userId).orElse(null);
        Long preferredTemplateId = request.templateId() != null
                ? request.templateId()
                : (linkedResume != null ? linkedResume.templateId()
                : (settings != null ? settings.getDefaultTemplateId() : null));
        ResumeTemplate template = templateService.resolveTemplateOrDefault(preferredTemplateId);

        String targetLanguage = "en";
        if (request.targetLanguage() != null && !request.targetLanguage().isBlank()) {
            if (!LanguageCatalog.isSupported(request.targetLanguage())) {
                throw new BadRequestException("Unsupported target language code: " + request.targetLanguage());
            }
            targetLanguage = LanguageCatalog.normalizeCode(request.targetLanguage());
        } else if (linkedResume != null && linkedResume.languageCode() != null) {
            targetLanguage = LanguageCatalog.normalizeCode(linkedResume.languageCode());
        }

        String tone = request.tone() != null && !request.tone().isBlank()
                ? TextSanitizer.stripHtml(request.tone()).toUpperCase(Locale.ROOT)
                : (settings != null && settings.getPreferredAiTone() != null
                ? settings.getPreferredAiTone() : "PROFESSIONAL");

        TailoredResumeAiResult linkedTailored = linkedResume != null ? toTailoredResult(linkedResume) : null;
        String instructions = request.additionalInstructions() != null
                ? request.additionalInstructions()
                : jd.getAdditionalInstructions();

        CoverLetterAiResult aiResult = aiProvider.generateCoverLetter(
                masterSnapshot,
                jobDescriptionService.toAiContext(jd),
                linkedTailored,
                TextSanitizer.stripHtml(request.recipientName()),
                TextSanitizer.stripHtml(request.recipientTitle()),
                tone,
                targetLanguage,
                instructions,
                userId
        );

        SupportedLanguage langMeta = LanguageCatalog.resolve(targetLanguage);
        PersonalDetailsDto contact = linkedResume != null && linkedResume.contactInfo() != null
                ? linkedResume.contactInfo()
                : masterSnapshot.personalDetails();

        String title = request.title() != null && !request.title().isBlank()
                ? TextSanitizer.stripHtml(request.title())
                : jd.getCompanyName() + " - " + jd.getJobTitle() + " Cover Letter"
                  + ("en".equals(targetLanguage) ? "" : " [" + targetLanguage.toUpperCase(Locale.ROOT) + "]");

        CoverLetter entity = coverLetterRepository.save(CoverLetter.builder()
                .userId(userId)
                .jobDescriptionId(jd.getId())
                .masterResumeVersionId(targetMasterVersionId)
                .generatedResumeId(linkedResume != null ? linkedResume.id() : null)
                .templateId(template.getId())
                .title(title)
                .companyName(jd.getCompanyName())
                .jobTitle(jd.getJobTitle())
                .languageCode(targetLanguage)
                .tone(tone)
                .status("DRAFT")
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        CoverLetterVersion version = versionRepository.save(CoverLetterVersion.builder()
                .coverLetter(entity)
                .versionNumber(1)
                .versionNote("Initial AI tailored cover letter (" + langMeta.englishName() + ")")
                .templateId(template.getId())
                .languageCode(targetLanguage)
                .tone(tone)
                .contactInfoJson(jsonUtils.toJson(contact))
                .recipientName(TextSanitizer.stripHtml(request.recipientName()))
                .recipientTitle(TextSanitizer.stripHtml(request.recipientTitle()))
                .companyAddress(TextSanitizer.stripHtml(request.companyAddress()))
                .letterDate(LanguageCatalog.formatLocaleDate(LocalDate.now(), targetLanguage))
                .subjectLine(aiResult.subjectLine())
                .salutation(aiResult.salutation())
                .openingParagraph(aiResult.openingParagraph())
                .bodyParagraphsJson(jsonUtils.toJson(aiResult.bodyParagraphs() != null ? aiResult.bodyParagraphs() : List.of()))
                .closingParagraph(aiResult.closingParagraph())
                .signOff(aiResult.signOff())
                .signatureName(contact != null && contact.fullName() != null ? contact.fullName() : "")
                .keywordsHighlightedJson(jsonUtils.toJson(aiResult.keywordsHighlighted() != null ? aiResult.keywordsHighlighted() : List.of()))
                .tailoringNotes(aiResult.tailoringNotes())
                .aiModel(aiResult.modelUsed())
                .promptVersion(aiResult.promptVersion())
                .createdBy(userId)
                .build());

        entity.setActiveVersionId(version.getId());
        coverLetterRepository.save(entity);

        return loadDto(entity, version);
    }

    @Transactional(readOnly = true)
    public PageResponse<CoverLetterSummaryDto> list(String query, String status, String languageCode, int page, int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        Page<CoverLetter> pageData = coverLetterRepository.searchUserCoverLetters(
                userId,
                query != null ? query.trim() : null,
                status != null ? status.trim() : null,
                languageCode != null ? languageCode.trim().toLowerCase(Locale.ROOT) : null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt"))
        );

        Map<Long, String> templateNames = new HashMap<>();
        templateService.listActiveTemplates().forEach(t -> templateNames.put(t.id(), t.name()));

        return PageResponse.from(pageData, c -> new CoverLetterSummaryDto(
                c.getId(),
                c.getJobDescriptionId(),
                c.getGeneratedResumeId(),
                c.getTemplateId(),
                templateNames.getOrDefault(c.getTemplateId(), "Modern Professional"),
                c.getTitle(),
                c.getCompanyName(),
                c.getJobTitle(),
                c.getLanguageCode(),
                c.getTone(),
                c.getStatus(),
                c.getCurrentVersionNumber(),
                c.getLastEditedAt(),
                c.getCreatedAt()
        ));
    }

    @Transactional(readOnly = true)
    public CoverLetterDto getById(Long id, Long versionId) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter entity = getOwnedCoverLetter(id, userId);
        CoverLetterVersion version = resolveVersion(entity, versionId);
        return loadDto(entity, version);
    }

    @Transactional
    public CoverLetterDto update(Long id, UpdateCoverLetterRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter entity = getOwnedCoverLetter(id, userId);
        CoverLetterVersion activeVersion = resolveVersion(entity, null);

        Long nextTemplateId = request.templateId() != null
                ? templateService.getEntityById(request.templateId()).getId()
                : entity.getTemplateId();

        String nextLang = activeVersion.getLanguageCode();
        if (request.languageCode() != null && !request.languageCode().isBlank()) {
            if (!LanguageCatalog.isSupported(request.languageCode())) {
                throw new BadRequestException("Unsupported language code: " + request.languageCode());
            }
            nextLang = LanguageCatalog.normalizeCode(request.languageCode());
        }
        String nextTone = request.tone() != null && !request.tone().isBlank()
                ? TextSanitizer.stripHtml(request.tone()).toUpperCase(Locale.ROOT)
                : activeVersion.getTone();

        CoverLetterVersion targetVersion;
        if (Boolean.TRUE.equals(request.createNewVersion())) {
            int nextNum = entity.getCurrentVersionNumber() + 1;
            targetVersion = CoverLetterVersion.builder()
                    .coverLetter(entity)
                    .versionNumber(nextNum)
                    .versionNote(request.versionNote() != null && !request.versionNote().isBlank()
                            ? TextSanitizer.stripHtml(request.versionNote())
                            : "Edited v" + nextNum)
                    .templateId(nextTemplateId)
                    .languageCode(nextLang)
                    .tone(nextTone)
                    .contactInfoJson(activeVersion.getContactInfoJson())
                    .recipientName(activeVersion.getRecipientName())
                    .recipientTitle(activeVersion.getRecipientTitle())
                    .companyAddress(activeVersion.getCompanyAddress())
                    .letterDate(activeVersion.getLetterDate())
                    .subjectLine(activeVersion.getSubjectLine())
                    .salutation(activeVersion.getSalutation())
                    .openingParagraph(activeVersion.getOpeningParagraph())
                    .bodyParagraphsJson(activeVersion.getBodyParagraphsJson())
                    .closingParagraph(activeVersion.getClosingParagraph())
                    .signOff(activeVersion.getSignOff())
                    .signatureName(activeVersion.getSignatureName())
                    .keywordsHighlightedJson(activeVersion.getKeywordsHighlightedJson())
                    .tailoringNotes(activeVersion.getTailoringNotes())
                    .aiModel(activeVersion.getAiModel())
                    .promptVersion(activeVersion.getPromptVersion())
                    .createdBy(userId)
                    .build();
            targetVersion = versionRepository.save(targetVersion);
            entity.setCurrentVersionNumber(nextNum);
            entity.setActiveVersionId(targetVersion.getId());
        } else {
            targetVersion = activeVersion;
            targetVersion.setTemplateId(nextTemplateId);
            targetVersion.setLanguageCode(nextLang);
            targetVersion.setTone(nextTone);
            if (request.versionNote() != null && !request.versionNote().isBlank()) {
                targetVersion.setVersionNote(TextSanitizer.stripHtml(request.versionNote()));
            }
        }

        if (request.title() != null && !request.title().isBlank()) {
            entity.setTitle(TextSanitizer.stripHtml(request.title()));
        }
        if (request.status() != null && !request.status().isBlank()) {
            entity.setStatus(TextSanitizer.stripHtml(request.status()));
        }
        entity.setTemplateId(nextTemplateId);
        entity.setLanguageCode(nextLang);
        entity.setTone(nextTone);
        entity.setLastEditedAt(Instant.now());

        if (request.contactInfo() != null) targetVersion.setContactInfoJson(jsonUtils.toJson(request.contactInfo()));
        if (request.recipientName() != null) targetVersion.setRecipientName(TextSanitizer.stripHtml(request.recipientName()));
        if (request.recipientTitle() != null) targetVersion.setRecipientTitle(TextSanitizer.stripHtml(request.recipientTitle()));
        if (request.companyAddress() != null) targetVersion.setCompanyAddress(TextSanitizer.stripHtml(request.companyAddress()));
        if (request.letterDate() != null) targetVersion.setLetterDate(TextSanitizer.stripHtml(request.letterDate()));
        if (request.subjectLine() != null) targetVersion.setSubjectLine(TextSanitizer.stripHtml(request.subjectLine()));
        if (request.salutation() != null) targetVersion.setSalutation(TextSanitizer.stripHtml(request.salutation()));
        if (request.openingParagraph() != null) targetVersion.setOpeningParagraph(TextSanitizer.stripHtml(request.openingParagraph()));
        if (request.bodyParagraphs() != null) {
            List<String> cleaned = request.bodyParagraphs().stream()
                    .map(TextSanitizer::stripHtml)
                    .filter(s -> s != null && !s.isBlank())
                    .toList();
            targetVersion.setBodyParagraphsJson(jsonUtils.toJson(cleaned));
        }
        if (request.closingParagraph() != null) targetVersion.setClosingParagraph(TextSanitizer.stripHtml(request.closingParagraph()));
        if (request.signOff() != null) targetVersion.setSignOff(TextSanitizer.stripHtml(request.signOff()));
        if (request.signatureName() != null) targetVersion.setSignatureName(TextSanitizer.stripHtml(request.signatureName()));

        versionRepository.save(targetVersion);
        coverLetterRepository.save(entity);
        return loadDto(entity, targetVersion);
    }

    @Transactional
    public CoverLetterRefinementResult improve(Long id, ImproveCoverLetterRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter entity = getOwnedCoverLetter(id, userId);
        CoverLetterVersion version = resolveVersion(entity, null);
        JobDescription jd = jobDescriptionService.getOwnedEntity(entity.getJobDescriptionId(), userId);
        MasterResumeSnapshot master = masterResumeService.getSnapshotByVersionId(entity.getMasterResumeVersionId(), userId);

        CoverLetterAiResult current = new CoverLetterAiResult(
                version.getSubjectLine(),
                version.getSalutation(),
                version.getOpeningParagraph(),
                readStringList(version.getBodyParagraphsJson()),
                version.getClosingParagraph(),
                version.getSignOff(),
                readStringList(version.getKeywordsHighlightedJson()),
                version.getTailoringNotes(),
                version.getAiModel(),
                version.getPromptVersion()
        );

        String effectiveTone = request.tone() != null && !request.tone().isBlank()
                ? request.tone().trim().toUpperCase(Locale.ROOT)
                : version.getTone();

        return aiProvider.refineCoverLetter(
                current,
                master,
                jobDescriptionService.toAiContext(jd),
                request.actionType(),
                version.getLanguageCode(),
                effectiveTone,
                request.additionalInstructions(),
                userId
        );
    }

    @Transactional
    public CoverLetterDto translate(Long id, TranslateCoverLetterRequest request) {
        if (!LanguageCatalog.isSupported(request.targetLanguage())) {
            throw new BadRequestException("Unsupported target language code: " + request.targetLanguage());
        }
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter source = getOwnedCoverLetter(id, userId);
        CoverLetterVersion sourceVersion = resolveVersion(source, null);
        String sourceLang = LanguageCatalog.normalizeCode(sourceVersion.getLanguageCode());
        SupportedLanguage targetLang = LanguageCatalog.resolve(request.targetLanguage());
        boolean preserveFacts = request.preserveTechTermsAndCompanyNames() == null || request.preserveTechTermsAndCompanyNames();
        boolean newVersionMode = "NEW_VERSION".equalsIgnoreCase(request.mode());

        TranslatedCoverLetterPayload sourcePayload = new TranslatedCoverLetterPayload(
                sourceVersion.getSubjectLine(),
                sourceVersion.getSalutation(),
                sourceVersion.getOpeningParagraph(),
                readStringList(sourceVersion.getBodyParagraphsJson()),
                sourceVersion.getClosingParagraph(),
                sourceVersion.getSignOff(),
                sourceVersion.getLetterDate(),
                "",
                sourceVersion.getAiModel(),
                sourceVersion.getPromptVersion()
        );

        TranslatedCoverLetterPayload translated = aiProvider.translateCoverLetter(
                sourcePayload, sourceLang, targetLang.code(), preserveFacts, userId
        );

        String combinedNotes = appendNote(sourceVersion.getTailoringNotes(), translated.translationNotes());

        if (newVersionMode) {
            int nextNum = source.getCurrentVersionNumber() + 1;
            CoverLetterVersion nextVersion = versionRepository.save(CoverLetterVersion.builder()
                    .coverLetter(source)
                    .versionNumber(nextNum)
                    .versionNote("Converted to " + targetLang.englishName() + " (" + targetLang.nativeName() + ")")
                    .templateId(sourceVersion.getTemplateId())
                    .languageCode(targetLang.code())
                    .tone(sourceVersion.getTone())
                    .contactInfoJson(sourceVersion.getContactInfoJson())
                    .recipientName(sourceVersion.getRecipientName())
                    .recipientTitle(sourceVersion.getRecipientTitle())
                    .companyAddress(sourceVersion.getCompanyAddress())
                    .letterDate(translated.letterDate())
                    .subjectLine(translated.subjectLine())
                    .salutation(translated.salutation())
                    .openingParagraph(translated.openingParagraph())
                    .bodyParagraphsJson(jsonUtils.toJson(translated.bodyParagraphs() != null ? translated.bodyParagraphs() : List.of()))
                    .closingParagraph(translated.closingParagraph())
                    .signOff(translated.signOff())
                    .signatureName(sourceVersion.getSignatureName())
                    .keywordsHighlightedJson(sourceVersion.getKeywordsHighlightedJson())
                    .tailoringNotes(combinedNotes)
                    .aiModel(translated.modelUsed())
                    .promptVersion(translated.promptVersion())
                    .createdBy(userId)
                    .build());

            source.setCurrentVersionNumber(nextNum);
            source.setActiveVersionId(nextVersion.getId());
            source.setLanguageCode(targetLang.code());
            source.setLastEditedAt(Instant.now());
            coverLetterRepository.save(source);
            return loadDto(source, nextVersion);
        }

        // Default NEW_COPY
        String baseTitle = source.getTitle().replaceAll("\\s*\\[[A-Z]{2,5}\\]$", "").trim();
        CoverLetter copy = coverLetterRepository.save(CoverLetter.builder()
                .userId(userId)
                .jobDescriptionId(source.getJobDescriptionId())
                .masterResumeVersionId(source.getMasterResumeVersionId())
                .generatedResumeId(source.getGeneratedResumeId())
                .templateId(source.getTemplateId())
                .title(baseTitle + " [" + targetLang.code().toUpperCase(Locale.ROOT) + "]")
                .companyName(source.getCompanyName())
                .jobTitle(source.getJobTitle())
                .languageCode(targetLang.code())
                .tone(source.getTone())
                .status("DRAFT")
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        CoverLetterVersion copyVersion = versionRepository.save(CoverLetterVersion.builder()
                .coverLetter(copy)
                .versionNumber(1)
                .versionNote("Localized to " + targetLang.englishName() + " (" + targetLang.nativeName() + ")")
                .templateId(sourceVersion.getTemplateId())
                .languageCode(targetLang.code())
                .tone(sourceVersion.getTone())
                .contactInfoJson(sourceVersion.getContactInfoJson())
                .recipientName(sourceVersion.getRecipientName())
                .recipientTitle(sourceVersion.getRecipientTitle())
                .companyAddress(sourceVersion.getCompanyAddress())
                .letterDate(translated.letterDate())
                .subjectLine(translated.subjectLine())
                .salutation(translated.salutation())
                .openingParagraph(translated.openingParagraph())
                .bodyParagraphsJson(jsonUtils.toJson(translated.bodyParagraphs() != null ? translated.bodyParagraphs() : List.of()))
                .closingParagraph(translated.closingParagraph())
                .signOff(translated.signOff())
                .signatureName(sourceVersion.getSignatureName())
                .keywordsHighlightedJson(sourceVersion.getKeywordsHighlightedJson())
                .tailoringNotes(combinedNotes)
                .aiModel(translated.modelUsed())
                .promptVersion(translated.promptVersion())
                .createdBy(userId)
                .build());

        copy.setActiveVersionId(copyVersion.getId());
        coverLetterRepository.save(copy);
        return loadDto(copy, copyVersion);
    }

    @Transactional
    public CoverLetterDto duplicate(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter source = getOwnedCoverLetter(id, userId);
        CoverLetterVersion srcVer = resolveVersion(source, null);

        CoverLetter copy = coverLetterRepository.save(CoverLetter.builder()
                .userId(userId)
                .jobDescriptionId(source.getJobDescriptionId())
                .masterResumeVersionId(source.getMasterResumeVersionId())
                .generatedResumeId(source.getGeneratedResumeId())
                .templateId(source.getTemplateId())
                .title(source.getTitle() + " (Copy)")
                .companyName(source.getCompanyName())
                .jobTitle(source.getJobTitle())
                .languageCode(source.getLanguageCode())
                .tone(source.getTone())
                .status("DRAFT")
                .currentVersionNumber(1)
                .lastEditedAt(Instant.now())
                .createdBy(userId)
                .build());

        CoverLetterVersion copyVersion = versionRepository.save(CoverLetterVersion.builder()
                .coverLetter(copy)
                .versionNumber(1)
                .versionNote("Duplicated from '" + source.getTitle() + "'")
                .templateId(srcVer.getTemplateId())
                .languageCode(srcVer.getLanguageCode())
                .tone(srcVer.getTone())
                .contactInfoJson(srcVer.getContactInfoJson())
                .recipientName(srcVer.getRecipientName())
                .recipientTitle(srcVer.getRecipientTitle())
                .companyAddress(srcVer.getCompanyAddress())
                .letterDate(srcVer.getLetterDate())
                .subjectLine(srcVer.getSubjectLine())
                .salutation(srcVer.getSalutation())
                .openingParagraph(srcVer.getOpeningParagraph())
                .bodyParagraphsJson(srcVer.getBodyParagraphsJson())
                .closingParagraph(srcVer.getClosingParagraph())
                .signOff(srcVer.getSignOff())
                .signatureName(srcVer.getSignatureName())
                .keywordsHighlightedJson(srcVer.getKeywordsHighlightedJson())
                .tailoringNotes(srcVer.getTailoringNotes())
                .aiModel(srcVer.getAiModel())
                .promptVersion(srcVer.getPromptVersion())
                .createdBy(userId)
                .build());

        copy.setActiveVersionId(copyVersion.getId());
        coverLetterRepository.save(copy);
        return loadDto(copy, copyVersion);
    }

    @Transactional
    public void delete(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        CoverLetter entity = getOwnedCoverLetter(id, userId);
        entity.setDeletedAt(Instant.now());
        coverLetterRepository.save(entity);
    }

    @Transactional(readOnly = true)
    public CoverLetter getOwnedCoverLetter(Long id, Long userId) {
        return coverLetterRepository.findByIdAndUserIdAndDeletedAtIsNull(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cover letter not found with id: " + id));
    }

    @Transactional(readOnly = true)
    public CoverLetterVersion resolveVersion(CoverLetter entity, Long versionId) {
        if (versionId != null) {
            return versionRepository.findByIdAndCoverLetterId(versionId, entity.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Cover letter version not found"));
        }
        if (entity.getActiveVersionId() != null) {
            var opt = versionRepository.findById(entity.getActiveVersionId());
            if (opt.isPresent()) {
                return opt.get();
            }
        }
        return versionRepository.findByCoverLetterIdOrderByVersionNumberDesc(entity.getId()).stream()
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No versions found for cover letter"));
    }

    @Override
    public int getOrder() {
        return 6;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        coverLetterRepository.deleteByUserId(userId);
    }

    // Internal helpers

    private CoverLetterDto loadDto(CoverLetter entity, CoverLetterVersion version) {
        List<CoverLetterVersionSummaryDto> versions = versionRepository
                .findByCoverLetterIdOrderByVersionNumberDesc(entity.getId()).stream()
                .map(v -> new CoverLetterVersionSummaryDto(
                        v.getId(), v.getVersionNumber(), v.getVersionNote(),
                        v.getTemplateId(), v.getLanguageCode(), v.getTone(), v.getAiModel(), v.getCreatedAt()
                ))
                .toList();

        PersonalDetailsDto contact = jsonUtils.fromJson(version.getContactInfoJson(), PersonalDetailsDto.class);
        var templateDto = templateService.getTemplateById(version.getTemplateId());

        return new CoverLetterDto(
                entity.getId(),
                entity.getJobDescriptionId(),
                entity.getMasterResumeVersionId(),
                entity.getGeneratedResumeId(),
                version.getId(),
                version.getVersionNumber(),
                version.getTemplateId(),
                templateDto,
                entity.getTitle(),
                entity.getCompanyName(),
                entity.getJobTitle(),
                version.getLanguageCode(),
                version.getTone(),
                entity.getStatus(),
                contact,
                version.getRecipientName(),
                version.getRecipientTitle(),
                version.getCompanyAddress(),
                version.getLetterDate(),
                version.getSubjectLine(),
                version.getSalutation(),
                version.getOpeningParagraph(),
                readStringList(version.getBodyParagraphsJson()),
                version.getClosingParagraph(),
                version.getSignOff(),
                version.getSignatureName(),
                readStringList(version.getKeywordsHighlightedJson()),
                version.getTailoringNotes(),
                version.getAiModel(),
                version.getPromptVersion(),
                versions,
                entity.getLastEditedAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }

    private List<String> readStringList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private TailoredResumeAiResult toTailoredResult(GeneratedResumeDto dto) {
        List<SkillCategoryGroupDto> groups = new ArrayList<>();
        List<TailoredExperienceDto> exps = new ArrayList<>();
        List<TailoredProjectDto> projs = new ArrayList<>();

        if (dto.sections() != null) {
            for (ResumeSectionDto sec : dto.sections()) {
                JsonNode content = sec.content();
                if (content == null) continue;
                String type = sec.sectionType() != null ? sec.sectionType().toUpperCase(Locale.ROOT) : "";
                switch (type) {
                    case "SKILLS" -> {
                        if (content.path("groups").isArray()) {
                            groups = objectMapper.convertValue(content.path("groups"), new TypeReference<>() {});
                        }
                    }
                    case "EXPERIENCE" -> {
                        if (content.path("items").isArray()) {
                            exps = objectMapper.convertValue(content.path("items"), new TypeReference<>() {});
                        }
                    }
                    case "PROJECTS" -> {
                        if (content.path("items").isArray()) {
                            projs = objectMapper.convertValue(content.path("items"), new TypeReference<>() {});
                        }
                    }
                    default -> { }
                }
            }
        }

        return new TailoredResumeAiResult(
                dto.professionalSummary(),
                groups,
                exps,
                projs,
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                dto.tailoringNotes(),
                dto.estimatedAtsScore() != null ? dto.estimatedAtsScore() : 0,
                "linked-resume",
                "v1"
        );
    }

    private String appendNote(String existing, String addition) {
        if (addition == null || addition.isBlank()) return existing;
        if (existing == null || existing.isBlank()) return addition;
        return existing + " | " + addition;
    }
}

