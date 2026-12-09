package com.resumepilot.autoapply;

import com.fasterxml.jackson.core.type.TypeReference;
import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ats.AtsAnalysisService;
import com.resumepilot.autoapply.dto.AutoApplyDtos.*;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.coverletter.CoverLetter;
import com.resumepilot.coverletter.CoverLetterRepository;
import com.resumepilot.coverletter.CoverLetterService;
import com.resumepilot.coverletter.dto.CoverLetterDtos.CoverLetterDto;
import com.resumepilot.coverletter.dto.CoverLetterDtos.GenerateCoverLetterRequest;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionRepository;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.CreateJobDescriptionRequest;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.JobDescriptionDto;
import com.resumepilot.masterresume.MasterResumeService;
import com.resumepilot.masterresume.MasterResumeVersion;
import com.resumepilot.resume.GeneratedResume;
import com.resumepilot.resume.GeneratedResumeRepository;
import com.resumepilot.resume.ResumeGenerationService;
import com.resumepilot.resume.dto.ResumeDtos.GenerateResumeRequest;
import com.resumepilot.resume.dto.ResumeDtos.GeneratedResumeDto;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import com.resumepilot.user.UserProfile;
import com.resumepilot.user.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Slf4j
@Service
@RequiredArgsConstructor
public class AutoApplyService implements UserDataCleanupHook {

    private static final Set<String> VALID_STATUSES = Set.of(
            "PREPARING",
            "READY_TO_APPLY",
            "IN_BROWSER_REVIEW",
            "APPLIED",
            "NEEDS_MANUAL_ACTION",
            "FAILED"
    );

    private static final List<String> EXTENSION_FILES = List.of(
            "manifest.json",
            "background.js",
            "copilot-content.js",
            "auth-bridge.js",
            "popup.html",
            "popup.css",
            "popup.js",
            "README.md"
    );

    private final AutoApplyProfileRepository profileRepository;
    private final AutoApplyApplicationRepository applicationRepository;
    private final JobDescriptionService jobDescriptionService;
    private final JobDescriptionRepository jobDescriptionRepository;
    private final MasterResumeService masterResumeService;
    private final ResumeGenerationService resumeGenerationService;
    private final GeneratedResumeRepository generatedResumeRepository;
    private final CoverLetterService coverLetterService;
    private final CoverLetterRepository coverLetterRepository;
    private final AtsAnalysisService atsAnalysisService;
    private final UserProfileRepository userProfileRepository;
    private final AIProvider aiProvider;
    private final JobUrlScraperService scraperService;
    private final JsonUtils jsonUtils;

    @Transactional(readOnly = true)
    public AutoApplyProfileDto getProfile() {
        Long userId = SecurityUtils.getCurrentUserId();
        return profileRepository.findByUserId(userId)
                .map(this::toProfileDto)
                .orElseGet(() -> defaultProfileDto(userId));
    }

    @Transactional
    public AutoApplyProfileDto updateProfile(UpdateAutoApplyProfileRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        AutoApplyProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> AutoApplyProfile.builder().userId(userId).build());

        profile.setWorkAuthorization(TextSanitizer.stripHtml(request.workAuthorization()));
        if (request.requiresSponsorship() != null) {
            profile.setRequiresSponsorship(request.requiresSponsorship());
        }
        profile.setNoticePeriod(TextSanitizer.stripHtml(request.noticePeriod()));
        profile.setSalaryExpectation(TextSanitizer.stripHtml(request.salaryExpectation()));
        if (request.willingToRelocate() != null) {
            profile.setWillingToRelocate(request.willingToRelocate());
        }
        profile.setRemotePreference(TextSanitizer.stripHtml(request.remotePreference()));
        profile.setYearsExperience(TextSanitizer.stripHtml(request.yearsExperience()));
        profile.setCurrentCompany(TextSanitizer.stripHtml(request.currentCompany()));
        profile.setCurrentTitle(TextSanitizer.stripHtml(request.currentTitle()));
        profile.setCity(TextSanitizer.stripHtml(request.city()));
        profile.setCountry(TextSanitizer.stripHtml(request.country()));
        profile.setDefaultCoverNote(TextSanitizer.stripHtml(request.defaultCoverNote()));

        List<CustomQaPair> cleanPairs = request.customQaPairs() == null ? List.of() : request.customQaPairs().stream()
                .filter(p -> p.question() != null && !p.question().isBlank())
                .map(p -> new CustomQaPair(TextSanitizer.stripHtml(p.question()), TextSanitizer.stripHtml(p.answer())))
                .toList();
        profile.setCustomQaJson(jsonUtils.toJson(cleanPairs));

        return toProfileDto(profileRepository.save(profile));
    }

    @Transactional(readOnly = true)
    public ScrapedJobPreviewDto inspectUrl(String url) {
        Long userId = SecurityUtils.getCurrentUserId();
        return scraperService.inspectUrl(url, userId);
    }

    @Transactional
    public AutoApplyApplicationDto captureFromBrowserTab(CaptureTabJobRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        String sourceUrl = TextSanitizer.cleanText(request.url());
        String platform = AtsPlatformDetector.detect(sourceUrl);
        String applyUrl = AtsPlatformDetector.resolveApplyUrl(
                sourceUrl,
                TextSanitizer.cleanText(request.applyUrl()),
                platform
        );
        String company = firstNonBlank(TextSanitizer.stripHtml(request.companyName()), "Unknown Company");
        String jobTitle = firstNonBlank(TextSanitizer.stripHtml(request.jobTitle()), "Software Role");
        String location = TextSanitizer.stripHtml(request.jobLocation());
        String jdText = TextSanitizer.stripHtml(request.descriptionText());
        if (jdText == null || jdText.length() < 30) {
            throw new BadRequestException("Captured job description must contain at least 30 characters. Open the full job description or paste it manually.");
        }

        JobDescriptionDto createdJd = jobDescriptionService.create(new CreateJobDescriptionRequest(
                company,
                jobTitle,
                location,
                sourceUrl,
                null,
                jdText,
                "Captured via Browser Co-Pilot extension"
        ));

        return prepareApplication(new PrepareAutoApplyRequest(
                createdJd.id(),
                sourceUrl,
                applyUrl,
                company,
                jobTitle,
                location,
                null,
                jdText,
                "TAB_CAPTURED",
                "Captured live from active browser tab",
                null,
                null,
                "en",
                true,
                true,
                request.detectedQuestions(),
                null
        ));
    }

    @Transactional
    public AutoApplyApplicationDto prepareApplication(PrepareAutoApplyRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();

        // Verify user has a Master Resume ready before generating tailored documents
        MasterResumeVersion activeMasterVersion;
        MasterResumeSnapshot masterSnapshot;
        try {
            activeMasterVersion = masterResumeService.getActiveVersionEntityForUser(userId);
            masterSnapshot = masterResumeService.getActiveSnapshotForUser(userId);
        } catch (ResourceNotFoundException ex) {
            throw new BadRequestException("Please set up or upload your Master Resume first before running Auto-Apply Co-Pilot.");
        }

        String sourceUrl = TextSanitizer.cleanText(request.sourceUrl());
        String platform = AtsPlatformDetector.detect(firstNonBlank(request.applyUrl(), sourceUrl));
        String resolvedApplyUrl = AtsPlatformDetector.resolveApplyUrl(sourceUrl, TextSanitizer.cleanText(request.applyUrl()), platform);

        JobDescription jd;
        if (request.jobDescriptionId() != null) {
            jd = jobDescriptionService.getOwnedEntity(request.jobDescriptionId(), userId);
            if ((jd.getJobUrl() == null || jd.getJobUrl().isBlank()) && sourceUrl != null && !sourceUrl.isBlank()) {
                jd.setJobUrl(sourceUrl);
                jd = jobDescriptionRepository.save(jd);
            }
        } else {
            String company = TextSanitizer.stripHtml(request.companyName());
            String title = TextSanitizer.stripHtml(request.jobTitle());
            String desc = TextSanitizer.stripHtml(request.descriptionText());
            if (company == null || company.isBlank()) {
                throw new BadRequestException("Company name is required. Inspect the URL or fill in the Company field.");
            }
            if (title == null || title.isBlank()) {
                throw new BadRequestException("Job title is required. Inspect the URL or fill in the Job Title field.");
            }
            if (desc == null || desc.length() < 30) {
                throw new BadRequestException("Job description text (at least 30 chars) is required. If the site blocked scraping, please paste the job description.");
            }
            JobDescriptionDto savedJd = jobDescriptionService.create(new CreateJobDescriptionRequest(
                    company,
                    title,
                    TextSanitizer.stripHtml(request.jobLocation()),
                    sourceUrl,
                    TextSanitizer.stripHtml(request.employmentType()),
                    desc,
                    TextSanitizer.stripHtml(request.additionalInstructions())
            ));
            jd = jobDescriptionService.getOwnedEntity(savedJd.id(), userId);
        }

        // Reuse or generate tailored resume
        boolean reuseExisting = request.reuseExistingResume() == null || request.reuseExistingResume();
        GeneratedResumeDto tailoredResume = resolveOrGenerateResume(userId, jd, activeMasterVersion.getId(), request, reuseExisting);

        // Reuse or generate cover letter when enabled
        boolean includeCoverLetter = request.includeCoverLetter() == null || request.includeCoverLetter();
        CoverLetterDto coverLetter = includeCoverLetter
                ? resolveOrGenerateCoverLetter(userId, jd, tailoredResume, request, reuseExisting)
                : null;

        // Build fill payload + draft screening answers
        AutoApplyProfileDto profileDto = getProfile();
        UserProfile userProfile = userProfileRepository.findByUserId(userId).orElse(null);

        List<String> questionsToAnswer = new ArrayList<>();
        if (request.screeningQuestions() != null) {
            request.screeningQuestions().stream()
                    .filter(q -> q != null && !q.isBlank())
                    .map(TextSanitizer::stripHtml)
                    .forEach(questionsToAnswer::add);
        }

        List<ScreeningQuestionAnswerDto> draftedQa = new ArrayList<>();
        if (!questionsToAnswer.isEmpty()) {
            ScreeningAnswersAiResult aiQa = aiProvider.draftScreeningAnswers(
                    masterSnapshot,
                    jobDescriptionService.toAiContext(jd),
                    toAiDefaults(profileDto),
                    questionsToAnswer,
                    userId
            );
            if (aiQa != null && aiQa.answers() != null) {
                draftedQa.addAll(aiQa.answers());
            }
        }

        CoPilotFillPayloadDto fillPayload = buildFillPayload(masterSnapshot, userProfile, profileDto, tailoredResume, coverLetter, draftedQa);

        String scrapeStatus = firstNonBlank(TextSanitizer.stripHtml(request.scrapeStatus()), "MANUAL_PASTE");
        String scrapeMessage = firstNonBlank(TextSanitizer.stripHtml(request.scrapeMessage()), AtsPlatformDetector.describeCoPilotSupport(platform));

        AutoApplyApplication entity = applicationRepository.save(AutoApplyApplication.builder()
                .userId(userId)
                .jobDescriptionId(jd.getId())
                .generatedResumeId(tailoredResume != null ? tailoredResume.id() : null)
                .coverLetterId(coverLetter != null ? coverLetter.id() : null)
                .sourceUrl(sourceUrl)
                .applyUrl(resolvedApplyUrl)
                .atsPlatform(platform)
                .companyName(jd.getCompanyName())
                .jobTitle(jd.getJobTitle())
                .jobLocation(jd.getJobLocation())
                .scrapeStatus(scrapeStatus)
                .scrapeMessage(scrapeMessage)
                .status("READY_TO_APPLY")
                .fillPayloadJson(jsonUtils.toJson(fillPayload))
                .screeningQaJson(jsonUtils.toJson(draftedQa))
                .fieldsDetectedCount(0)
                .fieldsFilledCount(0)
                .build());

        return toApplicationDto(entity, tailoredResume != null ? tailoredResume.estimatedAtsScore() : null);
    }

    @Transactional
    public AutoApplyApplicationDto answerQuestions(Long applicationId, AnswerQuestionsRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        AutoApplyApplication app = getOwnedApplication(applicationId, userId);

        List<ScreeningQuestionAnswerDto> existing = parseScreeningQa(app.getScreeningQaJson());
        Map<String, ScreeningQuestionAnswerDto> merged = new LinkedHashMap<>();
        for (ScreeningQuestionAnswerDto item : existing) {
            if (item.question() != null && !item.question().isBlank()) {
                merged.put(item.question().trim().toLowerCase(Locale.ROOT), item);
            }
        }

        // Apply any user manual edits first
        if (request.updatedAnswers() != null) {
            for (ScreeningQuestionAnswerDto upd : request.updatedAnswers()) {
                if (upd.question() != null && !upd.question().isBlank()) {
                    merged.put(
                            upd.question().trim().toLowerCase(Locale.ROOT),
                            new ScreeningQuestionAnswerDto(
                                    TextSanitizer.stripHtml(upd.question()),
                                    TextSanitizer.stripHtml(upd.answer()),
                                    firstNonBlank(upd.confidence(), "HIGH"),
                                    firstNonBlank(upd.sourceBasis(), "Candidate Reviewed")
                            )
                    );
                }
            }
        }

        // Draft AI answers for newly provided questions
        List<String> newQuestions = request.questions() == null ? List.of() : request.questions().stream()
                .filter(q -> q != null && !q.isBlank())
                .map(TextSanitizer::stripHtml)
                .filter(q -> !merged.containsKey(q.trim().toLowerCase(Locale.ROOT)))
                .distinct()
                .toList();

        if (!newQuestions.isEmpty()) {
            MasterResumeSnapshot masterSnapshot = masterResumeService.getActiveSnapshotForUser(userId);
            JobDescriptionContext jobCtx = app.getJobDescriptionId() != null
                    ? jobDescriptionService.toAiContext(jobDescriptionService.getOwnedEntity(app.getJobDescriptionId(), userId))
                    : new JobDescriptionContext(app.getCompanyName(), app.getJobTitle(), app.getJobLocation(), null, "", null);
            AutoApplyProfileDto profileDto = getProfile();

            ScreeningAnswersAiResult aiResult = aiProvider.draftScreeningAnswers(
                    masterSnapshot,
                    jobCtx,
                    toAiDefaults(profileDto),
                    newQuestions,
                    userId
            );
            if (aiResult != null && aiResult.answers() != null) {
                for (ScreeningQuestionAnswerDto ans : aiResult.answers()) {
                    if (ans.question() != null && !ans.question().isBlank()) {
                        merged.put(ans.question().trim().toLowerCase(Locale.ROOT), ans);
                    }
                }
            }
        }

        List<ScreeningQuestionAnswerDto> finalQaList = new ArrayList<>(merged.values());
        app.setScreeningQaJson(jsonUtils.toJson(finalQaList));

        // Refresh customAnswersMap inside stored fillPayloadJson
        CoPilotFillPayloadDto currentPayload = parseFillPayload(app.getFillPayloadJson());
        if (currentPayload != null) {
            Map<String, String> updatedMap = buildCustomAnswersMap(getProfile(), finalQaList);
            app.setFillPayloadJson(jsonUtils.toJson(new CoPilotFillPayloadDto(
                    currentPayload.candidate(),
                    currentPayload.documents(),
                    updatedMap
            )));
        }

        AutoApplyApplication saved = applicationRepository.save(app);
        return toApplicationDto(saved, resolveAtsScore(saved, userId));
    }

    @Transactional
    public AutoApplyApplicationDto updateStatus(Long applicationId, UpdateAutoApplyStatusRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        AutoApplyApplication app = getOwnedApplication(applicationId, userId);

        String normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
        if (!VALID_STATUSES.contains(normalizedStatus)) {
            throw new BadRequestException("Unsupported status: " + request.status());
        }

        app.setStatus(normalizedStatus);
        if ("APPLIED".equals(normalizedStatus) && app.getAppliedAt() == null) {
            app.setAppliedAt(Instant.now());
            if (app.getJobDescriptionId() != null) {
                jobDescriptionRepository.findByIdAndUserIdAndDeletedAtIsNull(app.getJobDescriptionId(), userId)
                        .ifPresent(jd -> {
                            jd.setStatus("APPLIED");
                            jobDescriptionRepository.save(jd);
                        });
            }
        }
        if (request.fieldsDetectedCount() != null) {
            app.setFieldsDetectedCount(Math.max(0, request.fieldsDetectedCount()));
        }
        if (request.fieldsFilledCount() != null) {
            app.setFieldsFilledCount(Math.max(0, request.fieldsFilledCount()));
        }
        if (request.notes() != null) {
            app.setNotes(TextSanitizer.stripHtml(request.notes()));
        }
        if (request.applyUrl() != null && !request.applyUrl().isBlank()) {
            app.setApplyUrl(TextSanitizer.cleanText(request.applyUrl()));
        }

        AutoApplyApplication saved = applicationRepository.save(app);
        return toApplicationDto(saved, resolveAtsScore(saved, userId));
    }

    @Transactional(readOnly = true)
    public AutoApplyListResponseDto listApplications(String query, String status, int page, int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Page<AutoApplyApplication> result = applicationRepository.searchUserApplications(
                userId,
                query != null ? query.trim() : null,
                status != null ? status.trim() : null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt"))
        );

        List<AutoApplyApplicationDto> dtos = result.getContent().stream()
                .map(a -> toApplicationDto(a, resolveAtsScore(a, userId)))
                .toList();

        AutoApplySummaryStatsDto stats = new AutoApplySummaryStatsDto(
                applicationRepository.countByUserIdAndDeletedAtIsNull(userId),
                applicationRepository.countByUserIdAndStatusAndDeletedAtIsNull(userId, "READY_TO_APPLY"),
                applicationRepository.countByUserIdAndStatusAndDeletedAtIsNull(userId, "IN_BROWSER_REVIEW"),
                applicationRepository.countByUserIdAndStatusAndDeletedAtIsNull(userId, "APPLIED"),
                applicationRepository.countByUserIdAndStatusAndDeletedAtIsNull(userId, "NEEDS_MANUAL_ACTION")
        );

        return new AutoApplyListResponseDto(
                dtos,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                stats
        );
    }

    @Transactional(readOnly = true)
    public AutoApplyApplicationDto getApplication(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        AutoApplyApplication app = getOwnedApplication(id, userId);
        return toApplicationDto(app, resolveAtsScore(app, userId));
    }

    @Transactional(readOnly = true)
    public AutoApplyApplicationDto findMatchingForUrl(String url) {
        Long userId = SecurityUtils.getCurrentUserId();
        List<AutoApplyApplication> recent = applicationRepository.findTop20ByUserIdAndDeletedAtIsNullOrderByUpdatedAtDesc(userId);
        if (recent.isEmpty()) {
            throw new ResourceNotFoundException("No Auto-Apply packets found. Prepare one in ResumePilot first.");
        }
        String normalizedTarget = normalizeUrlComparable(url);
        if (!normalizedTarget.isBlank()) {
            for (AutoApplyApplication app : recent) {
                String applyComp = normalizeUrlComparable(app.getApplyUrl());
                String sourceComp = normalizeUrlComparable(app.getSourceUrl());
                if ((!applyComp.isBlank() && (normalizedTarget.contains(applyComp) || applyComp.contains(normalizedTarget)))
                        || (!sourceComp.isBlank() && (normalizedTarget.contains(sourceComp) || sourceComp.contains(normalizedTarget)))) {
                    return toApplicationDto(app, resolveAtsScore(app, userId));
                }
            }
            // Match by host + company slug fallback
            String targetHost = safeHost(url);
            if (!targetHost.isBlank()) {
                for (AutoApplyApplication app : recent) {
                    if (targetHost.equalsIgnoreCase(safeHost(app.getApplyUrl()))
                            || targetHost.equalsIgnoreCase(safeHost(app.getSourceUrl()))) {
                        return toApplicationDto(app, resolveAtsScore(app, userId));
                    }
                }
            }
        }
        // Fallback: return most recently prepared non-deleted packet so user can pick/apply immediately
        AutoApplyApplication latest = recent.get(0);
        return toApplicationDto(latest, resolveAtsScore(latest, userId));
    }

    @Transactional
    public void deleteApplication(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        AutoApplyApplication app = getOwnedApplication(id, userId);
        app.setDeletedAt(Instant.now());
        applicationRepository.save(app);
    }

    public byte[] buildChromeExtensionZip() {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            for (String fileName : EXTENSION_FILES) {
                ClassPathResource resource = new ClassPathResource("chrome-extension/" + fileName);
                if (!resource.exists()) {
                    throw new ResourceNotFoundException("Chrome extension asset missing on classpath: " + fileName);
                }
                zos.putNextEntry(new ZipEntry("resumepilot-copilot-extension/" + fileName));
                try (InputStream is = resource.getInputStream()) {
                    is.transferTo(zos);
                }
                zos.closeEntry();
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to package Chrome extension ZIP", ex);
        }
        return baos.toByteArray();
    }

    @Override
    public int getOrder() {
        return 3;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        applicationRepository.deleteByUserId(userId);
        profileRepository.deleteByUserId(userId);
    }

    private AutoApplyApplication getOwnedApplication(Long id, Long userId) {
        return applicationRepository.findByIdAndUserIdAndDeletedAtIsNull(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Auto-Apply application not found with id: " + id));
    }

    private GeneratedResumeDto resolveOrGenerateResume(
            Long userId,
            JobDescription jd,
            Long masterVersionId,
            PrepareAutoApplyRequest request,
            boolean reuseExisting
    ) {
        if (request.generatedResumeId() != null) {
            GeneratedResume owned = resumeGenerationService.getOwnedResume(request.generatedResumeId(), userId);
            return resumeGenerationService.getById(owned.getId(), null);
        }
        if (reuseExisting) {
            Optional<GeneratedResume> existing = generatedResumeRepository
                    .findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId).stream()
                    .filter(g -> jd.getId().equals(g.getJobDescriptionId()))
                    .findFirst();
            if (existing.isPresent()) {
                return resumeGenerationService.getById(existing.get().getId(), null);
            }
        }
        if (atsAnalysisService.findLatestAsAiResult(jd.getId()).isEmpty()) {
            atsAnalysisService.analyzeJobAndMatch(jd.getId(), masterVersionId);
        }
        return resumeGenerationService.generate(new GenerateResumeRequest(
                jd.getId(),
                request.templateId(),
                masterVersionId,
                request.additionalInstructions(),
                jd.getCompanyName() + " - " + jd.getJobTitle(),
                request.targetLanguage()
        ));
    }

    private CoverLetterDto resolveOrGenerateCoverLetter(
            Long userId,
            JobDescription jd,
            GeneratedResumeDto linkedResume,
            PrepareAutoApplyRequest request,
            boolean reuseExisting
    ) {
        if (reuseExisting) {
            Optional<CoverLetter> existing = coverLetterRepository
                    .findTop5ByUserIdAndDeletedAtIsNullOrderByLastEditedAtDesc(userId).stream()
                    .filter(c -> jd.getId().equals(c.getJobDescriptionId()))
                    .findFirst();
            if (existing.isPresent()) {
                return coverLetterService.getById(existing.get().getId(), null);
            }
        }
        return coverLetterService.generate(new GenerateCoverLetterRequest(
                jd.getId(),
                linkedResume != null ? linkedResume.id() : null,
                null,
                request.templateId(),
                request.targetLanguage(),
                null,
                null,
                null,
                null,
                request.additionalInstructions(),
                null
        ));
    }

    private CoPilotFillPayloadDto buildFillPayload(
            MasterResumeSnapshot master,
            UserProfile userProfile,
            AutoApplyProfileDto applyProfile,
            GeneratedResumeDto resume,
            CoverLetterDto coverLetter,
            List<ScreeningQuestionAnswerDto> qaList
    ) {
        PersonalDetailsDto pd = master.personalDetails();
        String fullName = pd != null && pd.fullName() != null ? pd.fullName().trim() : "";
        String firstName = "";
        String lastName = "";
        if (!fullName.isBlank()) {
            String[] parts = fullName.split("\\s+");
            firstName = parts[0];
            if (parts.length > 1) {
                lastName = String.join(" ", Arrays.copyOfRange(parts, 1, parts.length));
            }
        }

        ExperienceDto latestExp = master.experiences() != null && !master.experiences().isEmpty()
                ? master.experiences().get(0)
                : null;
        String currentCompany = firstNonBlank(applyProfile.currentCompany(), latestExp != null ? latestExp.companyName() : "");
        String currentTitle = firstNonBlank(applyProfile.currentTitle(), latestExp != null ? latestExp.jobTitle() : "");

        String city = firstNonBlank(applyProfile.city(), extractCityFromLocation(pd != null ? pd.location() : ""));
        String country = firstNonBlank(applyProfile.country(), extractCountryFromLocation(pd != null ? pd.location() : ""));

        CoPilotCandidateFieldsDto candidate = new CoPilotCandidateFieldsDto(
                fullName,
                firstName,
                lastName,
                pd != null ? nonNull(pd.email()) : "",
                pd != null ? nonNull(pd.phone()) : (userProfile != null ? nonNull(userProfile.getPhone()) : ""),
                pd != null ? nonNull(pd.location()) : (userProfile != null ? nonNull(userProfile.getLocation()) : ""),
                city,
                country,
                pd != null ? nonNull(pd.linkedinUrl()) : (userProfile != null ? nonNull(userProfile.getLinkedinUrl()) : ""),
                pd != null ? nonNull(pd.githubUrl()) : (userProfile != null ? nonNull(userProfile.getGithubUrl()) : ""),
                pd != null ? nonNull(pd.portfolioUrl()) : (userProfile != null ? nonNull(userProfile.getPortfolioUrl()) : ""),
                userProfile != null ? nonNull(userProfile.getHeadline()) : currentTitle,
                currentCompany,
                currentTitle,
                nonNull(applyProfile.yearsExperience()),
                nonNull(applyProfile.workAuthorization()),
                applyProfile.requiresSponsorship(),
                nonNull(applyProfile.noticePeriod()),
                nonNull(applyProfile.salaryExpectation()),
                applyProfile.willingToRelocate(),
                nonNull(applyProfile.remotePreference()),
                resume != null && resume.professionalSummary() != null ? resume.professionalSummary() : nonNull(master.professionalSummary()),
                nonNull(applyProfile.defaultCoverNote())
        );

        String resumeFilename = resume != null
                ? TextSanitizer.buildExportFileName(fullName, resume.companyName(), resume.jobTitle(), resume.title(), "pdf")
                : "";
        String clFilename = coverLetter != null
                ? TextSanitizer.buildExportFileName(fullName, coverLetter.companyName(), coverLetter.jobTitle(), coverLetter.title(), "pdf")
                : "";

        CoPilotDocumentsDto docs = new CoPilotDocumentsDto(
                resume != null ? resume.id() : null,
                resume != null ? resume.title() : "",
                resume != null ? "/api/v1/resumes/" + resume.id() + "/export/pdf" : null,
                resume != null ? "/api/v1/resumes/" + resume.id() + "/export/docx" : null,
                resumeFilename,
                coverLetter != null ? coverLetter.id() : null,
                coverLetter != null ? coverLetter.title() : "",
                coverLetter != null ? "/api/v1/cover-letters/" + coverLetter.id() + "/export/pdf" : null,
                coverLetter != null ? "/api/v1/cover-letters/" + coverLetter.id() + "/export/docx" : null,
                clFilename,
                formatCoverLetterPlainText(coverLetter)
        );

        return new CoPilotFillPayloadDto(candidate, docs, buildCustomAnswersMap(applyProfile, qaList));
    }

    private String formatCoverLetterPlainText(CoverLetterDto cl) {
        if (cl == null) return "";
        StringBuilder sb = new StringBuilder();
        if (cl.salutation() != null && !cl.salutation().isBlank()) sb.append(cl.salutation()).append("\n\n");
        if (cl.openingParagraph() != null && !cl.openingParagraph().isBlank()) sb.append(cl.openingParagraph()).append("\n\n");
        if (cl.bodyParagraphs() != null) {
            for (String p : cl.bodyParagraphs()) {
                if (p != null && !p.isBlank()) sb.append(p).append("\n\n");
            }
        }
        if (cl.closingParagraph() != null && !cl.closingParagraph().isBlank()) sb.append(cl.closingParagraph()).append("\n\n");
        if (cl.signOff() != null && !cl.signOff().isBlank()) sb.append(cl.signOff()).append("\n");
        if (cl.signatureName() != null && !cl.signatureName().isBlank()) sb.append(cl.signatureName());
        return sb.toString().trim();
    }

    private Map<String, String> buildCustomAnswersMap(AutoApplyProfileDto profile, List<ScreeningQuestionAnswerDto> qaList) {
        Map<String, String> map = new LinkedHashMap<>();
        if (profile != null && profile.customQaPairs() != null) {
            for (CustomQaPair pair : profile.customQaPairs()) {
                if (pair.question() != null && !pair.question().isBlank() && pair.answer() != null) {
                    map.put(pair.question().trim(), pair.answer());
                }
            }
        }
        if (qaList != null) {
            for (ScreeningQuestionAnswerDto item : qaList) {
                if (item.question() != null && !item.question().isBlank() && item.answer() != null) {
                    map.put(item.question().trim(), item.answer());
                }
            }
        }
        return map;
    }

    private Integer resolveAtsScore(AutoApplyApplication app, Long userId) {
        if (app.getGeneratedResumeId() == null) return null;
        return generatedResumeRepository.findByIdAndUserIdAndDeletedAtIsNull(app.getGeneratedResumeId(), userId)
                .map(GeneratedResume::getEstimatedAtsScore)
                .orElse(null);
    }

    private AutoApplyApplicationDto toApplicationDto(AutoApplyApplication a, Integer atsScore) {
        return new AutoApplyApplicationDto(
                a.getId(),
                a.getJobDescriptionId(),
                a.getGeneratedResumeId(),
                a.getCoverLetterId(),
                a.getSourceUrl(),
                a.getApplyUrl(),
                a.getAtsPlatform(),
                AtsPlatformDetector.describeCoPilotSupport(a.getAtsPlatform()),
                a.getCompanyName(),
                a.getJobTitle(),
                a.getJobLocation(),
                atsScore,
                a.getScrapeStatus(),
                a.getScrapeMessage(),
                a.getStatus(),
                parseFillPayload(a.getFillPayloadJson()),
                parseScreeningQa(a.getScreeningQaJson()),
                a.getFieldsDetectedCount(),
                a.getFieldsFilledCount(),
                a.getNotes(),
                a.getAppliedAt(),
                a.getCreatedAt(),
                a.getUpdatedAt()
        );
    }

    private AutoApplyProfileDto toProfileDto(AutoApplyProfile p) {
        List<CustomQaPair> pairs = jsonUtils.fromJson(p.getCustomQaJson(), new TypeReference<>() {}, List.of());
        return new AutoApplyProfileDto(
                p.getId(),
                nonNull(p.getWorkAuthorization()),
                p.isRequiresSponsorship(),
                nonNull(p.getNoticePeriod()),
                nonNull(p.getSalaryExpectation()),
                p.isWillingToRelocate(),
                nonNull(p.getRemotePreference()),
                nonNull(p.getYearsExperience()),
                nonNull(p.getCurrentCompany()),
                nonNull(p.getCurrentTitle()),
                nonNull(p.getCity()),
                nonNull(p.getCountry()),
                nonNull(p.getDefaultCoverNote()),
                pairs != null ? pairs : List.of()
        );
    }

    private AutoApplyProfileDto defaultProfileDto(Long userId) {
        String locCity = "";
        String title = "";
        UserProfile userProfile = userProfileRepository.findByUserId(userId).orElse(null);
        if (userProfile != null) {
            locCity = extractCityFromLocation(userProfile.getLocation());
            title = nonNull(userProfile.getHeadline());
        }
        return new AutoApplyProfileDto(
                null,
                "",
                false,
                "1 month",
                "",
                true,
                "Hybrid / Remote",
                "",
                "",
                title,
                locCity,
                "",
                "",
                List.of()
        );
    }

    private AutoApplyDefaultsContext toAiDefaults(AutoApplyProfileDto dto) {
        return new AutoApplyDefaultsContext(
                dto.workAuthorization(),
                dto.requiresSponsorship(),
                dto.noticePeriod(),
                dto.salaryExpectation(),
                dto.willingToRelocate(),
                dto.remotePreference(),
                dto.yearsExperience(),
                dto.currentCompany(),
                dto.currentTitle(),
                dto.city(),
                dto.country(),
                dto.defaultCoverNote()
        );
    }

    private CoPilotFillPayloadDto parseFillPayload(String json) {
        if (json == null || json.isBlank()) return null;
        return jsonUtils.fromJson(json, CoPilotFillPayloadDto.class);
    }

    private List<ScreeningQuestionAnswerDto> parseScreeningQa(String json) {
        return jsonUtils.fromJson(json, new TypeReference<>() {}, List.of());
    }

    private String normalizeUrlComparable(String raw) {
        if (raw == null || raw.isBlank()) return "";
        try {
            URI u = URI.create(raw.trim());
            String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            String path = u.getPath() == null ? "" : u.getPath().replaceAll("/+$", "");
            return host + path;
        } catch (Exception e) {
            return raw.trim().toLowerCase(Locale.ROOT);
        }
    }

    private String safeHost(String raw) {
        if (raw == null || raw.isBlank()) return "";
        try {
            URI u = URI.create(raw.trim());
            return u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
        } catch (Exception e) {
            return "";
        }
    }

    private String extractCityFromLocation(String loc) {
        if (loc == null || loc.isBlank()) return "";
        return loc.split(",")[0].trim();
    }

    private String extractCountryFromLocation(String loc) {
        if (loc == null || loc.isBlank() || !loc.contains(",")) return "";
        String[] parts = loc.split(",");
        return parts[parts.length - 1].trim();
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private String nonNull(String s) {
        return s == null ? "" : s;
    }
}
