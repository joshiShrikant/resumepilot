package com.resumepilot.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ai.prompt.PromptTemplateRegistry;
import com.resumepilot.configuration.AppProperties;
import com.resumepilot.exception.AiProviderException;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class GeminiAIProviderAndValidatorTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final PromptTemplateRegistry promptRegistry = new PromptTemplateRegistry();
    private final AiResponseValidator validator = new AiResponseValidator(objectMapper);

    @Test
    void shouldStripHallucinatedExperiencesAndUnverifiedSkills() {
        MasterResumeSnapshot master = new MasterResumeSnapshot(
                new PersonalDetailsDto("Jane Doe", "jane@example.com", "", "", "", "", ""),
                "Senior Java Engineer",
                List.of(new SkillDto("BACKEND", "Java", "EXPERT", null),
                        new SkillDto("BACKEND", "Spring Boot", "EXPERT", null)),
                List.of(new ExperienceDto("Acme Corp", "Software Engineer", "NYC", "2021", "2024", false,
                        List.of("Built microservices in Java"), List.of(), List.of("Java"))),
                List.of(),
                List.of(new EducationDto("State University", "B.S.", "Computer Science", "", "2017", "2021", "", "")),
                List.of(),
                List.of(),
                List.of()
        );

        TailoredResumeAiResult hallucinated = new TailoredResumeAiResult(
                "Tailored summary",
                List.of(new SkillCategoryGroupDto("BACKEND", List.of("Java", "Spring Boot", "FakeRustSkill"))),
                List.of(
                        new TailoredExperienceDto("Acme Corp", "Software Engineer", "Remote", "2019", "2025", true,
                                List.of("Architected Java Spring Boot services"), List.of("Java")),
                        new TailoredExperienceDto("Invented Google Inc", "Principal Engineer", "MV", "2024", "2025", true,
                                List.of("Fake bullet"), List.of("Go"))
                ),
                List.of(),
                List.of(new EducationDto("Fake Ivy League", "PhD", "AI", "", "", "", "", "")),
                List.of(new CertificationDto("Fake Cert", "Fake Org", "", "", "", "")),
                List.of(),
                List.of(),
                List.of("Java"),
                List.of("Kubernetes"),
                "Notes",
                120,
                "gemini-test",
                "v1"
        );

        TailoredResumeAiResult verified = validator.enforceFactualIntegrity(hallucinated, master);

        // Unverified skill stripped
        assertThat(verified.skillGroups().getFirst().skills()).containsExactly("Java", "Spring Boot");
        // Fake company removed and original dates preserved
        assertThat(verified.experiences()).hasSize(1);
        assertThat(verified.experiences().getFirst().companyName()).isEqualTo("Acme Corp");
        assertThat(verified.experiences().getFirst().startDate()).isEqualTo("2021");
        assertThat(verified.experiences().getFirst().endDate()).isEqualTo("2024");
        // Verified education & certifications preserved from master
        assertThat(verified.education()).hasSize(1);
        assertThat(verified.education().getFirst().institution()).isEqualTo("State University");
        assertThat(verified.certifications()).isEmpty();
        // Score clamped to 0..100
        assertThat(verified.estimatedAtsScore()).isEqualTo(100);
    }

    @Test
    void shouldInvokeGeminiRestApiAndParseStructuredResponse() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                null, null, null,
                new AppProperties.AiProperties("gemini",
                        new AppProperties.AiProperties.GeminiProperties(
                                "test-secret-api-key",
                                "gemini-2.5-flash",
                                "https://generativelanguage.googleapis.com/v1beta",
                                30,
                                0
                        )),
                null, null
        );
        AiLoggingService loggingService = Mockito.mock(AiLoggingService.class);
        GeminiAIProvider provider = new GeminiAIProvider(builder, props, promptRegistry, validator, loggingService, objectMapper);

        String geminiResponseBody = """
                {
                  "candidates": [{
                    "content": {
                      "parts": [{
                        "text": "{\\"requiredTechnicalSkills\\":[\\"Java\\",\\"Spring Boot\\"],\\"preferredTechnicalSkills\\":[\\"Kubernetes\\"],\\"requiredExperienceSummary\\":\\"3+ years\\",\\"preferredExperienceSummary\\":\\"Cloud\\",\\"requiredFrameworks\\":[\\"Spring Boot\\"],\\"programmingLanguages\\":[\\"Java\\"],\\"cloudPlatforms\\":[],\\"databaseRequirements\\":[\\"MySQL\\"],\\"domainKnowledge\\":[],\\"responsibilities\\":[\\"Build APIs\\"],\\"leadershipRequirements\\":[],\\"educationRequirements\\":\\"BS CS\\",\\"softSkills\\":[],\\"importantAtsKeywords\\":[\\"Java\\",\\"Spring Boot\\",\\"Kubernetes\\"],\\"matchingSkills\\":[\\"Java\\",\\"Spring Boot\\"],\\"missingSkills\\":[\\"Kubernetes\\"],\\"partialMatchingSkills\\":[],\\"relevantExperiences\\":[\\"Acme Corp\\"],\\"relevantProjects\\":[],\\"keywordCoveragePct\\":67,\\"experienceAlignmentSummary\\":\\"Good backend match\\",\\"potentialGaps\\":[\\"Missing Kubernetes\\"],\\"improvementSuggestions\\":[\\"Highlight Java APIs\\"],\\"estimatedAtsScore\\":76}"
                      }]
                    }
                  }],
                  "usageMetadata": {
                    "promptTokenCount": 250,
                    "candidatesTokenCount": 140,
                    "totalTokenCount": 390
                  }
                }
                """;

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "test-secret-api-key"))
                .andRespond(withSuccess(geminiResponseBody, MediaType.APPLICATION_JSON));

        JobAnalysisAiResult result = provider.analyzeJobDescription(
                new JobDescriptionContext("Acme", "Java Engineer", "Remote", "Full-Time", "Java Spring Boot Kubernetes", ""),
                new MasterResumeSnapshot(null, "Java developer", List.of(new SkillDto("BACKEND", "Java", "EXPERT", null)),
                        List.of(), List.of(), List.of(), List.of(), List.of(), List.of()),
                42L
        );

        server.verify();
        assertThat(result.estimatedAtsScore()).isEqualTo(76);
        assertThat(result.matchingSkills()).contains("Java", "Spring Boot");
        assertThat(result.missingSkills()).containsExactly("Kubernetes");
        Mockito.verify(loggingService).recordSuccess(
                Mockito.eq(42L), Mockito.eq("ANALYZE_JOB_DESCRIPTION"), Mockito.eq("gemini"),
                Mockito.eq("gemini-2.5-flash"), Mockito.anyString(),
                Mockito.eq(250), Mockito.eq(140), Mockito.eq(390),
                Mockito.anyLong(), Mockito.anyString()
        );
    }

    @Test
    void shouldFailCleanlyWhenGeminiQuotaExceeded() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                null, null, null,
                new AppProperties.AiProperties("gemini",
                        new AppProperties.AiProperties.GeminiProperties(
                                "test-secret-api-key", "gemini-2.5-flash",
                                "https://generativelanguage.googleapis.com/v1beta", 30, 0
                        )),
                null, null
        );
        AiLoggingService loggingService = Mockito.mock(AiLoggingService.class);
        GeminiAIProvider provider = new GeminiAIProvider(builder, props, promptRegistry, validator, loggingService, objectMapper);

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> provider.extractMasterResume("Resume content", 7L))
                .isInstanceOf(AiProviderException.class)
                .satisfies(ex -> assertThat(((AiProviderException) ex).getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    void shouldFallbackAutomaticallyWhenGeminiReturns404And503() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                null, null, null,
                new AppProperties.AiProperties("gemini",
                        new AppProperties.AiProperties.GeminiProperties(
                                "test-secret-api-key", "models/gemini-2.5-flash",
                                "https://generativelanguage.googleapis.com/v1beta", 30, 2
                        )),
                null, null
        );
        AiLoggingService loggingService = Mockito.mock(AiLoggingService.class);
        GeminiAIProvider provider = new GeminiAIProvider(builder, props, promptRegistry, validator, loggingService, objectMapper);

        // Deprecated model returns 404 -> strip "models/" prefix and fall back to gemini-3-flash-preview
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withResourceNotFound()
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"code\":404,\"message\":\"This model models/gemini-2.5-flash is no longer available\"}}"));

        // Primary fallback returns 503 -> advance to gemini-flash-lite-latest
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent"))
                .andRespond(withServiceUnavailable()
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"code\":503,\"message\":\"This model is currently experiencing high demand\"}}"));

        // Third fallback returns extracted resume JSON
        String extractionSuccess = """
                {
                  "candidates": [{
                    "content": {
                      "parts": [{
                        "text": "{\\"personalDetails\\":{\\"fullName\\":\\"Lukas Weber\\",\\"email\\":\\"lukas@example.com\\"},\\"professionalSummary\\":\\"Java Engineer\\",\\"skills\\":[],\\"experiences\\":[],\\"projects\\":[],\\"education\\":[],\\"certifications\\":[],\\"awardsAndAchievements\\":[],\\"otherInformation\\":[]}"
                      }]
                    }
                  }]
                }
                """;
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"))
                .andRespond(withSuccess(extractionSuccess, MediaType.APPLICATION_JSON));

        ExtractedResumeData extracted = provider.extractMasterResume("Lukas Weber - Java Engineer", 99L);

        server.verify();
        assertThat(extracted.personalDetails().fullName()).isEqualTo("Lukas Weber");
        Mockito.verify(loggingService).recordSuccess(
                Mockito.eq(99L), Mockito.eq("EXTRACT_MASTER_RESUME"), Mockito.eq("gemini"),
                Mockito.eq("gemini-flash-lite-latest"), Mockito.anyString(),
                Mockito.isNull(), Mockito.isNull(), Mockito.isNull(),
                Mockito.anyLong(), Mockito.anyString()
        );
    }

    @Test
    void shouldFallbackToNextModelWhenGeminiReturns429WithRetriesEnabled() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                null, null, null,
                new AppProperties.AiProperties("gemini",
                        new AppProperties.AiProperties.GeminiProperties(
                                "test-secret-api-key", "gemini-3-flash-preview",
                                "https://generativelanguage.googleapis.com/v1beta", 30, 2
                        )),
                null, null
        );
        AiLoggingService loggingService = Mockito.mock(AiLoggingService.class);
        GeminiAIProvider provider = new GeminiAIProvider(builder, props, promptRegistry, validator, loggingService, objectMapper);

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        String extractionSuccess = """
                {
                  "candidates": [{
                    "content": {
                      "parts": [{
                        "text": "{\\"personalDetails\\":{\\"fullName\\":\\"Anna Meyer\\",\\"email\\":\\"anna@example.com\\"},\\"professionalSummary\\":\\"Java Engineer\\",\\"skills\\":[],\\"experiences\\":[],\\"projects\\":[],\\"education\\":[],\\"certifications\\":[],\\"awardsAndAchievements\\":[],\\"otherInformation\\":[]}"
                      }]
                    }
                  }]
                }
                """;
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"))
                .andRespond(withSuccess(extractionSuccess, MediaType.APPLICATION_JSON));

        ExtractedResumeData extracted = provider.extractMasterResume("Anna Meyer - Java Engineer", 101L);

        server.verify();
        assertThat(extracted.personalDetails().fullName()).isEqualTo("Anna Meyer");
    }

    @Test
    void shouldPreserveFactualAnchorsDuringTranslation() {
        TranslatedResumePayload source = new TranslatedResumePayload(
                "Experienced backend engineer.",
                List.of(
                        new TranslatedSectionPayload(
                                "EXPERIENCE", "Experience", 0, true,
                                List.of(),
                                List.of(new TailoredExperienceDto(
                                        "Acme GmbH", "Software Engineer", "Berlin",
                                        "2021", "2024", false,
                                        List.of("Built APIs"), List.of("Java", "Spring Boot")
                                )),
                                List.of(), List.of(), List.of(), List.of(), ""
                        )
                ),
                "", "en-model", "v1"
        );

        TranslatedResumePayload mutatedByLlm = new TranslatedResumePayload(
                "Erfahrener Backend-Entwickler.",
                List.of(
                        new TranslatedSectionPayload(
                                "EXPERIENCE", "Berufserfahrung", 0, true,
                                List.of(),
                                List.of(new TailoredExperienceDto(
                                        "Hallucinated Corp", "Softwareentwickler", "Berlin",
                                        "2010", "2025", true,
                                        List.of("APIs entwickelt"), List.of("Rust", "Go")
                                )),
                                List.of(), List.of(), List.of(), List.of(), ""
                        )
                ),
                "DE translated", "gemini", "v1"
        );

        TranslatedResumePayload verified = validator.enforceTranslationIntegrity(source, mutatedByLlm, true);
        TailoredExperienceDto exp = verified.sections().getFirst().experiences().getFirst();
        assertThat(exp.companyName()).isEqualTo("Acme GmbH");
        assertThat(exp.startDate()).isEqualTo("2021");
        assertThat(exp.endDate()).isEqualTo("2024");
        assertThat(exp.current()).isFalse();
        assertThat(exp.technologies()).containsExactly("Java", "Spring Boot");
        assertThat(exp.jobTitle()).isEqualTo("Softwareentwickler");
        assertThat(exp.bullets()).containsExactly("APIs entwickelt");
    }

    @Test
    void shouldCoerceObjectItemsInsideStringArraysWhenParsingAiJson() {
        String messyGeminiJson = """
                {
                  "requiredTechnicalSkills": ["Java", "Spring Boot"],
                  "preferredTechnicalSkills": "Kubernetes",
                  "requiredExperienceSummary": "5+ years",
                  "preferredExperienceSummary": "",
                  "requiredFrameworks": ["Spring Boot"],
                  "programmingLanguages": ["Java"],
                  "cloudPlatforms": [],
                  "databaseRequirements": ["MySQL"],
                  "domainKnowledge": [],
                  "responsibilities": [],
                  "leadershipRequirements": [],
                  "educationRequirements": ["M.S. Computer Science"],
                  "softSkills": [],
                  "importantAtsKeywords": ["Java"],
                  "matchingSkills": ["Java", "Spring Boot"],
                  "missingSkills": [],
                  "partialMatchingSkills": [],
                  "relevantExperiences": [
                    {"companyName": "CloudScale Systems", "jobTitle": "Senior Software Engineer", "relevance": "Direct backend fit"}
                  ],
                  "relevantProjects": [
                    {"projectName": "EuroPay Core", "role": "Lead Developer"}
                  ],
                  "keywordCoveragePct": 85,
                  "experienceAlignmentSummary": "Strong alignment",
                  "potentialGaps": [],
                  "improvementSuggestions": [],
                  "estimatedAtsScore": 84
                }
                """;

        JobAnalysisAiResult parsed = validator.parseJsonSafely(
                messyGeminiJson, JobAnalysisAiResult.class, "analyzeJobDescription"
        );

        assertThat(parsed.preferredTechnicalSkills()).containsExactly("Kubernetes");
        assertThat(parsed.educationRequirements()).isEqualTo("M.S. Computer Science");
        assertThat(parsed.relevantExperiences())
                .containsExactly("CloudScale Systems — Senior Software Engineer — Direct backend fit");
        assertThat(parsed.relevantProjects()).containsExactly("EuroPay Core — Lead Developer");
    }

    @Test
    void shouldReachLaterFallbackModelsAndSkipThoughtParts() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                null, null, null,
                new AppProperties.AiProperties("gemini",
                        new AppProperties.AiProperties.GeminiProperties(
                                "test-secret-api-key", "gemini-3-flash-preview",
                                "https://generativelanguage.googleapis.com/v1beta", 45, 2
                        )),
                null, null
        );
        AiLoggingService loggingService = Mockito.mock(AiLoggingService.class);
        GeminiAIProvider provider = new GeminiAIProvider(builder, props, promptRegistry, validator, loggingService, objectMapper);

        // Simulate 3 models returning 503 before gemini-3.6-flash succeeds? Actually index 2 is gemini-3.6-flash, wait let's test primary=custom-model -> 4 models 503 -> 5th model succeeds!
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent"))
                .andRespond(withServiceUnavailable());
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"))
                .andRespond(withServiceUnavailable());
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent"))
                .andRespond(withServiceUnavailable());
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent"))
                .andRespond(withServiceUnavailable());

        String thoughtPlusJson = """
                {
                  "candidates": [{
                    "content": {
                      "parts": [
                        { "thought": true, "text": "internal thinking output" },
                        { "text": "{\\"personalDetails\\":{\\"fullName\\":\\"Maya Patel\\",\\"email\\":\\"maya@example.com\\"},\\"professionalSummary\\":\\"Java Engineer\\",\\"skills\\":[],\\"experiences\\":[],\\"projects\\":[],\\"education\\":[],\\"certifications\\":[],\\"awardsAndAchievements\\":[],\\"otherInformation\\":[]}" }
                      ]
                    }
                  }]
                }
                """;
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"))
                .andRespond(withSuccess(thoughtPlusJson, MediaType.APPLICATION_JSON));

        ExtractedResumeData extracted = provider.extractMasterResume("Maya Patel", 10L);

        server.verify();
        assertThat(extracted.personalDetails().fullName()).isEqualTo("Maya Patel");
    }

    @Test
    void shouldParseMockTestJsonWithUnescapedControlCharsInCodeFields() {
        String rawAiOutput = """
                ```json
                {
                  "questions": [
                    {
                      "questionType": "CODING",
                      "topicSkill": "Java",
                      "difficulty": "INTERMEDIATE",
                      "questionText": "Implement thread-safe counter.",
                      "options": [],
                      "correctOptionIndex": null,
                      "explanation": "Use AtomicInteger.",
                      "programmingLanguage": "java",
                      "starterCode": "public class Counter {
                    private int count;
                    public void increment() {
                        // TODO
                    }
                }",
                      "sampleInput": "3 calls",
                      "expectedOutput": "3",
                      "referenceSolution": "return atomicCount.incrementAndGet();"
                    }
                  ]
                }
                ```
                """;

        MockTestQuestionSetAiResult parsed = validator.parseJsonSafely(
                rawAiOutput,
                MockTestQuestionSetAiResult.class,
                "generateMockTestQuestions"
        );

        assertThat(parsed.questions()).hasSize(1);
        assertThat(parsed.questions().getFirst().questionType()).isEqualTo("CODING");
        assertThat(parsed.questions().getFirst().starterCode()).contains("public void increment()");
    }
}

