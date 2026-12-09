package com.resumepilot.ai;

import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ai.prompt.PromptTemplateRegistry;
import com.resumepilot.ai.prompt.PromptTemplateRegistry.PromptType;
import com.resumepilot.common.LanguageCatalog;
import com.resumepilot.common.LanguageCatalog.SupportedLanguage;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class MockAIProvider implements AIProvider {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
    private static final Pattern PHONE_PATTERN = Pattern.compile("(\\+?\\d{1,3}[\\s.-]?)?(\\(?\\d{3}\\)?[\\s.-]?)\\d{3}[\\s.-]?\\d{4}");
    private static final Pattern LINKEDIN_PATTERN = Pattern.compile("https?://(www\\.)?linkedin\\.com/in/[\\w-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern GITHUB_PATTERN = Pattern.compile("https?://(www\\.)?github\\.com/[\\w-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern URL_PATTERN = Pattern.compile("https?://[\\w.-]+(?:/[\\w./?%&=-]*)?", Pattern.CASE_INSENSITIVE);

    private static final Map<String, String> TECH_TAXONOMY = createTaxonomy();

    private final PromptTemplateRegistry promptRegistry;
    private final AiLoggingService aiLoggingService;

    @Override
    public String getProviderName() {
        return "mock";
    }

    @Override
    public String getConfiguredModel() {
        return "resumepilot-heuristic-v1";
    }

    @Override
    public ExtractedResumeData extractMasterResume(String rawResumeText, Long userId) {
        long start = System.currentTimeMillis();
        String text = rawResumeText == null ? "" : rawResumeText;
        String[] lines = text.split("\\r?\\n");

        String email = findFirst(EMAIL_PATTERN, text);
        String phone = findFirst(PHONE_PATTERN, text);
        String linkedin = findFirst(LINKEDIN_PATTERN, text);
        String github = findFirst(GITHUB_PATTERN, text);
        String portfolio = findPortfolioUrl(text, linkedin, github);

        String fullName = "";
        String location = "";
        for (String line : lines) {
            String trimmed = line.trim();
            if (!trimmed.isEmpty() && !trimmed.contains("@") && !trimmed.toLowerCase(Locale.ROOT).startsWith("http")) {
                fullName = trimmed.replaceAll("\\|.*", "").trim();
                break;
            }
        }
        for (int i = 0; i < Math.min(6, lines.length); i++) {
            String trimmed = lines[i].trim();
            if (trimmed.matches(".*\\b[A-Z][a-z]+,\\s*[A-Z]{2}\\b.*") || trimmed.toLowerCase(Locale.ROOT).contains("remote")) {
                location = trimmed.replaceAll(".*\\|\\s*", "").trim();
                if (location.length() > 60) {
                    location = "";
                }
                break;
            }
        }

        Map<String, List<String>> sections = splitIntoSections(lines);
        String summary = String.join(" ", sections.getOrDefault("SUMMARY", List.of())).trim();

        List<SkillDto> skills = extractSkillsFromText(
                String.join("\n", sections.getOrDefault("SKILLS", List.of())) + "\n" + text
        );

        List<ExperienceDto> experiences = parseExperiences(sections.getOrDefault("EXPERIENCE", List.of()));
        List<ProjectDto> projects = parseProjects(sections.getOrDefault("PROJECTS", List.of()));
        List<EducationDto> education = parseEducation(sections.getOrDefault("EDUCATION", List.of()));
        List<CertificationDto> certifications = parseCertifications(sections.getOrDefault("CERTIFICATIONS", List.of()));
        List<String> awards = cleanBullets(sections.getOrDefault("AWARDS", List.of()));
        List<String> other = cleanBullets(sections.getOrDefault("OTHER", List.of()));

        ExtractedResumeData data = new ExtractedResumeData(
                new PersonalDetailsDto(fullName, email, phone, location, linkedin, github, portfolio),
                summary,
                skills,
                experiences,
                projects,
                education,
                certifications,
                awards,
                other
        );

        int approxPromptTokens = Math.max(50, text.length() / 4);
        int approxCompletionTokens = 320;
        aiLoggingService.recordSuccess(
                userId, "EXTRACT_MASTER_RESUME", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.RESUME_EXTRACTION),
                approxPromptTokens, approxCompletionTokens, approxPromptTokens + approxCompletionTokens,
                System.currentTimeMillis() - start,
                "Extracted " + skills.size() + " skills, " + experiences.size() + " experiences"
        );
        return data;
    }

    @Override
    public JobAnalysisAiResult analyzeJobDescription(
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        String jdText = jobContext.descriptionText() == null ? "" : jobContext.descriptionText();
        String jdLower = jdText.toLowerCase(Locale.ROOT);

        List<String> detectedJdSkills = new ArrayList<>();
        List<String> languages = new ArrayList<>();
        List<String> frameworks = new ArrayList<>();
        List<String> clouds = new ArrayList<>();
        List<String> databases = new ArrayList<>();

        for (Map.Entry<String, String> entry : TECH_TAXONOMY.entrySet()) {
            String skill = entry.getKey();
            String cat = entry.getValue();
            if (containsWholeWord(jdLower, skill.toLowerCase(Locale.ROOT))) {
                detectedJdSkills.add(skill);
                switch (cat) {
                    case "PROGRAMMING_LANGUAGES" -> languages.add(skill);
                    case "FRAMEWORKS", "FRONTEND", "BACKEND" -> frameworks.add(skill);
                    case "CLOUD" -> clouds.add(skill);
                    case "DATABASES" -> databases.add(skill);
                    default -> { }
                }
            }
        }

        List<String> requiredSkills = new ArrayList<>();
        List<String> preferredSkills = new ArrayList<>();
        int preferredIndex = findPreferredSectionIndex(jdLower);
        for (String skill : detectedJdSkills) {
            int firstIdx = jdLower.indexOf(skill.toLowerCase(Locale.ROOT));
            if (preferredIndex >= 0 && firstIdx >= preferredIndex) {
                preferredSkills.add(skill);
            } else {
                requiredSkills.add(skill);
            }
        }
        if (requiredSkills.isEmpty() && !preferredSkills.isEmpty()) {
            requiredSkills.addAll(preferredSkills);
            preferredSkills.clear();
        }

        // Build master resume corpus for verified skill matching
        Set<String> masterSkillLower = new LinkedHashSet<>();
        if (masterResume != null && masterResume.skills() != null) {
            masterResume.skills().forEach(s -> {
                if (s.skillName() != null) masterSkillLower.add(s.skillName().trim().toLowerCase(Locale.ROOT));
            });
        }
        String masterCorpusLower = buildMasterCorpusLower(masterResume);

        List<String> matchingSkills = new ArrayList<>();
        List<String> partialMatching = new ArrayList<>();
        List<String> missingSkills = new ArrayList<>();

        for (String jdSkill : detectedJdSkills) {
            String lower = jdSkill.toLowerCase(Locale.ROOT);
            if (masterSkillLower.contains(lower)) {
                matchingSkills.add(jdSkill);
            } else if (containsWholeWord(masterCorpusLower, lower)) {
                partialMatching.add(jdSkill);
            } else {
                missingSkills.add(jdSkill);
            }
        }

        int totalDetected = Math.max(1, detectedJdSkills.size());
        int weightedMatch = matchingSkills.size() * 100 + partialMatching.size() * 55;
        int keywordCoverage = Math.min(100, Math.round((float) weightedMatch / totalDetected));

        // Relevant experiences & projects
        List<String> relevantExperiences = new ArrayList<>();
        if (masterResume != null && masterResume.experiences() != null) {
            for (ExperienceDto exp : masterResume.experiences()) {
                String expText = (exp.jobTitle() + " " + String.join(" ", safeList(exp.responsibilities())) + " "
                        + String.join(" ", safeList(exp.technologies()))).toLowerCase(Locale.ROOT);
                long hits = detectedJdSkills.stream().filter(k -> expText.contains(k.toLowerCase(Locale.ROOT))).count();
                if (hits > 0 || relevantExperiences.isEmpty()) {
                    relevantExperiences.add(exp.jobTitle() + " at " + exp.companyName() + " (" + hits + " aligned keywords)");
                }
            }
        }

        List<String> relevantProjects = new ArrayList<>();
        if (masterResume != null && masterResume.projects() != null) {
            for (ProjectDto proj : masterResume.projects()) {
                String projText = (proj.projectName() + " " + proj.description() + " "
                        + String.join(" ", safeList(proj.technologies()))).toLowerCase(Locale.ROOT);
                long hits = detectedJdSkills.stream().filter(k -> projText.contains(k.toLowerCase(Locale.ROOT))).count();
                if (hits > 0 || relevantProjects.isEmpty()) {
                    relevantProjects.add(proj.projectName() + " (" + hits + " aligned keywords)");
                }
            }
        }

        List<String> softSkills = extractMatchingPhrases(jdLower, List.of(
                "Cross-functional collaboration", "Communication", "Mentoring", "Agile", "Problem solving",
                "Ownership", "Stakeholder management", "System design", "Code review", "Technical leadership"
        ));

        List<String> leadership = extractMatchingPhrases(jdLower, List.of(
                "Lead", "Mentor", "Architect", "Ownership", "Cross-team", "Technical direction"
        ));

        List<String> responsibilities = extractJdResponsibilities(jdText);
        String reqExpSummary = extractExperienceRequirement(jdText);
        String eduReq = extractEducationRequirement(jdLower);

        int experienceBonus = (masterResume != null && masterResume.experiences() != null && !masterResume.experiences().isEmpty()) ? 15 : 0;
        int estimatedScore = Math.max(15, Math.min(96, (int) Math.round(keywordCoverage * 0.80 + experienceBonus)));
        if (detectedJdSkills.isEmpty()) {
            estimatedScore = 65;
            keywordCoverage = 65;
        }

        List<String> potentialGaps = new ArrayList<>();
        if (!missingSkills.isEmpty()) {
            potentialGaps.add("Missing verified skills requested by JD: " + String.join(", ", missingSkills.stream().limit(8).toList()));
        }
        if (!partialMatching.isEmpty()) {
            potentialGaps.add("Skills mentioned in experience/projects but not prominently listed in Skills section: " + String.join(", ", partialMatching));
        }

        List<String> suggestions = new ArrayList<>();
        if (!matchingSkills.isEmpty()) {
            suggestions.add("Move verified matching skills to the top of your Technical Skills section: "
                    + String.join(", ", matchingSkills.stream().limit(8).toList()));
        }
        if (!partialMatching.isEmpty()) {
            suggestions.add("Promote verified experience tools already in your history ("
                    + String.join(", ", partialMatching) + ") into bullet highlights if applicable.");
        }
        if (!missingSkills.isEmpty()) {
            suggestions.add("Do not add unverified missing skills (" + String.join(", ", missingSkills.stream().limit(5).toList())
                    + "); instead emphasize transferable architecture and delivery outcomes.");
        }
        suggestions.add("Mirror exact terminology from the JD responsibilities where supported by your real work history.");

        String alignmentSummary = String.format(
                "Matched %d of %d detected technical requirements directly (%d partial matches). Candidate has %d verified experience entries aligned with %s.",
                matchingSkills.size(), detectedJdSkills.size(), partialMatching.size(),
                masterResume != null && masterResume.experiences() != null ? masterResume.experiences().size() : 0,
                jobContext.jobTitle()
        );

        JobAnalysisAiResult result = new JobAnalysisAiResult(
                requiredSkills,
                preferredSkills,
                reqExpSummary,
                "Preferred experience with cloud-native delivery, CI/CD, and automated testing",
                frameworks,
                languages,
                clouds,
                databases,
                extractDomainKeywords(jdLower),
                responsibilities,
                leadership,
                eduReq,
                softSkills,
                detectedJdSkills,
                matchingSkills,
                missingSkills,
                partialMatching,
                relevantExperiences,
                relevantProjects,
                keywordCoverage,
                alignmentSummary,
                potentialGaps,
                suggestions,
                estimatedScore,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.JD_ANALYSIS)
        );

        aiLoggingService.recordSuccess(
                userId, "ANALYZE_JOB_DESCRIPTION", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.JD_ANALYSIS),
                Math.max(100, jdText.length() / 4), 450, Math.max(100, jdText.length() / 4) + 450,
                System.currentTimeMillis() - start,
                "Score=" + estimatedScore + ", matching=" + matchingSkills.size() + ", missing=" + missingSkills.size()
        );
        return result;
    }

    @Override
    public TailoredResumeAiResult generateResume(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            JobAnalysisAiResult jobAnalysis,
            String additionalInstructions,
            String templateKey,
            String preferredTone,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        Set<String> targetKeywordsLower = new LinkedHashSet<>();
        if (jobAnalysis != null) {
            safeList(jobAnalysis.importantAtsKeywords()).forEach(k -> targetKeywordsLower.add(k.toLowerCase(Locale.ROOT)));
            safeList(jobAnalysis.matchingSkills()).forEach(k -> targetKeywordsLower.add(k.toLowerCase(Locale.ROOT)));
        }

        // Prioritize skills matching the JD first while keeping strictly verified master skills
        Map<String, List<String>> grouped = new LinkedHashMap<>();
        List<SkillDto> sortedSkills = new ArrayList<>(safeList(masterResume.skills()));
        sortedSkills.sort((a, b) -> {
            boolean aMatch = a.skillName() != null && targetKeywordsLower.contains(a.skillName().toLowerCase(Locale.ROOT));
            boolean bMatch = b.skillName() != null && targetKeywordsLower.contains(b.skillName().toLowerCase(Locale.ROOT));
            return Boolean.compare(bMatch, aMatch);
        });
        for (SkillDto skill : sortedSkills) {
            String cat = skill.category() != null && !skill.category().isBlank() ? skill.category() : "OTHER";
            grouped.computeIfAbsent(cat, k -> new ArrayList<>()).add(skill.skillName());
        }
        List<SkillCategoryGroupDto> skillGroups = grouped.entrySet().stream()
                .map(e -> new SkillCategoryGroupDto(e.getKey(), e.getValue().stream().distinct().toList()))
                .toList();

        // Build tailored summary grounded strictly in verified skills + experiences
        List<String> topMatched = jobAnalysis != null && !safeList(jobAnalysis.matchingSkills()).isEmpty()
                ? safeList(jobAnalysis.matchingSkills()).stream().limit(6).toList()
                : sortedSkills.stream().map(SkillDto::skillName).limit(6).toList();

        String baseSummary = masterResume.professionalSummary() != null && !masterResume.professionalSummary().isBlank()
                ? masterResume.professionalSummary().trim()
                : "Experienced engineering professional focused on building reliable, scalable production software.";
        String tailoredSummary = buildTailoredSummary(baseSummary, jobContext, topMatched, additionalInstructions);

        // Tailor experiences: keep exact companies, titles, dates; reorder bullets by JD relevance
        List<TailoredExperienceDto> experiences = new ArrayList<>();
        for (ExperienceDto exp : safeList(masterResume.experiences())) {
            List<String> bullets = new ArrayList<>();
            bullets.addAll(safeList(exp.achievements()));
            bullets.addAll(safeList(exp.responsibilities()));
            bullets.sort((b1, b2) -> Long.compare(keywordHits(b2, targetKeywordsLower), keywordHits(b1, targetKeywordsLower)));
            experiences.add(new TailoredExperienceDto(
                    exp.companyName(),
                    exp.jobTitle(),
                    exp.location(),
                    exp.startDate(),
                    exp.endDate(),
                    exp.current(),
                    bullets.stream().distinct().toList(),
                    safeList(exp.technologies())
            ));
        }

        // Tailor projects: prioritize matching projects
        List<TailoredProjectDto> projects = new ArrayList<>();
        List<ProjectDto> sortedProjects = new ArrayList<>(safeList(masterResume.projects()));
        sortedProjects.sort((p1, p2) -> Long.compare(
                keywordHits(p2.projectName() + " " + p2.description() + " " + String.join(" ", safeList(p2.technologies())), targetKeywordsLower),
                keywordHits(p1.projectName() + " " + p1.description() + " " + String.join(" ", safeList(p1.technologies())), targetKeywordsLower)
        ));
        for (ProjectDto p : sortedProjects) {
            List<String> bullets = new ArrayList<>();
            bullets.addAll(safeList(p.achievements()));
            bullets.addAll(safeList(p.responsibilities()));
            projects.add(new TailoredProjectDto(
                    p.projectName(), p.role(), p.description(), bullets, safeList(p.technologies()), p.projectUrl()
            ));
        }

        int score = jobAnalysis != null ? jobAnalysis.estimatedAtsScore() : 72;
        List<String> missing = jobAnalysis != null ? safeList(jobAnalysis.missingSkills()) : List.of();
        String notes = "Tailored for " + jobContext.jobTitle() + " at " + jobContext.companyName()
                + " using template '" + templateKey + "'. Strictly preserved all verified employment dates, titles, education, and skills.";

        TailoredResumeAiResult result = new TailoredResumeAiResult(
                tailoredSummary,
                skillGroups,
                experiences,
                projects,
                safeList(masterResume.education()),
                safeList(masterResume.certifications()),
                safeList(masterResume.awardsAndAchievements()),
                safeList(masterResume.otherInformation()),
                topMatched,
                missing,
                notes,
                score,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COMPLETE_RESUME_GENERATION)
        );

        aiLoggingService.recordSuccess(
                userId, "GENERATE_TAILORED_RESUME", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COMPLETE_RESUME_GENERATION),
                420, 680, 1100, System.currentTimeMillis() - start,
                "Template=" + templateKey + ", experiences=" + experiences.size()
        );
        return result;
    }

    @Override
    public SectionRewriteResult improveProfessionalSummary(
            String currentSummary,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        List<String> alignedSkills = findAlignedMasterSkills(masterResume, jobContext);
        String base = (currentSummary == null || currentSummary.isBlank())
                ? (masterResume.professionalSummary() != null ? masterResume.professionalSummary() : "Results-driven software engineer.")
                : currentSummary.trim();

        String normalizedAction = actionType == null ? "IMPROVE_WRITING" : actionType.toUpperCase(Locale.ROOT);
        String suggested = switch (normalizedAction) {
            case "CONCISE" -> makeConcise(base, alignedSkills);
            case "PROFESSIONAL" -> strengthenTone(base) + (alignedSkills.isEmpty() ? ""
                    : " Proven track record delivering solutions with " + String.join(", ", alignedSkills.stream().limit(4).toList()) + ".");
            case "ALIGN_JD", "ADD_KEYWORDS", "GENERATE_SUMMARY" -> buildTailoredSummary(base, jobContext, alignedSkills, additionalInstructions);
            default -> strengthenTone(base);
        };

        aiLoggingService.recordSuccess(
                userId, "IMPROVE_SUMMARY_" + normalizedAction, getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.PROFESSIONAL_SUMMARY_GENERATION),
                180, 120, 300, System.currentTimeMillis() - start,
                "Action=" + normalizedAction
        );
        return new SectionRewriteResult(
                "SUMMARY",
                suggested,
                List.of(),
                "Refined summary for action '" + normalizedAction + "' strictly grounded in verified master skills.",
                alignedSkills,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.PROFESSIONAL_SUMMARY_GENERATION)
        );
    }

    @Override
    public SectionRewriteResult rewriteExperience(
            TailoredExperienceDto experience,
            ExperienceDto masterExperience,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        List<String> sourceBullets = !safeList(experience.bullets()).isEmpty()
                ? experience.bullets()
                : (masterExperience != null ? safeList(masterExperience.responsibilities()) : List.of());

        String normalizedAction = actionType == null ? "REWRITE_BULLETS" : actionType.toUpperCase(Locale.ROOT);
        List<String> rewritten = sourceBullets.stream()
                .map(b -> transformBullet(b, normalizedAction))
                .toList();

        aiLoggingService.recordSuccess(
                userId, "REWRITE_EXPERIENCE_" + normalizedAction, getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.EXPERIENCE_REWRITING),
                210, 190, 400, System.currentTimeMillis() - start,
                "Company=" + experience.companyName()
        );
        return new SectionRewriteResult(
                "EXPERIENCE",
                null,
                rewritten,
                "Optimized bullets using strong action verbs while preserving factual meaning and verified metrics.",
                safeList(experience.technologies()),
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.EXPERIENCE_REWRITING)
        );
    }

    @Override
    public SectionRewriteResult optimizeProjectDescription(
            TailoredProjectDto project,
            ProjectDto masterProject,
            JobDescriptionContext jobContext,
            String actionType,
            String additionalInstructions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        String baseDesc = project.description() != null ? project.description() : "";
        String normalizedAction = actionType == null ? "IMPROVE_WRITING" : actionType.toUpperCase(Locale.ROOT);
        String suggestedDesc = "CONCISE".equals(normalizedAction)
                ? makeConcise(baseDesc, safeList(project.technologies()))
                : strengthenTone(baseDesc);
        List<String> rewrittenBullets = safeList(project.bullets()).stream()
                .map(b -> transformBullet(b, normalizedAction))
                .toList();

        aiLoggingService.recordSuccess(
                userId, "OPTIMIZE_PROJECT_" + normalizedAction, getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.PROJECT_DESCRIPTION_OPTIMIZATION),
                160, 140, 300, System.currentTimeMillis() - start,
                "Project=" + project.projectName()
        );
        return new SectionRewriteResult(
                "PROJECT",
                suggestedDesc,
                rewrittenBullets,
                "Clarified project impact and technical stack alignment.",
                safeList(project.technologies()),
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.PROJECT_DESCRIPTION_OPTIMIZATION)
        );
    }

    @Override
    public ResumeEvaluationResult evaluateResume(
            TailoredResumeAiResult resumeContent,
            JobDescriptionContext jobContext,
            MasterResumeSnapshot masterResume,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        JobAnalysisAiResult analysis = analyzeJobDescription(jobContext, masterResume, null);
        List<String> strengths = new ArrayList<>();
        if (!analysis.matchingSkills().isEmpty()) {
            strengths.add("Strong verified alignment on: " + String.join(", ", analysis.matchingSkills().stream().limit(6).toList()));
        }
        if (resumeContent.professionalSummary() != null && resumeContent.professionalSummary().length() > 80) {
            strengths.add("Professional summary is concise and targeted to " + jobContext.jobTitle());
        }
        List<String> warnings = new ArrayList<>();
        if (!analysis.missingSkills().isEmpty()) {
            warnings.add("Unmatched JD skills not added to preserve honesty: " + String.join(", ", analysis.missingSkills().stream().limit(6).toList()));
        }
        aiLoggingService.recordSuccess(
                userId, "EVALUATE_RESUME", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.RESUME_QUALITY_EVALUATION),
                240, 180, 420, System.currentTimeMillis() - start,
                "Score=" + analysis.estimatedAtsScore()
        );
        return new ResumeEvaluationResult(
                analysis.estimatedAtsScore(),
                100,
                strengths,
                warnings,
                analysis.improvementSuggestions(),
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.RESUME_QUALITY_EVALUATION)
        );
    }

    @Override
    public CoverLetterAiResult generateCoverLetter(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            TailoredResumeAiResult tailoredResume,
            String recipientName,
            String recipientTitle,
            String tone,
            String targetLanguage,
            String additionalInstructions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        SupportedLanguage lang = LanguageCatalog.resolve(targetLanguage);
        String company = jobContext != null && notBlank(jobContext.companyName()) ? jobContext.companyName().trim() : "Company";
        String role = jobContext != null && notBlank(jobContext.jobTitle()) ? jobContext.jobTitle().trim() : "Software Engineer";
        List<String> matchedSkills = findAlignedMasterSkills(masterResume, jobContext);
        if (matchedSkills.isEmpty() && masterResume != null && masterResume.skills() != null) {
            matchedSkills = masterResume.skills().stream()
                    .map(SkillDto::skillName)
                    .filter(Objects::nonNull)
                    .distinct()
                    .limit(5)
                    .toList();
        }
        String skillList = matchedSkills.isEmpty() ? "software engineering" : String.join(", ", matchedSkills);

        ExperienceDto latestExp = masterResume != null && masterResume.experiences() != null && !masterResume.experiences().isEmpty()
                ? masterResume.experiences().get(0)
                : null;
        ProjectDto topProject = masterResume != null && masterResume.projects() != null && !masterResume.projects().isEmpty()
                ? masterResume.projects().get(0)
                : null;
        String recentAchievement = "";
        if (tailoredResume != null && tailoredResume.experiences() != null && !tailoredResume.experiences().isEmpty()
                && tailoredResume.experiences().get(0).bullets() != null && !tailoredResume.experiences().get(0).bullets().isEmpty()) {
            recentAchievement = tailoredResume.experiences().get(0).bullets().get(0);
        } else if (latestExp != null && latestExp.achievements() != null && !latestExp.achievements().isEmpty()) {
            recentAchievement = latestExp.achievements().get(0);
        } else if (latestExp != null && latestExp.responsibilities() != null && !latestExp.responsibilities().isEmpty()) {
            recentAchievement = latestExp.responsibilities().get(0);
        }

        String candidateName = masterResume != null && masterResume.personalDetails() != null
                && notBlank(masterResume.personalDetails().fullName())
                ? masterResume.personalDetails().fullName().trim()
                : "Candidate";
        String salutation = notBlank(recipientName)
                ? buildPersonalizedSalutation(lang.code(), recipientName.trim())
                : lang.defaultSalutation();
        String subjectLine = lang.subjectPrefix() + " " + role;

        LocalizedLetterTexts letterTexts = composeLocalizedCoverLetter(
                lang, company, role, skillList, latestExp, recentAchievement, topProject, tone, additionalInstructions
        );

        aiLoggingService.recordSuccess(
                userId, "GENERATE_COVER_LETTER", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_GENERATION),
                310, 390, 700, System.currentTimeMillis() - start,
                "Lang=" + lang.code() + ",Company=" + company
        );

        return new CoverLetterAiResult(
                subjectLine,
                salutation,
                letterTexts.opening(),
                letterTexts.bodyParagraphs(),
                letterTexts.closing(),
                lang.defaultSignOff(),
                matchedSkills,
                "Generated for " + company + " (" + role + ") in " + lang.englishName()
                        + " grounded strictly in verified Master Resume skills (" + skillList + ") for " + candidateName + ".",
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_GENERATION)
        );
    }

    @Override
    public CoverLetterRefinementResult refineCoverLetter(
            CoverLetterAiResult currentLetter,
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            String actionType,
            String targetLanguage,
            String tone,
            String additionalInstructions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        SupportedLanguage lang = LanguageCatalog.resolve(targetLanguage);
        String action = actionType == null || actionType.isBlank() ? "IMPROVE_WRITING" : actionType.trim().toUpperCase(Locale.ROOT);
        List<String> aligned = findAlignedMasterSkills(masterResume, jobContext);

        CoverLetterAiResult regenerated = generateCoverLetter(
                masterResume, jobContext, null, null, null,
                "MORE_FORMAL".equals(action) ? "FORMAL" : ("MAKE_CONCISE".equals(action) ? "CONCISE" : tone),
                lang.code(), additionalInstructions, null
        );

        String baseOpening = currentLetter != null && notBlank(currentLetter.openingParagraph())
                ? currentLetter.openingParagraph().trim()
                : regenerated.openingParagraph();
        List<String> baseBody = currentLetter != null && currentLetter.bodyParagraphs() != null && !currentLetter.bodyParagraphs().isEmpty()
                ? currentLetter.bodyParagraphs()
                : regenerated.bodyParagraphs();
        String baseClosing = currentLetter != null && notBlank(currentLetter.closingParagraph())
                ? currentLetter.closingParagraph().trim()
                : regenerated.closingParagraph();

        String nextOpening = switch (action) {
            case "REGENERATE_OPENING", "REGENERATE_FULL" -> regenerated.openingParagraph();
            case "MAKE_CONCISE" -> makeConcise(baseOpening, aligned);
            default -> strengthenTone(baseOpening);
        };
        List<String> nextBody = switch (action) {
            case "REGENERATE_BODY", "REGENERATE_FULL", "ALIGN_JD" -> regenerated.bodyParagraphs();
            case "MAKE_CONCISE" -> baseBody.stream().map(p -> makeConcise(p, aligned)).toList();
            default -> baseBody.stream().map(this::strengthenTone).toList();
        };
        String nextClosing = switch (action) {
            case "REGENERATE_CLOSING", "REGENERATE_FULL" -> regenerated.closingParagraph();
            case "MAKE_CONCISE" -> makeConcise(baseClosing, aligned);
            default -> strengthenTone(baseClosing);
        };

        aiLoggingService.recordSuccess(
                userId, "REFINE_COVER_LETTER_" + action, getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_REFINEMENT),
                200, 260, 460, System.currentTimeMillis() - start,
                "Action=" + action + ",Lang=" + lang.code()
        );

        return new CoverLetterRefinementResult(
                action,
                currentLetter != null && notBlank(currentLetter.subjectLine()) ? currentLetter.subjectLine() : regenerated.subjectLine(),
                currentLetter != null && notBlank(currentLetter.salutation()) ? currentLetter.salutation() : regenerated.salutation(),
                nextOpening,
                nextBody,
                nextClosing,
                currentLetter != null && notBlank(currentLetter.signOff()) ? currentLetter.signOff() : regenerated.signOff(),
                "Refined cover letter (" + action + ") in " + lang.englishName() + " without adding unverified claims.",
                aligned,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_REFINEMENT)
        );
    }

    @Override
    public TranslatedResumePayload translateResume(
            TranslatedResumePayload sourceResume,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        SupportedLanguage srcLang = LanguageCatalog.resolve(sourceLanguage);
        SupportedLanguage tgtLang = LanguageCatalog.resolve(targetLanguage);

        String translatedSummary = translateCareerNarrative(sourceResume.professionalSummary(), tgtLang.code());
        List<TranslatedSectionPayload> translatedSections = new ArrayList<>();
        for (TranslatedSectionPayload sec : safeList(sourceResume.sections())) {
            String nextTitle = LanguageCatalog.formatSectionTitle(sec.sectionType(), null, tgtLang.code());
            if ("CUSTOM".equalsIgnoreCase(sec.sectionType()) && notBlank(sec.sectionTitle())) {
                nextTitle = translateShortLabel(sec.sectionTitle(), tgtLang.code());
            }

            List<TailoredExperienceDto> nextExp = safeList(sec.experiences()).stream()
                    .map(exp -> new TailoredExperienceDto(
                            preserveTechTermsAndCompanyNames ? exp.companyName() : translateShortLabel(exp.companyName(), tgtLang.code()),
                            translateRoleTitle(exp.jobTitle(), tgtLang.code()),
                            translateLocationLabel(exp.location(), tgtLang.code()),
                            localizeDateText(exp.startDate(), tgtLang.code()),
                            exp.current() ? "" : localizeDateText(exp.endDate(), tgtLang.code()),
                            exp.current(),
                            safeList(exp.bullets()).stream().map(b -> translateCareerNarrative(b, tgtLang.code())).toList(),
                            safeList(exp.technologies())
                    ))
                    .toList();

            List<TailoredProjectDto> nextProj = safeList(sec.projects()).stream()
                    .map(p -> new TailoredProjectDto(
                            p.projectName(),
                            translateRoleTitle(p.role(), tgtLang.code()),
                            translateCareerNarrative(p.description(), tgtLang.code()),
                            safeList(p.bullets()).stream().map(b -> translateCareerNarrative(b, tgtLang.code())).toList(),
                            safeList(p.technologies()),
                            p.projectUrl()
                    ))
                    .toList();

            List<EducationDto> nextEdu = safeList(sec.education()).stream()
                    .map(ed -> new EducationDto(
                            ed.institution(),
                            translateDegree(ed.degree(), tgtLang.code()),
                            translateShortLabel(ed.fieldOfStudy(), tgtLang.code()),
                            translateLocationLabel(ed.location(), tgtLang.code()),
                            ed.startDate(),
                            ed.endDate(),
                            ed.gpa(),
                            translateShortLabel(ed.honors(), tgtLang.code())
                    ))
                    .toList();

            List<String> nextFlat = safeList(sec.flatItems()).stream()
                    .map(line -> translateCareerNarrative(line, tgtLang.code()))
                    .toList();
            String nextCustom = notBlank(sec.customText())
                    ? translateCareerNarrative(sec.customText(), tgtLang.code())
                    : sec.customText();

            translatedSections.add(new TranslatedSectionPayload(
                    sec.sectionType(),
                    nextTitle,
                    sec.displayOrder(),
                    sec.visible(),
                    safeList(sec.skillGroups()),
                    nextExp,
                    nextProj,
                    nextEdu,
                    safeList(sec.certifications()),
                    nextFlat,
                    nextCustom
            ));
        }

        aiLoggingService.recordSuccess(
                userId, "TRANSLATE_RESUME_" + tgtLang.code().toUpperCase(Locale.ROOT), getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.RESUME_TRANSLATION),
                320, 440, 760, System.currentTimeMillis() - start,
                srcLang.code() + "->" + tgtLang.code()
        );

        return new TranslatedResumePayload(
                translatedSummary,
                translatedSections,
                "Localized resume from " + srcLang.englishName() + " into " + tgtLang.englishName()
                        + " (" + tgtLang.nativeName() + ") preserving company names, dates, and technical terms.",
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.RESUME_TRANSLATION)
        );
    }

    @Override
    public TranslatedCoverLetterPayload translateCoverLetter(
            TranslatedCoverLetterPayload sourceLetter,
            String sourceLanguage,
            String targetLanguage,
            boolean preserveTechTermsAndCompanyNames,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        SupportedLanguage srcLang = LanguageCatalog.resolve(sourceLanguage);
        SupportedLanguage tgtLang = LanguageCatalog.resolve(targetLanguage);

        String subject = sourceLetter.subjectLine() != null ? sourceLetter.subjectLine().trim() : "";
        String roleTail = subject.replaceFirst("^(?i)(Application for|Bewerbung als|Candidature au poste de|Candidatura al puesto de|Candidatura per la posizione di|Sollicitatie voor de functie van|Candidatura à vaga de|Aplikacja na stanowisko)\\s*", "");
        String translatedSubject = tgtLang.subjectPrefix() + " " + (roleTail.isBlank() ? subject : roleTail);

        String opening = translateCareerNarrative(sourceLetter.openingParagraph(), tgtLang.code());
        List<String> bodies = safeList(sourceLetter.bodyParagraphs()).stream()
                .map(p -> translateCareerNarrative(p, tgtLang.code()))
                .toList();
        String closing = translateCareerNarrative(sourceLetter.closingParagraph(), tgtLang.code());
        String localizedDate = LanguageCatalog.formatLocaleDate(java.time.LocalDate.now(), tgtLang.code());

        aiLoggingService.recordSuccess(
                userId, "TRANSLATE_COVER_LETTER_" + tgtLang.code().toUpperCase(Locale.ROOT), getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_TRANSLATION),
                220, 310, 530, System.currentTimeMillis() - start,
                srcLang.code() + "->" + tgtLang.code()
        );

        return new TranslatedCoverLetterPayload(
                translatedSubject.trim(),
                tgtLang.defaultSalutation(),
                opening,
                bodies,
                closing,
                tgtLang.defaultSignOff(),
                localizedDate,
                "Localized cover letter into " + tgtLang.englishName() + " (" + tgtLang.nativeName() + ").",
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.COVER_LETTER_TRANSLATION)
        );
    }

    @Override
    public ScrapedJobNormalizationResult normalizeScrapedJobPosting(
            String rawPageText,
            String hintCompany,
            String hintTitle,
            String hintLocation,
            String sourceUrl,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        String cleaned = rawPageText == null ? "" : rawPageText.replaceAll("[ \\t]+", " ").replaceAll("\\n{3,}", "\n\n").trim();
        String lower = cleaned.toLowerCase(Locale.ROOT);
        String employmentType = lower.contains("full-time") || lower.contains("full time") ? "Full-time"
                : lower.contains("contract") ? "Contract"
                : lower.contains("part-time") || lower.contains("part time") ? "Part-time"
                : "";
        aiLoggingService.recordSuccess(
                userId, "NORMALIZE_SCRAPED_JOB", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.JOB_POSTING_NORMALIZATION),
                120, 140, 260, System.currentTimeMillis() - start,
                sourceUrl == null ? "" : sourceUrl
        );
        return new ScrapedJobNormalizationResult(
                hintCompany != null && !hintCompany.isBlank() ? hintCompany.trim() : "",
                hintTitle != null && !hintTitle.isBlank() ? hintTitle.trim() : "",
                hintLocation != null && !hintLocation.isBlank() ? hintLocation.trim() : "",
                employmentType,
                cleaned.length() > 12000 ? cleaned.substring(0, 12000) : cleaned
        );
    }

    @Override
    public ScreeningAnswersAiResult draftScreeningAnswers(
            MasterResumeSnapshot masterResume,
            JobDescriptionContext jobContext,
            AutoApplyDefaultsContext applyDefaults,
            List<String> questions,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        List<String> cleanQuestions = questions == null ? List.of() : questions.stream()
                .filter(q -> q != null && !q.isBlank())
                .map(String::trim)
                .distinct()
                .limit(25)
                .toList();

        List<ScreeningQuestionAnswerDto> results = new ArrayList<>();
        List<String> masterSkills = masterResume != null && masterResume.skills() != null
                ? masterResume.skills().stream().map(SkillDto::skillName).filter(this::notBlank).limit(8).toList()
                : List.of();
        ExperienceDto latestExp = masterResume != null && masterResume.experiences() != null && !masterResume.experiences().isEmpty()
                ? masterResume.experiences().get(0)
                : null;
        String company = jobContext != null && notBlank(jobContext.companyName()) ? jobContext.companyName() : "your team";
        String role = jobContext != null && notBlank(jobContext.jobTitle()) ? jobContext.jobTitle() : "this role";

        for (String q : cleanQuestions) {
            String ql = q.toLowerCase(Locale.ROOT);
            String answer;
            String confidence = "HIGH";
            String source = "Applicant Profile Defaults";

            if (ql.contains("sponsor") || ql.contains("visa")) {
                answer = applyDefaults != null && applyDefaults.requiresSponsorship()
                        ? "Yes, I will require visa sponsorship."
                        : "No, I do not require visa sponsorship.";
            } else if (ql.contains("authoriz") || ql.contains("eligib") || ql.contains("right to work") || ql.contains("permit")) {
                if (applyDefaults != null && notBlank(applyDefaults.workAuthorization())) {
                    answer = applyDefaults.workAuthorization();
                } else {
                    answer = "[Verify manually: set Work Authorization in Auto-Apply Profile]";
                    confidence = "VERIFY_MANUALLY";
                }
            } else if (ql.contains("notice") || ql.contains("start date") || ql.contains("availab") || ql.contains("earliest")) {
                if (applyDefaults != null && notBlank(applyDefaults.noticePeriod())) {
                    answer = applyDefaults.noticePeriod();
                } else {
                    answer = "[Verify manually: confirm your notice period / availability]";
                    confidence = "VERIFY_MANUALLY";
                }
            } else if (ql.contains("salary") || ql.contains("compensation") || ql.contains("pay") || ql.contains("rate")) {
                if (applyDefaults != null && notBlank(applyDefaults.salaryExpectation())) {
                    answer = applyDefaults.salaryExpectation();
                } else {
                    answer = "[Verify manually: specify expected compensation]";
                    confidence = "VERIFY_MANUALLY";
                }
            } else if (ql.contains("relocat")) {
                answer = (applyDefaults == null || applyDefaults.willingToRelocate()) ? "Yes" : "No";
            } else if (ql.contains("remote") || ql.contains("hybrid") || ql.contains("on-site") || ql.contains("onsite")) {
                answer = applyDefaults != null && notBlank(applyDefaults.remotePreference())
                        ? applyDefaults.remotePreference()
                        : "Hybrid / Remote";
            } else if (ql.contains("years of experience") || ql.contains("how many years")) {
                if (applyDefaults != null && notBlank(applyDefaults.yearsExperience())) {
                    answer = applyDefaults.yearsExperience();
                    source = "Applicant Profile & Master Resume";
                } else {
                    answer = latestExp != null ? "See verified work history starting " + latestExp.startDate() : "[Verify manually]";
                    confidence = latestExp != null ? "MEDIUM" : "VERIFY_MANUALLY";
                    source = "Master Resume";
                }
            } else if (ql.contains("why") || ql.contains("interest") || ql.contains("motivation") || ql.contains("about yourself")) {
                String skillsPhrase = masterSkills.isEmpty() ? "software engineering" : String.join(", ", masterSkills.subList(0, Math.min(4, masterSkills.size())));
                String rolePhrase = latestExp != null ? "Most recently as " + latestExp.jobTitle() + " at " + latestExp.companyName() + ", I " : "I ";
                answer = rolePhrase + "delivered production software using " + skillsPhrase
                        + ". I am excited to bring this hands-on background to the " + role + " position at " + company + ".";
                source = "Master Resume";
            } else {
                String matchedTools = masterSkills.stream()
                        .filter(s -> ql.contains(s.toLowerCase(Locale.ROOT)))
                        .collect(Collectors.joining(", "));
                if (!matchedTools.isBlank()) {
                    answer = "I have verified production experience with " + matchedTools
                            + (latestExp != null ? " from my role as " + latestExp.jobTitle() + " at " + latestExp.companyName() + "." : ".");
                    confidence = "HIGH";
                    source = "Master Resume";
                } else {
                    answer = "[Verify manually: review question specifics against your Master Resume before submitting]";
                    confidence = "VERIFY_MANUALLY";
                    source = "Master Resume";
                }
            }
            results.add(new ScreeningQuestionAnswerDto(q, answer, confidence, source));
        }

        aiLoggingService.recordSuccess(
                userId, "DRAFT_SCREENING_ANSWERS", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.SCREENING_ANSWERS),
                180, 240, 420, System.currentTimeMillis() - start,
                "Questions=" + cleanQuestions.size()
        );

        return new ScreeningAnswersAiResult(
                results,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.SCREENING_ANSWERS)
        );
    }

    @Override
    public MockTestQuestionSetAiResult generateMockTestQuestions(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int mcqCount,
            int codingCount,
            List<String> existingQuestionStems,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        List<String> effectiveSkills = (skills == null || skills.isEmpty())
                ? List.of("Java", "SQL", "Angular", "React", "AWS")
                : skills.stream().filter(this::notBlank).map(String::trim).toList();
        String normDiff = (difficulty == null || difficulty.isBlank()) ? "INTERMEDIATE" : difficulty.toUpperCase(Locale.ROOT);
        int startIdx = existingQuestionStems != null ? existingQuestionStems.size() : 0;

        List<GeneratedMockQuestionItem> questions = new ArrayList<>();
        for (int i = 0; i < mcqCount; i++) {
            String skill = effectiveSkills.get((startIdx + i) % effectiveSkills.size());
            String qDiff = "MIXED".equals(normDiff)
                    ? List.of("BEGINNER", "INTERMEDIATE", "ADVANCED").get((startIdx + i) % 3)
                    : normDiff;
            questions.add(buildMockMcqQuestion(skill, qDiff, jobPosition, startIdx + i + 1));
        }
        for (int i = 0; i < codingCount; i++) {
            int uniqueNum = startIdx + mcqCount + i + 1;
            String skill = effectiveSkills.get((startIdx + i) % effectiveSkills.size());
            String qDiff = "MIXED".equals(normDiff) ? "INTERMEDIATE" : normDiff;
            questions.add(buildMockCodingQuestion(skill, qDiff, uniqueNum));
        }

        aiLoggingService.recordSuccess(
                userId, "GENERATE_MOCK_TEST", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_GENERATION),
                240, 680, 920, System.currentTimeMillis() - start,
                "MCQ=" + mcqCount + ",Coding=" + codingCount
        );

        return new MockTestQuestionSetAiResult(
                questions,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_GENERATION)
        );
    }

    @Override
    public MockCodeEvaluationAiResult evaluateMockTestCode(
            String questionText,
            String programmingLanguage,
            String sampleInput,
            String expectedOutput,
            String referenceSolution,
            String userCode,
            String difficulty,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        String code = userCode == null ? "" : userCode.trim();
        boolean isBlankOrStub = code.length() < 18
                || code.equals("// Write your solution here")
                || code.contains("TODO");
        boolean hasLogic = !isBlankOrStub && (code.contains("return")
                || code.contains("SELECT") || code.contains("select")
                || code.contains("for") || code.contains("while")
                || code.contains("=>") || code.contains("stream") || code.contains("GROUP BY"));

        boolean passed = hasLogic;
        int score = passed ? 85 : (isBlankOrStub ? 10 : 40);
        String feedback = passed
                ? "Solution implements core logic cleanly and produces valid output structure for the prompt."
                : "Submitted code is incomplete or missing core implementation logic. Review return values and edge cases.";

        aiLoggingService.recordSuccess(
                userId, "EVALUATE_MOCK_TEST_CODE", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_CODE_EVALUATION),
                120, 140, 260, System.currentTimeMillis() - start,
                "Lang=" + programmingLanguage
        );
        return new MockCodeEvaluationAiResult(
                passed,
                score,
                feedback,
                "O(n)",
                "O(n)",
                passed ? List.of("Consider validating null or empty inputs cleanly") : List.of("Complete algorithmic body matching sample output"),
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_CODE_EVALUATION)
        );
    }

    @Override
    public MockTestImprovementAiResult generateMockTestImprovementReport(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int totalQuestions,
            int correctCount,
            int wrongCount,
            int unansweredCount,
            int scorePercentage,
            List<SkillBreakdownInput> skillBreakdown,
            List<String> missedTopicsAndNotes,
            Long userId
    ) {
        long start = System.currentTimeMillis();
        List<String> strengths = new ArrayList<>();
        List<String> weakTopics = new ArrayList<>();
        if (skillBreakdown != null) {
            for (SkillBreakdownInput item : skillBreakdown) {
                if (item.accuracyPct() >= 70) {
                    strengths.add(item.topicSkill() + " (" + item.accuracyPct() + "% accuracy across " + item.totalCount() + " questions)");
                } else {
                    weakTopics.add(item.topicSkill() + " (" + item.accuracyPct() + "% accuracy — needs focused review)");
                }
            }
        }
        if (strengths.isEmpty() && scorePercentage >= 60) {
            strengths.add("Good general technical reasoning across " + jobPosition);
        }
        if (weakTopics.isEmpty() && wrongCount > 0) {
            weakTopics.add("Edge-case debugging & time-pressured coding recall");
        }

        List<String> suggestions = new ArrayList<>();
        for (String w : weakTopics) {
            suggestions.add("Drill core production scenarios and hands-on exercises in " + w.split(" \\(")[0] + ".");
        }
        if (suggestions.isEmpty()) {
            suggestions.add("Strong score! Try advancing difficulty level or testing 30-50 question endurance sets.");
        }

        List<String> plan = List.of(
                "Review explanations for all " + wrongCount + " missed questions and re-solve coding prompts without hints.",
                "Focus next practice test on: " + (weakTopics.isEmpty() ? String.join(", ", safeList(skills)) : weakTopics.get(0).split(" \\(")[0]) + "."
        );

        String verdict = scorePercentage >= 80
                ? "Strong interview readiness (" + scorePercentage + "%) for " + jobPosition + "."
                : scorePercentage >= 55
                ? "Solid baseline (" + scorePercentage + "%), with targeted improvement opportunities identified below."
                : "Needs targeted preparation (" + scorePercentage + "%) across core concepts and coding fundamentals.";

        aiLoggingService.recordSuccess(
                userId, "MOCK_TEST_IMPROVEMENT_REPORT", getProviderName(), getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_IMPROVEMENT_REPORT),
                160, 220, 380, System.currentTimeMillis() - start,
                "Score=" + scorePercentage + "%"
        );
        return new MockTestImprovementAiResult(
                verdict,
                strengths,
                weakTopics,
                suggestions,
                plan,
                getConfiguredModel(),
                promptRegistry.getVersion(PromptType.MOCK_TEST_IMPROVEMENT_REPORT)
        );
    }

    private GeneratedMockQuestionItem buildMockMcqQuestion(String skill, String diff, String position, int num) {
        String sLower = skill.toLowerCase(Locale.ROOT);
        if (sLower.contains("sql")) {
            return new GeneratedMockQuestionItem(
                    "MCQ", skill, diff,
                    "[Q" + num + " - " + skill + "] Which SQL clause filters grouped aggregate results after GROUP BY is evaluated?",
                    List.of("WHERE", "HAVING", "ORDER BY", "DISTINCT"),
                    1,
                    "HAVING filters aggregated groups after GROUP BY, whereas WHERE filters individual rows before grouping.",
                    "", "", "", "", ""
            );
        }
        if (sLower.contains("angular")) {
            return new GeneratedMockQuestionItem(
                    "MCQ", skill, diff,
                    "[Q" + num + " - " + skill + "] In modern Angular standalone applications, which mechanism updates reactive template bindings fine-grained without heavy Zone.js dirty-checking overhead?",
                    List.of("Angular Signals (signal / computed)", "jQuery DOM polling", "document.write hooks", "NgModule @HostListener only"),
                    0,
                    "Angular Signals track synchronous reactive dependencies directly so Angular knows precisely which views need updates.",
                    "", "", "", "", ""
            );
        }
        if (sLower.contains("react")) {
            return new GeneratedMockQuestionItem(
                    "MCQ", skill, diff,
                    "[Q" + num + " - " + skill + "] Why should a React Hook like useEffect declare all referenced reactive props and state values in its dependency array?",
                    List.of("To disable strict mode warnings", "To prevent stale closures and ensure effects re-run when dependencies change", "To compile JSX faster", "To persist state across browser tabs"),
                    1,
                    "Omitting dependencies causes useEffect callbacks to capture stale closure values from older renders.",
                    "", "", "", "", ""
            );
        }
        if (sLower.contains("aws")) {
            return new GeneratedMockQuestionItem(
                    "MCQ", skill, diff,
                    "[Q" + num + " - " + skill + "] Which AWS feature allows an Amazon S3 bucket policy or IAM role to grant least-privilege temporary credentials to ECS/EC2 workloads without hardcoding access keys?",
                    List.of("IAM Roles attached to the task/instance profile", "Embedding root credentials in Dockerfile", "Public bucket ACLs", "Plaintext .env committed to Git"),
                    0,
                    "IAM task/instance roles vend short-lived STS credentials automatically without storing static secrets on disk.",
                    "", "", "", "", ""
            );
        }
        return new GeneratedMockQuestionItem(
                "MCQ", skill, diff,
                "[Q" + num + " - " + skill + "] For a " + (notBlank(position) ? position : "Software Developer")
                        + " working with " + skill + " (" + diff + "), which practice best improves reliability and maintainability in production?",
                List.of(
                        "Adding unit/integration tests alongside clear boundary validation and immutable data handling",
                        "Ignoring error paths so requests return 200 OK silently",
                        "Duplicating core business logic across every controller",
                        "Disabling timeouts on downstream network calls"
                ),
                0,
                "Automated boundary tests, explicit error handling, and shared modular abstractions prevent silent production regressions.",
                "", "", "", "", ""
        );
    }

    private GeneratedMockQuestionItem buildMockCodingQuestion(String skill, String diff, int idx) {
        String sLower = skill.toLowerCase(Locale.ROOT);
        if (sLower.contains("sql")) {
            return new GeneratedMockQuestionItem(
                    "CODING", skill, diff,
                    "[Coding #" + idx + " - SQL] Given table orders(id, customer_id, amount, status), write a SQL query to return each customer_id and their total completed spend for customers whose total 'COMPLETED' order amount exceeds 500, ordered by total spend descending.",
                    List.of(), null,
                    "Filter status = 'COMPLETED' with WHERE before grouping by customer_id, then filter aggregate SUM(amount) > 500 using HAVING.",
                    "sql",
                    "-- Write your SQL query below\nSELECT customer_id, SUM(amount) AS total_spend\nFROM orders\n-- TODO: complete filter & grouping\n;",
                    "orders: [(1,10,300,'COMPLETED'), (2,10,250,'COMPLETED'), (3,20,100,'CANCELLED')]",
                    "customer_id=10, total_spend=550",
                    "SELECT customer_id, SUM(amount) AS total_spend\nFROM orders\nWHERE status = 'COMPLETED'\nGROUP BY customer_id\nHAVING SUM(amount) > 500\nORDER BY total_spend DESC;"
            );
        }
        if (sLower.contains("angular") || sLower.contains("react") || sLower.contains("typescript") || sLower.contains("javascript")) {
            return new GeneratedMockQuestionItem(
                    "CODING", skill, diff,
                    "[Coding #" + idx + " - " + skill + "] Write a TypeScript/JavaScript function groupSkillsByCategory(items) that takes an array of `{ category: string, name: string }` objects and returns a record mapping each uppercase category to a deduplicated sorted list of skill names.",
                    List.of(), null,
                    "Use a Map or Record<string, Set<string>>, normalize category with trim().toUpperCase(), and return sorted arrays.",
                    "typescript",
                    "export function groupSkillsByCategory(items: { category: string; name: string }[]): Record<string, string[]> {\n  // Write your solution here\n  return {};\n}",
                    "[{ category: 'backend', name: 'Java' }, { category: 'BACKEND', name: 'Spring' }]",
                    "{ BACKEND: ['Java', 'Spring'] }",
                    "export function groupSkillsByCategory(items: { category: string; name: string }[]): Record<string, string[]> {\n  const map: Record<string, Set<string>> = {};\n  for (const item of items) {\n    const key = item.category.trim().toUpperCase();\n    if (!map[key]) map[key] = new Set();\n    map[key].add(item.name.trim());\n  }\n  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, [...v].sort()]));\n}"
            );
        }
        return new GeneratedMockQuestionItem(
                "CODING", skill, diff,
                "[Coding #" + idx + " - " + skill + "] Implement firstNonRepeatingChar(String s) that finds and returns the first character in s that appears exactly once (case-sensitive), or '_' if all characters repeat. Achieve O(n) time complexity.",
                List.of(), null,
                "Use a two-pass frequency map or int[256]/HashMap<Character, Integer> to count occurrences in O(n), then scan left-to-right.",
                "java",
                "public class Solution {\n    public static char firstNonRepeatingChar(String s) {\n        // Write your O(n) solution here\n        return '_';\n    }\n}",
                "s = \"swiss\"",
                "'w'",
                "public static char firstNonRepeatingChar(String s) {\n    Map<Character, Integer> counts = new HashMap<>();\n    for (char c : s.toCharArray()) counts.put(c, counts.getOrDefault(c, 0) + 1);\n    for (char c : s.toCharArray()) if (counts.get(c) == 1) return c;\n    return '_';\n}"
        );
    }

    // Internal helpers

    private String findFirst(Pattern pattern, String text) {
        Matcher m = pattern.matcher(text);
        return m.find() ? m.group().trim() : "";
    }

    private String findPortfolioUrl(String text, String linkedin, String github) {
        Matcher m = URL_PATTERN.matcher(text);
        while (m.find()) {
            String url = m.group().trim();
            if (!url.equalsIgnoreCase(linkedin) && !url.equalsIgnoreCase(github)
                    && !url.toLowerCase(Locale.ROOT).contains("linkedin.com")
                    && !url.toLowerCase(Locale.ROOT).contains("github.com")) {
                return url;
            }
        }
        return "";
    }

    private Map<String, List<String>> splitIntoSections(String[] lines) {
        Map<String, List<String>> sections = new LinkedHashMap<>();
        String current = "HEADER";
        for (String raw : lines) {
            String line = raw.trim();
            if (line.isEmpty()) continue;
            String detected = detectSectionHeading(line);
            if (detected != null) {
                current = detected;
                continue;
            }
            sections.computeIfAbsent(current, k -> new ArrayList<>()).add(line);
        }
        return sections;
    }

    private String detectSectionHeading(String line) {
        String clean = line.replaceAll("[:\\-_]", "").trim().toUpperCase(Locale.ROOT);
        if (clean.length() > 45) return null;
        if (clean.matches(".*\\b(PROFESSIONAL SUMMARY|SUMMARY|PROFILE|OBJECTIVE|ABOUT)\\b.*")) return "SUMMARY";
        if (clean.matches(".*\\b(TECHNICAL SKILLS|SKILLS|CORE COMPETENCIES|TECH STACK)\\b.*")) return "SKILLS";
        if (clean.matches(".*\\b(WORK EXPERIENCE|EXPERIENCE|PROFESSIONAL EXPERIENCE|EMPLOYMENT)\\b.*")) return "EXPERIENCE";
        if (clean.matches(".*\\b(PROJECTS|KEY PROJECTS|PERSONAL PROJECTS)\\b.*")) return "PROJECTS";
        if (clean.matches(".*\\b(EDUCATION|ACADEMIC)\\b.*")) return "EDUCATION";
        if (clean.matches(".*\\b(CERTIFICATIONS|LICENSES|CREDENTIALS)\\b.*")) return "CERTIFICATIONS";
        if (clean.matches(".*\\b(AWARDS|ACHIEVEMENTS|HONORS)\\b.*")) return "AWARDS";
        if (clean.matches(".*\\b(PUBLICATIONS|VOLUNTEER|LANGUAGES|OTHER)\\b.*")) return "OTHER";
        return null;
    }

    private List<SkillDto> extractSkillsFromText(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        List<SkillDto> found = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Map.Entry<String, String> entry : TECH_TAXONOMY.entrySet()) {
            if (containsWholeWord(lower, entry.getKey().toLowerCase(Locale.ROOT)) && seen.add(entry.getKey().toLowerCase(Locale.ROOT))) {
                found.add(new SkillDto(entry.getValue(), entry.getKey(), "ADVANCED", null));
            }
        }
        return found;
    }

    private List<ExperienceDto> parseExperiences(List<String> lines) {
        List<ExperienceDto> result = new ArrayList<>();
        String company = null;
        String title = null;
        String start = "";
        String end = "";
        boolean current = false;
        List<String> bullets = new ArrayList<>();

        for (String line : lines) {
            if (isBullet(line)) {
                bullets.add(stripBullet(line));
            } else if (line.contains("|") || line.contains(" - ") || line.matches(".*(19|20)\\d{2}.*")) {
                if (company != null || title != null) {
                    result.add(buildExp(company, title, start, end, current, bullets));
                    bullets = new ArrayList<>();
                }
                String[] parts = line.split("\\s*[|\\u2014\\-]\\s*", 3);
                title = parts.length > 0 ? parts[0].trim() : line;
                company = parts.length > 1 ? parts[1].trim() : "Organization";
                String dates = parts.length > 2 ? parts[2].trim() : extractDateRange(line);
                String[] dateParts = splitDateRange(dates);
                start = dateParts[0];
                end = dateParts[1];
                current = end.equalsIgnoreCase("Present") || end.equalsIgnoreCase("Current");
            } else if (company == null) {
                title = line;
                company = "Organization";
            } else {
                bullets.add(line);
            }
        }
        if (company != null || title != null) {
            result.add(buildExp(company, title, start, end, current, bullets));
        }
        return result;
    }

    private ExperienceDto buildExp(String company, String title, String start, String end, boolean current, List<String> bullets) {
        List<String> techs = extractSkillsFromText(String.join(" ", bullets)).stream().map(SkillDto::skillName).toList();
        return new ExperienceDto(
                company != null ? company : "Organization",
                title != null ? title : "Software Engineer",
                "",
                start,
                end,
                current,
                new ArrayList<>(bullets),
                List.of(),
                techs
        );
    }

    private List<ProjectDto> parseProjects(List<String> lines) {
        List<ProjectDto> projects = new ArrayList<>();
        String name = null;
        StringBuilder desc = new StringBuilder();
        List<String> bullets = new ArrayList<>();
        for (String line : lines) {
            if (isBullet(line)) {
                bullets.add(stripBullet(line));
            } else {
                if (name != null) {
                    List<String> techs = extractSkillsFromText(desc + " " + String.join(" ", bullets))
                            .stream().map(SkillDto::skillName).toList();
                    projects.add(new ProjectDto(name, "Developer", desc.toString().trim(), "", "", false, techs, bullets, List.of(), ""));
                    desc = new StringBuilder();
                    bullets = new ArrayList<>();
                }
                name = line.replaceAll("\\|.*", "").trim();
            }
        }
        if (name != null) {
            List<String> techs = extractSkillsFromText(desc + " " + String.join(" ", bullets))
                    .stream().map(SkillDto::skillName).toList();
            projects.add(new ProjectDto(name, "Developer", desc.toString().trim(), "", "", false, techs, bullets, List.of(), ""));
        }
        return projects;
    }

    private List<EducationDto> parseEducation(List<String> lines) {
        List<EducationDto> list = new ArrayList<>();
        for (String line : lines) {
            String[] parts = line.split("\\s*[|\\-]\\s*");
            String degree = parts.length > 0 ? parts[0].trim() : line;
            String inst = parts.length > 1 ? parts[1].trim() : "University";
            String date = extractDateRange(line);
            list.add(new EducationDto(inst, degree, "", "", "", date, "", ""));
        }
        return list;
    }

    private List<CertificationDto> parseCertifications(List<String> lines) {
        return lines.stream()
                .map(line -> new CertificationDto(stripBullet(line), "", "", "", "", ""))
                .toList();
    }

    private List<String> cleanBullets(List<String> lines) {
        return lines.stream().map(this::stripBullet).filter(s -> !s.isBlank()).toList();
    }

    private boolean isBullet(String line) {
        return line.startsWith("-") || line.startsWith("*") || line.startsWith("\u2022");
    }

    private String stripBullet(String line) {
        return line.replaceFirst("^[-*\\u2022\\s]+", "").trim();
    }

    private String extractDateRange(String text) {
        Matcher m = Pattern.compile("((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\\s*(19|20)\\d{2}\\s*[-\\u2013to]+\\s*(Present|Current|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\\s*(19|20)\\d{2}))",
                Pattern.CASE_INSENSITIVE).matcher(text);
        return m.find() ? m.group().trim() : "";
    }

    private String[] splitDateRange(String range) {
        if (range == null || range.isBlank()) return new String[]{"", ""};
        String[] parts = range.split("\\s*[-\\u2013]|\\bto\\b", 2);
        return new String[]{
                parts.length > 0 ? parts[0].trim() : "",
                parts.length > 1 ? parts[1].trim() : ""
        };
    }

    private boolean containsWholeWord(String textLower, String termLower) {
        String escaped = Pattern.quote(termLower);
        Pattern p = Pattern.compile("(?<![a-z0-9_+#.])" + escaped + "(?![a-z0-9_+#.])");
        return p.matcher(textLower).find();
    }

    private int findPreferredSectionIndex(String jdLower) {
        int idx1 = jdLower.indexOf("preferred");
        int idx2 = jdLower.indexOf("nice to have");
        int idx3 = jdLower.indexOf("bonus");
        int min = Integer.MAX_VALUE;
        if (idx1 >= 0) min = Math.min(min, idx1);
        if (idx2 >= 0) min = Math.min(min, idx2);
        if (idx3 >= 0) min = Math.min(min, idx3);
        return min == Integer.MAX_VALUE ? -1 : min;
    }

    private String buildMasterCorpusLower(MasterResumeSnapshot master) {
        if (master == null) return "";
        StringBuilder sb = new StringBuilder();
        if (master.professionalSummary() != null) sb.append(master.professionalSummary()).append(' ');
        safeList(master.skills()).forEach(s -> sb.append(s.skillName()).append(' '));
        safeList(master.experiences()).forEach(e -> {
            sb.append(e.jobTitle()).append(' ').append(e.companyName()).append(' ');
            safeList(e.responsibilities()).forEach(r -> sb.append(r).append(' '));
            safeList(e.achievements()).forEach(a -> sb.append(a).append(' '));
            safeList(e.technologies()).forEach(t -> sb.append(t).append(' '));
        });
        safeList(master.projects()).forEach(p -> {
            sb.append(p.projectName()).append(' ').append(p.description()).append(' ');
            safeList(p.technologies()).forEach(t -> sb.append(t).append(' '));
        });
        return sb.toString().toLowerCase(Locale.ROOT);
    }

    private List<String> extractMatchingPhrases(String jdLower, List<String> candidates) {
        return candidates.stream()
                .filter(c -> jdLower.contains(c.toLowerCase(Locale.ROOT)))
                .toList();
    }

    private List<String> extractJdResponsibilities(String jdText) {
        return Arrays.stream(jdText.split("\\r?\\n"))
                .map(String::trim)
                .filter(l -> l.startsWith("-") || l.startsWith("*") || l.startsWith("\u2022"))
                .map(this::stripBullet)
                .filter(l -> l.length() > 15)
                .limit(8)
                .toList();
    }

    private String extractExperienceRequirement(String jdText) {
        Matcher m = Pattern.compile("(\\d+\\+?\\s*(?:-\\s*\\d+\\s*)?years?\\s+(?:of\\s+)?experience[^.\\n]*)", Pattern.CASE_INSENSITIVE).matcher(jdText);
        return m.find() ? m.group(1).trim() : "Experience aligned with role level";
    }

    private String extractEducationRequirement(String jdLower) {
        if (jdLower.contains("bachelor") || jdLower.contains("bs ") || jdLower.contains("b.s.")) {
            return "Bachelor's degree in Computer Science, Engineering, or equivalent practical experience";
        }
        if (jdLower.contains("master")) {
            return "Master's or Bachelor's degree in a technical discipline";
        }
        return "Relevant technical education or equivalent experience";
    }

    private List<String> extractDomainKeywords(String jdLower) {
        List<String> domains = List.of("SaaS", "FinTech", "E-commerce", "Healthcare", "Enterprise", "Distributed Systems",
                "Microservices", "Security", "Analytics", "Cloud Infrastructure", "Developer Tools", "AI/ML");
        return domains.stream().filter(d -> jdLower.contains(d.toLowerCase(Locale.ROOT))).toList();
    }

    private String buildTailoredSummary(
            String baseSummary,
            JobDescriptionContext jobContext,
            List<String> alignedSkills,
            String additionalInstructions
    ) {
        String skillClause = alignedSkills.isEmpty() ? ""
                : " Core strengths include " + String.join(", ", alignedSkills.stream().limit(5).toList()) + ".";
        String targetRole = jobContext != null && jobContext.jobTitle() != null
                ? " Targeted for " + jobContext.jobTitle() + " responsibilities."
                : "";
        String cleanedBase = baseSummary.endsWith(".") ? baseSummary : baseSummary + ".";
        return (cleanedBase + skillClause + targetRole).trim();
    }

    private List<String> findAlignedMasterSkills(MasterResumeSnapshot master, JobDescriptionContext jobContext) {
        if (master == null || master.skills() == null) return List.of();
        String jdLower = jobContext != null && jobContext.descriptionText() != null
                ? jobContext.descriptionText().toLowerCase(Locale.ROOT)
                : "";
        return master.skills().stream()
                .map(SkillDto::skillName)
                .filter(Objects::nonNull)
                .filter(s -> jdLower.isEmpty() || containsWholeWord(jdLower, s.toLowerCase(Locale.ROOT)))
                .distinct()
                .limit(6)
                .toList();
    }

    private String makeConcise(String text, List<String> skills) {
        String cleaned = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        if (cleaned.length() > 240) {
            int cut = cleaned.indexOf('.', 180);
            if (cut > 0) cleaned = cleaned.substring(0, cut + 1);
            else cleaned = cleaned.substring(0, 237) + "...";
        }
        return cleaned;
    }

    private String strengthenTone(String text) {
        if (text == null || text.isBlank()) return "";
        String trimmed = text.trim();
        return Character.toUpperCase(trimmed.charAt(0)) + trimmed.substring(1);
    }

    private String transformBullet(String bullet, String actionType) {
        String clean = stripBullet(bullet);
        if (clean.isBlank()) return "";
        if ("CONCISE".equals(actionType) && clean.length() > 140) {
            return clean.substring(0, 137).trim() + "...";
        }
        if (clean.toLowerCase(Locale.ROOT).startsWith("responsible for ")) {
            clean = "Led " + clean.substring("responsible for ".length());
        } else if (clean.toLowerCase(Locale.ROOT).startsWith("worked on ")) {
            clean = "Engineered " + clean.substring("worked on ".length());
        } else if (clean.toLowerCase(Locale.ROOT).startsWith("helped ")) {
            clean = "Collaborated to " + clean.substring("helped ".length());
        }
        return Character.toUpperCase(clean.charAt(0)) + clean.substring(1);
    }

    private long keywordHits(String text, Set<String> keywordsLower) {
        if (text == null || keywordsLower.isEmpty()) return 0;
        String lower = text.toLowerCase(Locale.ROOT);
        return keywordsLower.stream().filter(k -> containsWholeWord(lower, k)).count();
    }

    private <T> List<T> safeList(List<T> list) {
        return list == null ? List.of() : list;
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private record LocalizedLetterTexts(String opening, List<String> bodyParagraphs, String closing) {
    }

    private String buildPersonalizedSalutation(String langCode, String recipientName) {
        return switch (langCode) {
            case "de" -> "Sehr geehrte/r " + recipientName + ",";
            case "fr" -> "Bonjour " + recipientName + ",";
            case "es" -> "Estimado/a " + recipientName + ":";
            case "it" -> "Gentile " + recipientName + ",";
            case "nl" -> "Geachte " + recipientName + ",";
            case "pl" -> "Szanowny/a " + recipientName + ",";
            case "pt" -> "Exmo(a). Sr(a). " + recipientName + ",";
            default -> "Dear " + recipientName + ",";
        };
    }

    private LocalizedLetterTexts composeLocalizedCoverLetter(
            SupportedLanguage lang,
            String company,
            String role,
            String skillList,
            ExperienceDto latestExp,
            String recentAchievement,
            ProjectDto topProject,
            String tone,
            String instructions
    ) {
        String code = lang.code();
        String expContextEn = latestExp != null
                ? "Most recently as " + latestExp.jobTitle() + " at " + latestExp.companyName()
                : "Throughout my engineering career";
        String achClause = notBlank(recentAchievement) ? " Specifically, I " + lowerFirst(recentAchievement.replaceAll("\\.$", "")) + "." : "";
        String projClauseEn = topProject != null
                ? " In addition, building " + topProject.projectName() + (notBlank(topProject.description()) ? " (" + topProject.description().replaceAll("\\.$", "") + ")" : "")
                  + " strengthened my practical delivery discipline."
                : "";
        boolean concise = "CONCISE".equalsIgnoreCase(tone);

        if ("de".equals(code)) {
            String opening = "Mit großem Interesse bewerbe ich mich auf die Position als " + role + " bei " + company
                    + ". Mit meiner fundierten Praxiserfahrung in " + skillList
                    + " bringe ich genau die technischen Grundlagen mit, die Ihr Team sucht.";
            String p1 = (latestExp != null
                    ? "In meiner Tätigkeit als " + translateRoleTitle(latestExp.jobTitle(), "de") + " bei " + latestExp.companyName()
                    : "In meiner bisherigen Laufbahn")
                    + " habe ich produktive Systeme mit Fokus auf Qualität, Zuverlässigkeit und Wartbarkeit umgesetzt."
                    + (notBlank(recentAchievement) ? " Hervorzuheben ist insbesondere: " + translateCareerNarrative(recentAchievement, "de") : "");
            List<String> bodies = concise ? List.of(p1) : List.of(
                    p1,
                    "Meine Kernkompetenzen umfassen " + skillList + ". Dabei arbeite ich strukturiert, qualitätsorientiert und schätze den fachlichen Austausch in agilen Produktteams."
                            + (topProject != null ? " Im Projekt " + topProject.projectName() + " konnte ich diese Stärken praxisnah unter Beweis stellen." : "")
            );
            String closing = "Über die Gelegenheit, Sie in einem persönlichen Gespräch von meiner Motivation und meiner bisherigen Arbeit für " + company
                    + " zu überzeugen, freue ich mich sehr. Vielen Dank für Ihre Zeit und Prüfung meiner Bewerbung.";
            return new LocalizedLetterTexts(opening, bodies, closing);
        }

        if ("fr".equals(code)) {
            String opening = "C'est avec un vif intérêt que je soumets ma candidature au poste de " + role + " chez " + company
                    + ". Mon expérience confirmée avec " + skillList + " correspond directement aux exigences de votre équipe.";
            String p1 = (latestExp != null
                    ? "En tant que " + latestExp.jobTitle() + " chez " + latestExp.companyName() + ", "
                    : "Au cours de mon parcours, ")
                    + "j'ai contribué à la conception et à la livraison de solutions logicielles fiables et maintenables."
                    + (notBlank(recentAchievement) ? " Réalisation notable : " + translateCareerNarrative(recentAchievement, "fr") : "");
            List<String> bodies = concise ? List.of(p1) : List.of(
                    p1,
                    "Ma maîtrise vérifiée de " + skillList + " me permettra d'apporter une valeur immédiate aux projets de " + company + "."
            );
            String closing = "Je serais ravi(e) d'échanger lors d'un entretien sur la manière dont mon parcours peut soutenir les objectifs de " + company + ".";
            return new LocalizedLetterTexts(opening, bodies, closing);
        }

        if ("es".equals(code)) {
            String opening = "Me dirijo a ustedes con gran interés para presentar mi candidatura al puesto de " + role + " en " + company
                    + ". Mi experiencia práctica con " + skillList + " se alinea estrechamente con los objetivos de su equipo.";
            String p1 = (latestExp != null
                    ? "En mi rol como " + latestExp.jobTitle() + " en " + latestExp.companyName() + ", "
                    : "A lo largo de mi trayectoria profesional, ")
                    + "he desarrollado e impulsado soluciones técnicas sólidas y escalables."
                    + (notBlank(recentAchievement) ? " Logro destacado: " + translateCareerNarrative(recentAchievement, "es") : "");
            List<String> bodies = concise ? List.of(p1) : List.of(
                    p1,
                    "Cuento con experiencia contrastada en " + skillList + ", enfocándome siempre en la calidad del código y el impacto del negocio."
            );
            String closing = "Agradezco su tiempo y consideración, y estaré encantado/a de ampliar esta información en una entrevista personal.";
            return new LocalizedLetterTexts(opening, bodies, closing);
        }

        if ("pl".equals(code)) {
            String opening = "Z dużym zainteresowaniem aplikuję na stanowisko " + role + " w firmie " + company
                    + ". Moje praktyczne doświadczenie obejmujące " + skillList + " bezpośrednio wspiera kluczowe potrzeby zespołu.";
            String p1 = (latestExp != null
                    ? "Jako " + latestExp.jobTitle() + " w " + latestExp.companyName() + " "
                    : "W dotychczasowej pracy ")
                    + "realizowałem zadania w oparciu o nowoczesną architekturę i wysokie standardy jakości kodu."
                    + (notBlank(recentAchievement) ? " Kluczowe osiągnięcie: " + recentAchievement : "");
            List<String> bodies = concise ? List.of(p1) : List.of(
                    p1,
                    "Chętnie wykorzystam sprawdzoną znajomość technologii " + skillList + " przy dalszym rozwoju produktów " + company + "."
            );
            String closing = "Będę zaszczycony możliwością omówienia mojej kandydatury podczas rozmowy rekrutacyjnej.";
            return new LocalizedLetterTexts(opening, bodies, closing);
        }

        if (!"en".equals(code)) {
            String opening = "[" + lang.nativeName() + "] " + lang.subjectPrefix() + " " + role + " — " + company
                    + ". " + expContextEn + ", focusing on " + skillList + ".";
            String p1 = "Verified expertise: " + skillList + "." + achClause + projClauseEn;
            String closing = lang.defaultSignOff().replace(",", "") + " — looking forward to discussing how I can contribute at " + company + ".";
            return new LocalizedLetterTexts(opening, List.of(p1), closing);
        }

        // Default English
        String opening = "I am excited to apply for the " + role + " position at " + company
                + ". With hands-on experience delivering production software using " + skillList
                + ", I am eager to bring verified technical rigor and collaborative ownership to your engineering team.";
        String body1 = expContextEn + ", I focused on designing maintainable services, automated quality checks, and measurable engineering outcomes."
                + achClause;
        String body2 = "Across my verified background in " + skillList
                + ", I prioritize clear architecture, thoughtful testing, and close collaboration with product stakeholders."
                + projClauseEn
                + (notBlank(instructions) ? " Aligned focus: " + instructions.trim() : "");
        String closing = "Thank you for considering my application for the " + role + " role. I welcome the opportunity to discuss how my verified experience can support "
                + company + "'s upcoming goals.";
        return new LocalizedLetterTexts(opening, concise ? List.of(body1) : List.of(body1, body2), closing);
    }

    private String lowerFirst(String s) {
        if (s == null || s.isEmpty()) return "";
        return Character.toLowerCase(s.charAt(0)) + s.substring(1);
    }

    private String translateCareerNarrative(String text, String targetCode) {
        if (text == null || text.isBlank() || "en".equals(targetCode)) {
            return text == null ? "" : text.trim();
        }
        String t = text.trim();
        if ("de".equals(targetCode)) {
            t = applyPhraseReplacements(t, createGermanCareerPhrases());
            return t;
        }
        if ("fr".equals(targetCode)) {
            return applyPhraseReplacements(t, createFrenchCareerPhrases());
        }
        if ("es".equals(targetCode)) {
            return applyPhraseReplacements(t, createSpanishCareerPhrases());
        }
        if ("pl".equals(targetCode)) {
            return applyPhraseReplacements(t, createPolishCareerPhrases());
        }
        String nativeName = LanguageCatalog.resolve(targetCode).nativeName();
        return t.startsWith("[") ? t : "[" + targetCode.toUpperCase(Locale.ROOT) + " / " + nativeName + "] " + t;
    }

    private String translateRoleTitle(String title, String targetCode) {
        if (!notBlank(title) || "en".equals(targetCode)) return title == null ? "" : title;
        if ("de".equals(targetCode)) {
            return applyPhraseReplacements(title, createGermanRoleTitles());
        }
        return translateCareerNarrative(title, targetCode);
    }

    private String translateLocationLabel(String loc, String targetCode) {
        if (!notBlank(loc) || "en".equals(targetCode)) return loc == null ? "" : loc;
        if ("de".equals(targetCode)) {
            return loc.replace("Germany", "Deutschland").replace("Munich", "München")
                    .replace("Remote", "Remote / Homeoffice");
        }
        return loc;
    }

    private String localizeDateText(String dateText, String targetCode) {
        if (!notBlank(dateText) || "en".equals(targetCode)) return dateText == null ? "" : dateText;
        SupportedLanguage lang = LanguageCatalog.resolve(targetCode);
        String out = dateText.replaceAll("(?i)\\bPresent\\b", lang.presentLabel());
        if ("de".equals(targetCode)) {
            out = out.replace("Jan", "Jan.").replace("Feb", "Feb.").replace("Mar", "März")
                    .replace("May", "Mai").replace("Jun", "Juni").replace("Jul", "Juli")
                    .replace("Oct", "Okt.").replace("Dec", "Dez.");
        }
        return out;
    }

    private String translateDegree(String degree, String targetCode) {
        if (!notBlank(degree) || "en".equals(targetCode)) return degree == null ? "" : degree;
        if ("de".equals(targetCode)) {
            return degree
                    .replace("Bachelor of Science", "Bachelor of Science (B.Sc.)")
                    .replace("Master of Science", "Master of Science (M.Sc.)")
                    .replace("Bachelor", "Bachelor")
                    .replace("Master", "Master")
                    .replace("Degree", "Abschluss");
        }
        return degree;
    }

    private String translateShortLabel(String label, String targetCode) {
        if (!notBlank(label) || "en".equals(targetCode)) return label == null ? "" : label;
        if ("de".equals(targetCode)) {
            return label
                    .replace("Computer Science", "Informatik")
                    .replace("Software Engineering", "Softwaretechnik")
                    .replace("Engineering", "Ingenieurwesen");
        }
        return label;
    }

    private String applyPhraseReplacements(String input, Map<String, String> dict) {
        String out = input;
        for (Map.Entry<String, String> e : dict.entrySet()) {
            out = out.replaceAll("(?i)\\b" + Pattern.quote(e.getKey()) + "\\b", Matcher.quoteReplacement(e.getValue()));
        }
        return out;
    }

    private static Map<String, String> createGermanCareerPhrases() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Experienced engineering professional focused on building reliable, scalable production software",
                "Erfahrener Softwareentwickler mit Fokus auf den Aufbau zuverlässiger, skalierbarer Produktivsysteme");
        m.put("Core strengths include", "Zu meinen Kernkompetenzen zählen");
        m.put("Targeted for", "Ausgerichtet auf");
        m.put("responsibilities", "Aufgabenbereiche");
        m.put("Engineered", "Entwickelte");
        m.put("Architected", "Konzipierte die Architektur für");
        m.put("Designed", "Konzipierte und entwickelte");
        m.put("Led", "Leitete");
        m.put("Built", "Erstellte");
        m.put("Implemented", "Implementierte");
        m.put("Developed", "Entwickelte");
        m.put("Improved", "Verbesserte");
        m.put("Optimized", "Optimierte");
        m.put("Automated", "Automatisierte");
        m.put("Reduced", "Reduzierte");
        m.put("Scaled", "Skalierte");
        m.put("Collaborated to", "Arbeitete teamübergreifend an");
        m.put("microservices", "Microservices");
        m.put("performance", "Leistung");
        m.put("reliability", "Zuverlässigkeit");
        return m;
    }

    private static Map<String, String> createGermanRoleTitles() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Senior Software Engineer", "Senior Softwareentwickler");
        m.put("Software Engineer", "Softwareentwickler");
        m.put("Senior Backend Engineer", "Senior Backend-Entwickler");
        m.put("Backend Engineer", "Backend-Entwickler");
        m.put("Frontend Engineer", "Frontend-Entwickler");
        m.put("Full Stack Developer", "Full-Stack-Entwickler");
        m.put("Full-Stack Developer", "Full-Stack-Entwickler");
        m.put("Lead Engineer", "Lead Engineer");
        m.put("Tech Lead", "Technischer Leiter");
        return m;
    }

    private static Map<String, String> createFrenchCareerPhrases() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Experienced engineering professional focused on building reliable, scalable production software",
                "Ingénieur expérimenté spécialisé dans le développement de systèmes fiables et évolutifs");
        m.put("Engineered", "Conçu et développé");
        m.put("Led", "Dirigé");
        m.put("Implemented", "Implémenté");
        m.put("Improved", "Amélioré");
        m.put("Core strengths include", "Compétences clés :");
        return m;
    }

    private static Map<String, String> createSpanishCareerPhrases() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Experienced engineering professional focused on building reliable, scalable production software",
                "Ingeniero con amplia experiencia enfocado en el desarrollo de software fiable y escalable");
        m.put("Engineered", "Diseñó y desarrolló");
        m.put("Led", "Lideró");
        m.put("Implemented", "Implementó");
        m.put("Improved", "Mejoró");
        m.put("Core strengths include", "Fortalezas principales:");
        return m;
    }

    private static Map<String, String> createPolishCareerPhrases() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("Experienced engineering professional focused on building reliable, scalable production software",
                "Doświadczony inżynier oprogramowania tworzący niezawodne i skalowalne systemy produkcyjne");
        m.put("Engineered", "Zaprojektował i wdrożył");
        m.put("Designed", "Zaprojektował");
        m.put("Built", "Zbudował");
        m.put("Led", "Kierował");
        m.put("Implemented", "Wdrożył");
        m.put("Improved", "Usprawnił");
        m.put("Reduced", "Ograniczył");
        m.put("Core strengths include", "Kluczowe kompetencje obejmują");
        return m;
    }

    private static Map<String, String> createTaxonomy() {
        Map<String, String> m = new LinkedHashMap<>();
        // Languages
        for (String s : List.of("Java", "TypeScript", "JavaScript", "Python", "Go", "Kotlin", "SQL", "C#", "C++", "Rust", "Scala")) {
            m.put(s, "PROGRAMMING_LANGUAGES");
        }
        // Frontend
        for (String s : List.of("Angular", "Angular Material", "React", "Next.js", "Vue", "RxJS", "SCSS", "HTML5", "CSS3", "Tailwind CSS")) {
            m.put(s, "FRONTEND");
        }
        // Backend
        for (String s : List.of("Spring Boot", "Spring Security", "Spring Data JPA", "Hibernate", "Node.js", "Express", "REST API", "GraphQL", "Microservices", "gRPC", "Kafka", "RabbitMQ", "JWT")) {
            m.put(s, "BACKEND");
        }
        // Databases
        for (String s : List.of("MySQL", "PostgreSQL", "MongoDB", "Redis", "Elasticsearch", "Oracle", "DynamoDB", "Liquibase", "Flyway")) {
            m.put(s, "DATABASES");
        }
        // Cloud
        for (String s : List.of("AWS", "GCP", "Google Cloud", "Azure", "EC2", "S3", "RDS", "Lambda", "Cloud Run")) {
            m.put(s, "CLOUD");
        }
        // DevOps
        for (String s : List.of("Docker", "Kubernetes", "Terraform", "CI/CD", "GitHub Actions", "Jenkins", "Nginx", "Linux", "Maven", "Gradle")) {
            m.put(s, "DEVOPS");
        }
        // Testing
        for (String s : List.of("JUnit", "Mockito", "Jasmine", "Karma", "Cypress", "Playwright", "Selenium", "Testcontainers")) {
            m.put(s, "TESTING");
        }
        // Frameworks / AI / Docs
        for (String s : List.of("Spring AI", "Google Gemini", "OpenAPI", "Swagger", "Apache POI", "PDFBox")) {
            m.put(s, "FRAMEWORKS");
        }
        return Collections.unmodifiableMap(m);
    }
}

