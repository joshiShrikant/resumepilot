package com.resumepilot.autoapply;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.auth.dto.RegisterRequest;
import com.resumepilot.autoapply.dto.AutoApplyDtos.*;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.ByteArrayInputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AutoApplyIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullCoPilotAutoApplyWorkflowWithIsolationAndExtensionZip() throws Exception {
        String tokenA = registerAndGetToken("Alex Rivera", "alex.copilot@example.com", "SecurePass123!");
        String tokenB = registerAndGetToken("Other User", "other.copilot@example.com", "SecurePass123!");

        // Set up Master Resume for User A
        UpdateMasterResumeRequest masterSave = new UpdateMasterResumeRequest(
                "Master v1",
                false,
                new PersonalDetailsPayload("Alex Rivera", "alex.copilot@example.com", "+49-170-123456",
                        "Berlin, Germany", "https://linkedin.com/in/alexrivera", "https://github.com/alexrivera", null),
                "Senior Java & Angular Engineer specializing in Spring Boot, MySQL, Docker, and cloud APIs.",
                List.of(
                        new SkillPayload(null, "PROGRAMMING_LANGUAGES", "Java", "EXPERT", null, 0),
                        new SkillPayload(null, "BACKEND", "Spring Boot", "EXPERT", null, 1),
                        new SkillPayload(null, "FRONTEND", "Angular", "ADVANCED", null, 2),
                        new SkillPayload(null, "DATABASES", "MySQL", "ADVANCED", null, 3)
                ),
                List.of(new ExperiencePayload(
                        null, "Horizontal Integration", "Senior Software Engineer", "Pune, India",
                        "Jan 2021", "Present", true,
                        List.of("Built Java 17 Spring Boot microservices and Angular 19 enterprise workflows."),
                        List.of("Awarded for mentoring freshers and accelerating API response times by 30%."),
                        List.of("Java", "Spring Boot", "Angular", "MySQL"),
                        0
                )),
                List.of(),
                List.of(new EducationPayload(null, "Pune University", "B.E.", "Computer Engineering",
                        "Pune", "2014", "2018", "3.8", null, 0)),
                List.of(),
                List.of("Awarded for mentoring freshers"),
                List.of()
        );

        mockMvc.perform(put("/api/v1/master-resume")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(masterSave)))
                .andExpect(status().isOk());

        // Save Applicant Auto-Apply Defaults
        UpdateAutoApplyProfileRequest profileReq = new UpdateAutoApplyProfileRequest(
                "EU Blue Card Eligible",
                false,
                "1 month",
                "90,000 EUR",
                true,
                "Hybrid",
                "6+",
                "Horizontal Integration",
                "Senior Software Engineer",
                "Berlin",
                "Germany",
                "Excited to contribute to resilient backend architectures.",
                List.of(new CustomQaPair("Preferred Tech Stack", "Java 21, Spring Boot 3, Angular 19"))
        );

        mockMvc.perform(put("/api/v1/auto-apply/profile")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profileReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workAuthorization").value("EU Blue Card Eligible"))
                .andExpect(jsonPath("$.data.noticePeriod").value("1 month"));

        // Prepare Co-Pilot Application Packet
        PrepareAutoApplyRequest prepareReq = new PrepareAutoApplyRequest(
                null,
                "https://boards.greenhouse.io/northstarbank/jobs/445566",
                "https://boards.greenhouse.io/northstarbank/jobs/445566#app",
                "Northstar Bank",
                "Senior Java & Angular Engineer",
                "Berlin, Germany",
                "Full-time",
                "We seek a Senior Engineer experienced with Java 17+, Spring Boot 3, Angular 19, MySQL, REST APIs, and Docker microservices.",
                "SCRAPED",
                "Extracted from Greenhouse",
                null,
                null,
                "en",
                true,
                false,
                List.of(
                        "Why do you want to work at Northstar Bank?",
                        "Do you require visa sponsorship?"
                ),
                null
        );

        MvcResult prepRes = mockMvc.perform(post("/api/v1/auto-apply/prepare")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(prepareReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.atsPlatform").value("GREENHOUSE"))
                .andExpect(jsonPath("$.data.status").value("READY_TO_APPLY"))
                .andExpect(jsonPath("$.data.generatedResumeId").isNumber())
                .andExpect(jsonPath("$.data.coverLetterId").isNumber())
                .andExpect(jsonPath("$.data.fillPayload.candidate.firstName").value("Alex"))
                .andExpect(jsonPath("$.data.fillPayload.candidate.lastName").value("Rivera"))
                .andExpect(jsonPath("$.data.fillPayload.documents.resumeFilename").value("Alex_Rivera_Northstar_Bank.pdf"))
                .andReturn();

        JsonNode prepData = objectMapper.readTree(prepRes.getResponse().getContentAsString()).path("data");
        long appId = prepData.path("id").asLong();
        assertThat(prepData.path("screeningQa").size()).isEqualTo(2);

        // User B cannot access User A's packet
        mockMvc.perform(get("/api/v1/auto-apply/" + appId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Match URL lookup (used by Chrome Extension)
        mockMvc.perform(get("/api/v1/auto-apply/match")
                        .param("url", "https://boards.greenhouse.io/northstarbank/jobs/445566#app")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(appId));

        // Answer additional question discovered on form
        AnswerQuestionsRequest qaReq = new AnswerQuestionsRequest(
                List.of("What is your notice period?"),
                null
        );
        mockMvc.perform(post("/api/v1/auto-apply/" + appId + "/answer-questions")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(qaReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.screeningQa.length()").value(3));

        // Update status to APPLIED with field metrics
        UpdateAutoApplyStatusRequest statusReq = new UpdateAutoApplyStatusRequest(
                "APPLIED", 12, 10, "Reviewed and submitted cleanly", null
        );
        mockMvc.perform(patch("/api/v1/auto-apply/" + appId + "/status")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(statusReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPLIED"))
                .andExpect(jsonPath("$.data.fieldsFilledCount").value(10))
                .andExpect(jsonPath("$.data.appliedAt").isNotEmpty());

        // Capture job directly from browser tab endpoint
        CaptureTabJobRequest tabReq = new CaptureTabJobRequest(
                "https://jobs.lever.co/stripe/abc-123",
                "https://jobs.lever.co/stripe/abc-123/apply",
                "Stripe",
                "Backend Systems Engineer",
                "Dublin",
                "Stripe seeks experienced backend engineers building distributed Spring Boot and MySQL payment services.",
                List.of("What is your salary expectation?")
        );
        mockMvc.perform(post("/api/v1/auto-apply/capture-tab")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tabReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.atsPlatform").value("LEVER"))
                .andExpect(jsonPath("$.data.scrapeStatus").value("TAB_CAPTURED"))
                .andExpect(jsonPath("$.data.applyUrl").value("https://jobs.lever.co/stripe/abc-123/apply"));

        // Verify list counters
        mockMvc.perform(get("/api/v1/auto-apply")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stats.total").value(2))
                .andExpect(jsonPath("$.data.stats.applied").value(1))
                .andExpect(jsonPath("$.data.stats.readyToApply").value(1));

        // Verify Chrome extension ZIP download contains expected files
        MvcResult zipRes = mockMvc.perform(get("/api/v1/auto-apply/extension/download")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("ResumePilot-CoPilot-Extension.zip")))
                .andReturn();

        byte[] zipBytes = zipRes.getResponse().getContentAsByteArray();
        Set<String> entryNames = new HashSet<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zipBytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entryNames.add(entry.getName());
            }
        }
        assertThat(entryNames).contains(
                "resumepilot-copilot-extension/manifest.json",
                "resumepilot-copilot-extension/background.js",
                "resumepilot-copilot-extension/copilot-content.js",
                "resumepilot-copilot-extension/popup.html"
        );

        // Verify User A account deletion cleans up auto-apply records cleanly without FK errors
        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());
    }

    private String registerAndGetToken(String fullName, String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(fullName, email, password))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }
}
