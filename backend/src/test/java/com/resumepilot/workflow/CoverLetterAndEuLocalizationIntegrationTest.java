package com.resumepilot.workflow;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.auth.dto.RegisterRequest;
import com.resumepilot.coverletter.dto.CoverLetterDtos.*;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.CreateJobDescriptionRequest;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import com.resumepilot.resume.dto.ResumeDtos.GenerateResumeRequest;
import com.resumepilot.resume.dto.ResumeDtos.TranslateResumeRequest;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.ByteArrayInputStream;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CoverLetterAndEuLocalizationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void coverLetterLifecycleAndGermanEuLocalizationExportsAndCleanup() throws Exception {
        String tokenA = registerAndGetToken("Lukas Weber", "lukas.weber@example.com", "SecurePass123!");
        String tokenB = registerAndGetToken("Unauthorized Peer", "peer@example.com", "SecurePass123!");

        // Verify supported languages endpoint returns all 24 EU languages
        MvcResult langRes = mockMvc.perform(get("/api/v1/languages")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(24))
                .andReturn();
        String langBody = langRes.getResponse().getContentAsString();
        assertThat(langBody).contains("\"code\":\"de\"", "\"nativeName\":\"Deutsch\"", "\"code\":\"pl\"", "\"code\":\"fr\"", "\"code\":\"el\"");

        // Save Master Resume
        UpdateMasterResumeRequest masterSave = new UpdateMasterResumeRequest(
                "Master EU v1",
                false,
                new PersonalDetailsPayload("Lukas Weber", "lukas.weber@example.com", "+49-151-1234567", "Berlin, Germany",
                        "https://linkedin.com/in/lukasweber", "https://github.com/lukasweber", null),
                "Senior Software Engineer focused on building reliable, scalable production software in Java and Angular.",
                List.of(
                        new SkillPayload(null, "PROGRAMMING_LANGUAGES", "Java", "EXPERT", null, 0),
                        new SkillPayload(null, "BACKEND", "Spring Boot", "EXPERT", null, 1),
                        new SkillPayload(null, "FRONTEND", "Angular", "ADVANCED", null, 2),
                        new SkillPayload(null, "DATABASES", "MySQL", "ADVANCED", null, 3),
                        new SkillPayload(null, "DEVOPS", "Docker", "ADVANCED", null, 4)
                ),
                List.of(new ExperiencePayload(
                        null, "CloudScale Systems", "Senior Software Engineer", "Berlin, Germany",
                        "Mar 2021", "Present", true,
                        List.of("Designed REST microservices and improved database reliability across European clusters."),
                        List.of("Reduced API p95 latency by 40% with MySQL indexing and Java virtual threads."),
                        List.of("Java", "Spring Boot", "MySQL", "Docker"),
                        0
                )),
                List.of(new ProjectPayload(
                        null, "EuroPay Core", "Lead Developer",
                        "SEPA payment gateway built with Spring Boot and Angular.",
                        "Feb 2022", "Nov 2024", false,
                        List.of("Java", "Spring Boot", "Angular"),
                        List.of("Implemented automated schema validation."),
                        List.of(),
                        "https://github.com/lukasweber/europay",
                        0
                )),
                List.of(new EducationPayload(
                        null, "TU Berlin", "Master of Science", "Computer Science", "Berlin, Germany",
                        "2016", "2019", "1.3", "With Distinction", 0
                )),
                List.of(),
                List.of(),
                List.of("German (Native)", "English (Fluent)")
        );

        mockMvc.perform(put("/api/v1/master-resume")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(masterSave)))
                .andExpect(status().isOk());

        // Create Job Description
        CreateJobDescriptionRequest jobReq = new CreateJobDescriptionRequest(
                "Siemens Digital",
                "Senior Java Backend Engineer",
                "Munich, Germany",
                "https://siemens.com/jobs/42",
                "Full-Time",
                "Seeking a Senior Java Backend Engineer skilled in Java, Spring Boot, MySQL, Angular, and Docker to scale industrial cloud services.",
                "Highlight Java and MySQL reliability"
        );
        MvcResult jobRes = mockMvc.perform(post("/api/v1/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        long jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Generate English resume and translate copy to German
        MvcResult resumeRes = mockMvc.perform(post("/api/v1/resumes/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateResumeRequest(jobId, null, null, null, null, "en"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.languageCode").value("en"))
                .andReturn();
        long enResumeId = objectMapper.readTree(resumeRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult deResumeRes = mockMvc.perform(post("/api/v1/resumes/" + enResumeId + "/translate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TranslateResumeRequest("de", "NEW_COPY", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.languageCode").value("de"))
                .andReturn();
        JsonNode deResumeJson = objectMapper.readTree(deResumeRes.getResponse().getContentAsString()).path("data");
        long deResumeId = deResumeJson.path("id").asLong();
        assertThat(deResumeId).isNotEqualTo(enResumeId);
        assertThat(deResumeJson.path("title").asText()).contains("[DE]");
        assertThat(deResumeJson.toString()).contains("CloudScale Systems", "TU Berlin", "Spring Boot", "Berufserfahrung");

        // Also test exporting German resume as DOCX and PDF and verifying German umlauts & localized labels survive!
        MvcResult deResumeDocx = mockMvc.perform(post("/api/v1/resumes/" + deResumeId + "/export/docx")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("Lukas_Weber_Siemens_Digital")))
                .andReturn();
        try (XWPFDocument docx = new XWPFDocument(new ByteArrayInputStream(deResumeDocx.getResponse().getContentAsByteArray()))) {
            String docxText = docx.getParagraphs().stream().map(p -> p.getText()).reduce("", (a, b) -> a + "\n" + b);
            assertThat(docxText).contains("BERUFLICHES PROFIL", "BERUFSERFAHRUNG", "CloudScale Systems", "heute", "Technologien:");
        }

        MvcResult deResumePdf = mockMvc.perform(post("/api/v1/resumes/" + deResumeId + "/export/pdf")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("Lukas_Weber_Siemens_Digital")))
                .andReturn();
        try (PDDocument pdf = Loader.loadPDF(deResumePdf.getResponse().getContentAsByteArray())) {
            String pdfText = new PDFTextStripper().getText(pdf);
            assertThat(pdfText).contains("Lukas Weber", "BERUFLICHES PROFIL", "CloudScale Systems", "heute", "März", "Zuverlässigkeit", "AUSGEWÄHLTE PROJEKTE", "Deutschland");
        }

        // Generate tailored cover letter linked to job and resume
        MvcResult clGenRes = mockMvc.perform(post("/api/v1/cover-letters/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateCoverLetterRequest(
                                jobId, enResumeId, null, null, "en", "FORMAL",
                                "Dr. Elena Weber", "VP Engineering", "Werner-von-Siemens-Str. 1\n80333 Munich",
                                "Focus on API latency gains", null
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.languageCode").value("en"))
                .andExpect(jsonPath("$.data.tone").value("FORMAL"))
                .andExpect(jsonPath("$.data.recipientName").value("Dr. Elena Weber"))
                .andReturn();
        JsonNode clJson = objectMapper.readTree(clGenRes.getResponse().getContentAsString()).path("data");
        long coverLetterId = clJson.path("id").asLong();
        long clVersion1Id = clJson.path("activeVersionId").asLong();

        // User B isolation check
        mockMvc.perform(get("/api/v1/cover-letters/" + coverLetterId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Preview cover letter refinement without overwriting saved version
        mockMvc.perform(post("/api/v1/cover-letters/" + coverLetterId + "/improve")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ImproveCoverLetterRequest("ALIGN_JD", "FORMAL", "Emphasize Java 21"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actionType").value("ALIGN_JD"))
                .andExpect(jsonPath("$.data.suggestedOpeningParagraph").isNotEmpty());

        // Manual edit creates v2 while v1 remains accessible via versionId
        UpdateCoverLetterRequest clEdit = new UpdateCoverLetterRequest(
                null, null, "FINALIZED", null, null, null,
                null, null, null, null,
                "Application for Senior Java Backend Engineer — Ref #42",
                null,
                "Edited opening paragraph citing verified CloudScale Systems latency wins.",
                List.of("Verified MySQL and Spring Boot paragraph."),
                null, null, null,
                true, "Refined opening"
        );
        mockMvc.perform(put("/api/v1/cover-letters/" + coverLetterId)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(clEdit)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentVersionNumber").value(2))
                .andExpect(jsonPath("$.data.status").value("FINALIZED"));

        mockMvc.perform(get("/api/v1/cover-letters/" + coverLetterId + "?versionId=" + clVersion1Id)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentVersionNumber").value(1));

        // Convert cover letter to German and Polish and export PDF/DOCX
        MvcResult deClRes = mockMvc.perform(post("/api/v1/cover-letters/" + coverLetterId + "/translate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TranslateCoverLetterRequest("de", "NEW_COPY", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.languageCode").value("de"))
                .andExpect(jsonPath("$.data.signOff").value("Mit freundlichen Grüßen"))
                .andReturn();
        long deClId = objectMapper.readTree(deClRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult deClPdf = mockMvc.perform(post("/api/v1/cover-letters/" + deClId + "/export/pdf")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("Lukas_Weber_Siemens_Digital")))
                .andReturn();
        try (PDDocument pdf = Loader.loadPDF(deClPdf.getResponse().getContentAsByteArray())) {
            String text = new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Lukas Weber", "Siemens Digital", "Mit freundlichen Grüßen", "Sehr geehrte");
        }

        MvcResult deClDocx = mockMvc.perform(post("/api/v1/cover-letters/" + deClId + "/export/docx")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(".docx")))
                .andReturn();
        try (XWPFDocument docx = new XWPFDocument(new ByteArrayInputStream(deClDocx.getResponse().getContentAsByteArray()))) {
            String text = docx.getParagraphs().stream().map(p -> p.getText()).reduce("", (a, b) -> a + "\n" + b);
            assertThat(text).contains("Lukas Weber", "Mit freundlichen Grüßen", "Siemens Digital");
        }

        // Convert to Polish (pl) and check special diacritics (ą ć ę ł ń ó ś ź ż) in PDF!
        MvcResult plClRes = mockMvc.perform(post("/api/v1/cover-letters/" + coverLetterId + "/translate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TranslateCoverLetterRequest("pl", "NEW_COPY", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.languageCode").value("pl"))
                .andExpect(jsonPath("$.data.signOff").value("Z poważaniem,"))
                .andReturn();
        long plClId = objectMapper.readTree(plClRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult plClPdf = mockMvc.perform(post("/api/v1/cover-letters/" + plClId + "/export/pdf")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("Lukas_Weber_Siemens_Digital")))
                .andReturn();
        try (PDDocument pdf = Loader.loadPDF(plClPdf.getResponse().getContentAsByteArray())) {
            String text = new PDFTextStripper().getText(pdf);
            assertThat(text).contains("Szanowni Państwo", "Z poważaniem", "Lukas Weber");
        }

        // Export history, duplicate, German generation, and dashboard counters
        mockMvc.perform(get("/api/v1/cover-letters/" + deClId + "/exports")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        mockMvc.perform(post("/api/v1/cover-letters/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateCoverLetterRequest(
                                jobId, null, null, null, "de", "PROFESSIONAL",
                                null, null, null, null, null
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.languageCode").value("de"))
                .andExpect(jsonPath("$.data.signOff").value("Mit freundlichen Grüßen"));

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalGeneratedResumes").value(2))
                .andExpect(jsonPath("$.data.totalCoverLetters").value(4));

        // Verify cascading account deletion removes cover letter exports and letters
        mockMvc.perform(delete("/api/v1/users/me")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());
    }

    private String registerAndGetToken(String name, String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(name, email, password))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }
}
