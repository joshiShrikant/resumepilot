package com.resumepilot.ai;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.core.json.JsonReadFeature;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.deser.std.StdDeserializer;
import com.fasterxml.jackson.databind.module.SimpleModule;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.exception.AiProviderException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Component
public class AiResponseValidator {

    private final ObjectMapper objectMapper;
    private final ObjectMapper lenientAiMapper;

    public AiResponseValidator(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        SimpleModule module = new SimpleModule();
        module.addDeserializer(String.class, new CoercingStringDeserializer());
        this.lenientAiMapper = objectMapper.copy()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
                .configure(DeserializationFeature.ACCEPT_SINGLE_VALUE_AS_ARRAY, true)
                .configure(JsonReadFeature.ALLOW_UNESCAPED_CONTROL_CHARS.mappedFeature(), true)
                .registerModule(module);
    }

    public <T> T parseJsonSafely(String rawResponse, Class<T> targetClass, String operationName) {
        if (rawResponse == null || rawResponse.isBlank()) {
            throw new AiProviderException(HttpStatus.BAD_GATEWAY, "AI_EMPTY_RESPONSE",
                    "AI provider returned an empty response for " + operationName);
        }
        String cleaned = stripMarkdownFences(rawResponse);
        try {
            return lenientAiMapper.readValue(cleaned, targetClass);
        } catch (JsonProcessingException initialEx) {
            String extracted = extractBalancedJsonObject(cleaned);
            if (extracted != null) {
                try {
                    return lenientAiMapper.readValue(extracted, targetClass);
                } catch (JsonProcessingException ignored) {
                    // Fall through to structured error
                }
            }
            log.warn("Malformed AI JSON for {}: {}", operationName, initialEx.getMessage());
            throw new AiProviderException(HttpStatus.BAD_GATEWAY, "AI_INVALID_JSON",
                    "AI returned malformed JSON for " + operationName + ". Please retry.");
        }
    }

    public JsonNode parseTreeSafely(String rawResponse, String operationName) {
        String cleaned = stripMarkdownFences(rawResponse);
        try {
            return objectMapper.readTree(cleaned);
        } catch (JsonProcessingException e) {
            String extracted = extractBalancedJsonObject(cleaned);
            if (extracted != null) {
                try {
                    return objectMapper.readTree(extracted);
                } catch (JsonProcessingException ignored) {
                }
            }
            throw new AiProviderException(HttpStatus.BAD_GATEWAY, "AI_INVALID_JSON",
                    "AI returned unreadable JSON for " + operationName);
        }
    }

    /**
     * Enforces the critical truthfulness rule on generated resumes:
     * ensures companies, job titles, dates, education, and certifications match verified Master Resume records.
     */
    public TailoredResumeAiResult enforceFactualIntegrity(
            TailoredResumeAiResult candidate,
            MasterResumeSnapshot master
    ) {
        if (candidate == null) {
            throw new AiProviderException(HttpStatus.BAD_GATEWAY, "AI_INVALID_PAYLOAD",
                    "Generated resume payload was null");
        }

        List<ExperienceDto> masterExperiences = safeList(master.experiences());
        Set<Integer> matchedMasterExpIndices = new HashSet<>();
        List<TailoredExperienceDto> verifiedExperiences = new ArrayList<>();

        if (candidate.experiences() != null) {
            for (TailoredExperienceDto exp : candidate.experiences()) {
                int matchedIdx = findMatchingMasterExpIndex(exp, masterExperiences, matchedMasterExpIndices);
                if (matchedIdx >= 0) {
                    matchedMasterExpIndices.add(matchedIdx);
                    ExperienceDto matchedMaster = masterExperiences.get(matchedIdx);
                    List<String> bullets = safeList(exp.bullets()).stream()
                            .filter(b -> b != null && !b.isBlank())
                            .distinct()
                            .toList();
                    if (bullets.isEmpty()) {
                        bullets = extractDefaultBullets(matchedMaster);
                    }
                    verifiedExperiences.add(new TailoredExperienceDto(
                            matchedMaster.companyName(),
                            matchedMaster.jobTitle(),
                            matchedMaster.location(),
                            matchedMaster.startDate(),
                            matchedMaster.endDate(),
                            matchedMaster.current(),
                            bullets,
                            matchedMaster.technologies() != null && !matchedMaster.technologies().isEmpty()
                                    ? matchedMaster.technologies()
                                    : safeList(exp.technologies())
                    ));
                }
            }
        }

        // CRITICAL: Guarantee 100% of Master Resume experiences are preserved in the tailored resume
        for (int i = 0; i < masterExperiences.size(); i++) {
            if (!matchedMasterExpIndices.contains(i)) {
                ExperienceDto m = masterExperiences.get(i);
                verifiedExperiences.add(new TailoredExperienceDto(
                        m.companyName(),
                        m.jobTitle(),
                        m.location(),
                        m.startDate(),
                        m.endDate(),
                        m.current(),
                        extractDefaultBullets(m),
                        safeList(m.technologies())
                ));
            }
        }

        // Preserve verified education and certifications directly from master resume
        List<EducationDto> verifiedEducation = safeList(master.education());
        List<CertificationDto> verifiedCertifications = safeList(master.certifications());

        // Process projects: preserve all master projects, incorporating AI tailored descriptions/bullets where available
        List<ProjectDto> masterProjects = safeList(master.projects());
        Set<Integer> matchedProjectIndices = new HashSet<>();
        List<TailoredProjectDto> verifiedProjects = new ArrayList<>();
        if (candidate.projects() != null) {
            for (TailoredProjectDto p : candidate.projects()) {
                int pIdx = findMatchingMasterProjectIndex(p, masterProjects, matchedProjectIndices);
                if (pIdx >= 0) {
                    matchedProjectIndices.add(pIdx);
                    ProjectDto mp = masterProjects.get(pIdx);
                    List<String> bullets = safeList(p.bullets()).stream().filter(b -> b != null && !b.isBlank()).distinct().toList();
                    if (bullets.isEmpty()) {
                        bullets = extractDefaultProjectBullets(mp);
                    }
                    verifiedProjects.add(new TailoredProjectDto(
                            mp.projectName(),
                            fallback(p.role(), mp.role()),
                            fallback(p.description(), mp.description()),
                            bullets,
                            mp.technologies() != null && !mp.technologies().isEmpty() ? mp.technologies() : safeList(p.technologies()),
                            mp.projectUrl()
                    ));
                }
            }
        }
        for (int i = 0; i < masterProjects.size(); i++) {
            if (!matchedProjectIndices.contains(i)) {
                ProjectDto mp = masterProjects.get(i);
                verifiedProjects.add(new TailoredProjectDto(
                        mp.projectName(),
                        mp.role(),
                        mp.description(),
                        extractDefaultProjectBullets(mp),
                        safeList(mp.technologies()),
                        mp.projectUrl()
                ));
            }
        }

        // Skills: Ensure ALL verified master skills are categorized and pulled into the resume
        Set<String> verifiedSkillLower = master.skills() == null ? Set.of() :
                master.skills().stream()
                        .map(SkillDto::skillName)
                        .filter(Objects::nonNull)
                        .map(s -> s.trim().toLowerCase(Locale.ROOT))
                        .collect(Collectors.toSet());

        Map<String, List<String>> groupMap = new LinkedHashMap<>();
        Set<String> includedSkillLower = new HashSet<>();

        if (candidate.skillGroups() != null) {
            for (SkillCategoryGroupDto group : candidate.skillGroups()) {
                String cat = group.category() != null && !group.category().isBlank() ? group.category().toUpperCase(Locale.ROOT) : "OTHER";
                List<String> validSkills = safeList(group.skills()).stream()
                        .filter(Objects::nonNull)
                        .map(String::trim)
                        .filter(s -> !s.isBlank())
                        .filter(s -> verifiedSkillLower.isEmpty() || verifiedSkillLower.contains(s.toLowerCase(Locale.ROOT)))
                        .distinct()
                        .toList();
                if (!validSkills.isEmpty()) {
                    groupMap.computeIfAbsent(cat, k -> new ArrayList<>()).addAll(validSkills);
                    validSkills.forEach(s -> includedSkillLower.add(s.toLowerCase(Locale.ROOT)));
                }
            }
        }

        // Pull any master skills that were omitted by the AI into their respective categories
        if (master.skills() != null) {
            for (SkillDto sk : master.skills()) {
                if (sk.skillName() == null || sk.skillName().isBlank()) continue;
                String name = sk.skillName().trim();
                if (!includedSkillLower.contains(name.toLowerCase(Locale.ROOT))) {
                    String cat = sk.category() != null && !sk.category().isBlank() ? sk.category().toUpperCase(Locale.ROOT) : "OTHER";
                    groupMap.computeIfAbsent(cat, k -> new ArrayList<>()).add(name);
                    includedSkillLower.add(name.toLowerCase(Locale.ROOT));
                }
            }
        }

        List<SkillCategoryGroupDto> verifiedSkillGroups = groupMap.entrySet().stream()
                .map(e -> new SkillCategoryGroupDto(e.getKey(), e.getValue().stream().distinct().toList()))
                .toList();

        int clampedScore = Math.max(0, Math.min(100, candidate.estimatedAtsScore()));

        return new TailoredResumeAiResult(
                candidate.professionalSummary() != null && !candidate.professionalSummary().isBlank()
                        ? candidate.professionalSummary()
                        : master.professionalSummary(),
                verifiedSkillGroups,
                verifiedExperiences,
                verifiedProjects,
                verifiedEducation,
                verifiedCertifications,
                master.awardsAndAchievements() != null && !master.awardsAndAchievements().isEmpty()
                        ? master.awardsAndAchievements()
                        : safeList(candidate.awardsAndAchievements()),
                master.otherInformation() != null && !master.otherInformation().isEmpty()
                        ? master.otherInformation()
                        : safeList(candidate.otherInformation()),
                safeList(candidate.prioritizedKeywordsUsed()),
                safeList(candidate.unaddressedMissingSkills()),
                candidate.tailoringNotes(),
                clampedScore,
                candidate.modelUsed(),
                candidate.promptVersion()
        );
    }

    /**
     * Preserves immutable factual anchors during resume translation (company names, dates, URLs,
     * GPA, credential IDs, technologies, and section visibility/order).
     */
    public TranslatedResumePayload enforceTranslationIntegrity(
            TranslatedResumePayload source,
            TranslatedResumePayload translated,
            boolean preserveCompanyAndTech
    ) {
        if (source == null || translated == null) {
            return source;
        }
        List<TranslatedSectionPayload> srcSections = safeList(source.sections());
        List<TranslatedSectionPayload> trSections = safeList(translated.sections());
        List<TranslatedSectionPayload> merged = new ArrayList<>();

        for (int i = 0; i < srcSections.size(); i++) {
            TranslatedSectionPayload srcSec = srcSections.get(i);
            TranslatedSectionPayload trSec = i < trSections.size() ? trSections.get(i) : null;
            if (trSec == null) {
                merged.add(srcSec);
                continue;
            }
            String title = trSec.sectionTitle() != null && !trSec.sectionTitle().isBlank()
                    ? trSec.sectionTitle()
                    : srcSec.sectionTitle();

            List<TailoredExperienceDto> mergedExp = mergeTranslatedExperiences(
                    safeList(srcSec.experiences()), safeList(trSec.experiences()), preserveCompanyAndTech);
            List<TailoredProjectDto> mergedProj = mergeTranslatedProjects(
                    safeList(srcSec.projects()), safeList(trSec.projects()), preserveCompanyAndTech);
            List<EducationDto> mergedEdu = mergeTranslatedEducation(
                    safeList(srcSec.education()), safeList(trSec.education()), preserveCompanyAndTech);
            List<CertificationDto> mergedCerts = srcSec.certifications();
            List<SkillCategoryGroupDto> mergedSkills = mergeTranslatedSkillGroups(
                    safeList(srcSec.skillGroups()), safeList(trSec.skillGroups()), preserveCompanyAndTech);
            List<String> mergedFlat = !safeList(trSec.flatItems()).isEmpty() ? trSec.flatItems() : srcSec.flatItems();
            String mergedCustomText = trSec.customText() != null && !trSec.customText().isBlank()
                    ? trSec.customText()
                    : srcSec.customText();

            merged.add(new TranslatedSectionPayload(
                    srcSec.sectionType(),
                    title,
                    srcSec.displayOrder(),
                    srcSec.visible(),
                    mergedSkills,
                    mergedExp,
                    mergedProj,
                    mergedEdu,
                    mergedCerts,
                    mergedFlat,
                    mergedCustomText
            ));
        }

        return new TranslatedResumePayload(
                translated.professionalSummary() != null && !translated.professionalSummary().isBlank()
                        ? translated.professionalSummary()
                        : source.professionalSummary(),
                merged,
                translated.translationNotes(),
                translated.modelUsed(),
                translated.promptVersion()
        );
    }

    private List<SkillCategoryGroupDto> mergeTranslatedSkillGroups(
            List<SkillCategoryGroupDto> src,
            List<SkillCategoryGroupDto> tr,
            boolean preserveTech
    ) {
        List<SkillCategoryGroupDto> out = new ArrayList<>();
        for (int i = 0; i < src.size(); i++) {
            SkillCategoryGroupDto s = src.get(i);
            SkillCategoryGroupDto t = i < tr.size() ? tr.get(i) : null;
            String category = s.category();
            if (t != null && t.category() != null && !t.category().isBlank() && isKnownStandardCategory(s.category())) {
                category = s.category();
            } else if (t != null && t.category() != null && !t.category().isBlank()) {
                category = t.category();
            }
            List<String> skills = (preserveTech || t == null || safeList(t.skills()).isEmpty())
                    ? safeList(s.skills())
                    : safeList(t.skills());
            out.add(new SkillCategoryGroupDto(category, skills));
        }
        return out;
    }

    private boolean isKnownStandardCategory(String category) {
        if (category == null) return false;
        return Set.of(
                "PROGRAMMING_LANGUAGES", "FRONTEND", "BACKEND", "DATABASES",
                "CLOUD", "DEVOPS", "TESTING", "FRAMEWORKS", "OTHER"
        ).contains(category.trim().toUpperCase(Locale.ROOT));
    }

    private List<TailoredExperienceDto> mergeTranslatedExperiences(
            List<TailoredExperienceDto> src,
            List<TailoredExperienceDto> tr,
            boolean preserveCompanyAndTech
    ) {
        List<TailoredExperienceDto> out = new ArrayList<>();
        for (int i = 0; i < src.size(); i++) {
            TailoredExperienceDto s = src.get(i);
            TailoredExperienceDto t = i < tr.size() ? tr.get(i) : null;
            if (t == null) {
                out.add(s);
                continue;
            }
            out.add(new TailoredExperienceDto(
                    preserveCompanyAndTech ? s.companyName() : fallback(t.companyName(), s.companyName()),
                    fallback(t.jobTitle(), s.jobTitle()),
                    fallback(t.location(), s.location()),
                    s.startDate(),
                    s.endDate(),
                    s.current(),
                    !safeList(t.bullets()).isEmpty() ? t.bullets() : s.bullets(),
                    preserveCompanyAndTech ? safeList(s.technologies()) : (!safeList(t.technologies()).isEmpty() ? t.technologies() : s.technologies())
            ));
        }
        return out;
    }

    private List<TailoredProjectDto> mergeTranslatedProjects(
            List<TailoredProjectDto> src,
            List<TailoredProjectDto> tr,
            boolean preserveTech
    ) {
        List<TailoredProjectDto> out = new ArrayList<>();
        for (int i = 0; i < src.size(); i++) {
            TailoredProjectDto s = src.get(i);
            TailoredProjectDto t = i < tr.size() ? tr.get(i) : null;
            if (t == null) {
                out.add(s);
                continue;
            }
            out.add(new TailoredProjectDto(
                    s.projectName(),
                    fallback(t.role(), s.role()),
                    fallback(t.description(), s.description()),
                    !safeList(t.bullets()).isEmpty() ? t.bullets() : s.bullets(),
                    preserveTech ? safeList(s.technologies()) : (!safeList(t.technologies()).isEmpty() ? t.technologies() : s.technologies()),
                    s.projectUrl()
            ));
        }
        return out;
    }

    private List<EducationDto> mergeTranslatedEducation(
            List<EducationDto> src,
            List<EducationDto> tr,
            boolean preserveCompany
    ) {
        List<EducationDto> out = new ArrayList<>();
        for (int i = 0; i < src.size(); i++) {
            EducationDto s = src.get(i);
            EducationDto t = i < tr.size() ? tr.get(i) : null;
            if (t == null) {
                out.add(s);
                continue;
            }
            out.add(new EducationDto(
                    preserveCompany ? s.institution() : fallback(t.institution(), s.institution()),
                    fallback(t.degree(), s.degree()),
                    fallback(t.fieldOfStudy(), s.fieldOfStudy()),
                    fallback(t.location(), s.location()),
                    s.startDate(),
                    s.endDate(),
                    s.gpa(),
                    fallback(t.honors(), s.honors())
            ));
        }
        return out;
    }

    private String fallback(String candidate, String original) {
        return (candidate != null && !candidate.isBlank()) ? candidate : original;
    }

    private String stripMarkdownFences(String raw) {
        String trimmed = raw.trim();
        if (trimmed.startsWith("```json")) {
            trimmed = trimmed.substring(7);
        } else if (trimmed.startsWith("```")) {
            trimmed = trimmed.substring(3);
        }
        if (trimmed.endsWith("```")) {
            trimmed = trimmed.substring(0, trimmed.length() - 3);
        }
        return trimmed.trim();
    }

    private String extractBalancedJsonObject(String text) {
        int start = text.indexOf('{');
        if (start < 0) {
            return null;
        }
        int depth = 0;
        boolean inString = false;
        boolean escaped = false;
        for (int i = start; i < text.length(); i++) {
            char c = text.charAt(i);
            if (escaped) {
                escaped = false;
                continue;
            }
            if (c == '\\' && inString) {
                escaped = true;
                continue;
            }
            if (c == '"') {
                inString = !inString;
                continue;
            }
            if (!inString) {
                if (c == '{') depth++;
                else if (c == '}') {
                    depth--;
                    if (depth == 0) {
                        return text.substring(start, i + 1);
                    }
                }
            }
        }
        return null;
    }

    private int findMatchingMasterExpIndex(
            TailoredExperienceDto candidate,
            List<ExperienceDto> masterList,
            Set<Integer> alreadyMatched
    ) {
        String candCompany = candidate.companyName() != null ? candidate.companyName().trim().toLowerCase(Locale.ROOT) : "";
        String candTitle = candidate.jobTitle() != null ? candidate.jobTitle().trim().toLowerCase(Locale.ROOT) : "";

        // Exact match on company and title
        for (int i = 0; i < masterList.size(); i++) {
            if (alreadyMatched.contains(i)) continue;
            ExperienceDto m = masterList.get(i);
            String mCompany = m.companyName() != null ? m.companyName().trim().toLowerCase(Locale.ROOT) : "";
            String mTitle = m.jobTitle() != null ? m.jobTitle().trim().toLowerCase(Locale.ROOT) : "";
            if (candCompany.equals(mCompany) && candTitle.equals(mTitle)) {
                return i;
            }
        }
        // Fallback match when company name contains minor suffix changes
        for (int i = 0; i < masterList.size(); i++) {
            if (alreadyMatched.contains(i)) continue;
            ExperienceDto m = masterList.get(i);
            String mCompany = m.companyName() != null ? m.companyName().trim().toLowerCase(Locale.ROOT) : "";
            if (!candCompany.isBlank() && !mCompany.isBlank() && (candCompany.contains(mCompany) || mCompany.contains(candCompany))) {
                return i;
            }
        }
        // Fallback match on title
        for (int i = 0; i < masterList.size(); i++) {
            if (alreadyMatched.contains(i)) continue;
            ExperienceDto m = masterList.get(i);
            String mTitle = m.jobTitle() != null ? m.jobTitle().trim().toLowerCase(Locale.ROOT) : "";
            if (!candTitle.isBlank() && !mTitle.isBlank() && (candTitle.contains(mTitle) || mTitle.contains(candTitle))) {
                return i;
            }
        }
        return -1;
    }

    private List<String> extractDefaultBullets(ExperienceDto exp) {
        List<String> bullets = new ArrayList<>();
        if (exp.achievements() != null) bullets.addAll(exp.achievements());
        if (exp.responsibilities() != null) bullets.addAll(exp.responsibilities());
        return bullets.stream().filter(b -> b != null && !b.isBlank()).distinct().toList();
    }

    private int findMatchingMasterProjectIndex(
            TailoredProjectDto candidate,
            List<ProjectDto> masterList,
            Set<Integer> alreadyMatched
    ) {
        String candName = candidate.projectName() != null ? candidate.projectName().trim().toLowerCase(Locale.ROOT) : "";
        for (int i = 0; i < masterList.size(); i++) {
            if (alreadyMatched.contains(i)) continue;
            ProjectDto mp = masterList.get(i);
            String mName = mp.projectName() != null ? mp.projectName().trim().toLowerCase(Locale.ROOT) : "";
            if (!candName.isBlank() && !mName.isBlank() && (candName.equals(mName) || candName.contains(mName) || mName.contains(candName))) {
                return i;
            }
        }
        return -1;
    }

    private List<String> extractDefaultProjectBullets(ProjectDto proj) {
        List<String> bullets = new ArrayList<>();
        if (proj.achievements() != null) bullets.addAll(proj.achievements());
        if (proj.responsibilities() != null) bullets.addAll(proj.responsibilities());
        return bullets.stream().filter(b -> b != null && !b.isBlank()).distinct().toList();
    }

    private String normKey(String company, String title) {
        return (company == null ? "" : company.trim().toLowerCase(Locale.ROOT))
                + "|"
                + (title == null ? "" : title.trim().toLowerCase(Locale.ROOT));
    }

    private <T> List<T> safeList(List<T> input) {
        return input == null ? List.of() : input;
    }

    private static final class CoercingStringDeserializer extends StdDeserializer<String> {
        CoercingStringDeserializer() {
            super(String.class);
        }

        @Override
        public String deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            JsonToken token = p.currentToken();
            if (token == JsonToken.VALUE_STRING) {
                return p.getValueAsString();
            }
            if (token == JsonToken.VALUE_NULL) {
                return null;
            }
            if (token == JsonToken.START_OBJECT || token == JsonToken.START_ARRAY) {
                JsonNode node = p.readValueAsTree();
                return flattenNodeToString(node);
            }
            return p.getValueAsString();
        }

        private String flattenNodeToString(JsonNode node) {
            if (node == null || node.isNull()) {
                return "";
            }
            if (node.isTextual() || node.isNumber() || node.isBoolean()) {
                return node.asText().trim();
            }
            List<String> parts = new ArrayList<>();
            if (node.isArray()) {
                for (JsonNode child : node) {
                    String text = flattenNodeToString(child);
                    if (!text.isEmpty()) {
                        parts.add(text);
                    }
                }
                return String.join(", ", parts);
            }
            if (node.isObject()) {
                node.fields().forEachRemaining(entry -> {
                    JsonNode val = entry.getValue();
                    if (val == null || val.isNull() || val.isBoolean()) {
                        return;
                    }
                    String text = flattenNodeToString(val);
                    if (!text.isEmpty()) {
                        parts.add(text);
                    }
                });
                return String.join(" — ", parts);
            }
            return node.asText("");
        }
    }
}

