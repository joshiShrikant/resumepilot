package com.resumepilot.workflow;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.auth.dto.RegisterRequest;
import com.resumepilot.jobdescription.dto.JobDescriptionDtos.CreateJobDescriptionRequest;
import com.resumepilot.masterresume.dto.MasterResumeDtos.*;
import com.resumepilot.resume.dto.ResumeDtos.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EndToEndResumeWorkflowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullEndToEndWorkflowWithUserIsolationVersioningAndExports() throws Exception {
        // Register test users
        String tokenA = registerAndGetToken("Priya Nair", "priya.nair@example.com", "SecurePass123!");
        String tokenB = registerAndGetToken("Other User", "other.user@example.com", "SecurePass123!");

        // Upload sample DOCX master resume for User A
        byte[] sampleDocx = createSampleDocxResume();
        MockMultipartFile uploadFile = new MockMultipartFile(
                "file", "priya_master_resume.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                sampleDocx
        );

        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/master-resume/upload")
                        .file(uploadFile)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.originalFileName").value("priya_master_resume.docx"))
                .andExpect(jsonPath("$.data.skills").isArray())
                .andReturn();

        JsonNode uploadedJson = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).path("data");
        assertThat(uploadedJson.path("personalDetails").path("email").asText()).isEqualTo("priya.nair@example.com");

        // Save structured Master Resume v1
        UpdateMasterResumeRequest masterSave = new UpdateMasterResumeRequest(
                "Baseline Master v1",
                false,
                new PersonalDetailsPayload("Priya Nair", "priya.nair@example.com", "+1-555-0199", "Seattle, WA",
                        "https://linkedin.com/in/priyanair", "https://github.com/priyanair", null),
                "Senior Full-Stack Engineer with 6 years building Java, Spring Boot, Angular, and MySQL SaaS applications.",
                List.of(
                        new SkillPayload(null, "PROGRAMMING_LANGUAGES", "Java", "EXPERT", null, 0),
                        new SkillPayload(null, "PROGRAMMING_LANGUAGES", "TypeScript", "EXPERT", null, 1),
                        new SkillPayload(null, "BACKEND", "Spring Boot", "EXPERT", null, 2),
                        new SkillPayload(null, "FRONTEND", "Angular", "ADVANCED", null, 3),
                        new SkillPayload(null, "DATABASES", "MySQL", "ADVANCED", null, 4),
                        new SkillPayload(null, "DEVOPS", "Docker", "ADVANCED", null, 5)
                ),
                List.of(new ExperiencePayload(
                        null, "CloudScale Systems", "Senior Software Engineer", "Seattle, WA",
                        "Jan 2022", "Present", true,
                        List.of("Designed REST APIs in Java and Spring Boot serving 50k daily active users.",
                                "Built Angular dashboard workflows with RxJS and reactive forms."),
                        List.of("Reduced MySQL query latency by 35% through composite indexing and Liquibase migrations."),
                        List.of("Java", "Spring Boot", "Angular", "MySQL", "Docker"),
                        0
                )),
                List.of(new ProjectPayload(
                        null, "LedgerFlow API", "Lead Developer",
                        "High-throughput payment reconciliation service built with Spring Boot and MySQL.",
                        "Jan 2023", "Present", true,
                        List.of("Java", "Spring Boot", "MySQL"),
                        List.of("Implemented idempotent webhook processors and JUnit integration tests."),
                        List.of(),
                        "https://github.com/priyanair/ledgerflow",
                        0
                )),
                List.of(new EducationPayload(
                        null, "University of Washington", "B.S.", "Computer Science", "Seattle, WA",
                        "2015", "2019", "3.85", "Magna Cum Laude", 0
                )),
                List.of(new CertificationPayload(
                        null, "AWS Certified Developer - Associate", "Amazon Web Services",
                        "2023", "2026", "AWS-DEV-123", null, 0
                )),
                List.of("Engineering Excellence Award 2024"),
                List.of("US Work Authorization")
        );

        MvcResult saveMasterRes = mockMvc.perform(put("/api/v1/master-resume")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(masterSave)))
                .andExpect(status().isOk())
                .andReturn();
        long masterVersion1Id = objectMapper.readTree(saveMasterRes.getResponse().getContentAsString())
                .path("data").path("activeVersionId").asLong();

        // 3b. Test POST /api/v1/master-resume/skills adds missing skills directly to Master Resume
        AddSkillsRequest addSkillsReq = new AddSkillsRequest(
                List.of("Python", "Go", "AWS"),
                "PROGRAMMING_LANGUAGES"
        );
        mockMvc.perform(post("/api/v1/master-resume/skills")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addSkillsReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.skills[?(@.skillName == 'Python')]").exists())
                .andExpect(jsonPath("$.data.skills[?(@.skillName == 'Go')]").exists())
                .andExpect(jsonPath("$.data.skills[?(@.skillName == 'AWS')]").exists());

        // 3c. Test POST /api/v1/master-resume/notes adds suggestions/notes directly to Master Resume
        AddNotesRequest addNotesReq = new AddNotesRequest(
                List.of("Fluent German (B2 level)", "EU Blue Card eligible")
        );
        mockMvc.perform(post("/api/v1/master-resume/notes")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addNotesReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.otherInformation").isArray())
                .andExpect(jsonPath("$.data.otherInformation[?(@ == 'Fluent German (B2 level)')]").exists())
                .andExpect(jsonPath("$.data.otherInformation[?(@ == 'EU Blue Card eligible')]").exists());

        // Create job description
        CreateJobDescriptionRequest jobReq = new CreateJobDescriptionRequest(
                "Stripe",
                "Staff Java Angular Engineer",
                "San Francisco, CA",
                "https://stripe.com/jobs/123",
                "Full-Time",
                """
                We are hiring a Staff Java Angular Engineer to design financial APIs and developer consoles.
                Required skills: Java, Spring Boot, Angular, TypeScript, MySQL, REST API, Docker.
                Preferred: Kubernetes, Kafka, Terraform.
                Responsibilities:
                - Architect scalable Spring Boot microservices and MySQL data schemas.
                - Build responsive Angular TypeScript web experiences.
                """,
                "Emphasize API scalability and MySQL optimization"
        );

        MvcResult jobRes = mockMvc.perform(post("/api/v1/jobs")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        long jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // User isolation check: User B must NOT access User A's job
        mockMvc.perform(get("/api/v1/jobs/" + jobId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Analyze job description
        MvcResult analysisRes = mockMvc.perform(post("/api/v1/ai/analyze-job/" + jobId)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.estimatedAtsScore").isNumber())
                .andExpect(jsonPath("$.data.scoreDisclaimer").isNotEmpty())
                .andReturn();

        JsonNode analysisData = objectMapper.readTree(analysisRes.getResponse().getContentAsString()).path("data");
        assertThat(analysisData.path("matchingSkills").toString()).contains("Java", "Spring Boot", "Angular");
        assertThat(analysisData.path("missingSkills").toString()).contains("Kubernetes");

        // Generate tailored resume
        MvcResult genRes = mockMvc.perform(post("/api/v1/resumes/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new GenerateResumeRequest(jobId, null, null, "Keep concise", null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.companyName").value("Stripe"))
                .andExpect(jsonPath("$.data.sections").isArray())
                .andReturn();

        JsonNode generatedData = objectMapper.readTree(genRes.getResponse().getContentAsString()).path("data");
        long resumeId = generatedData.path("id").asLong();
        assertThat(generatedData.path("masterResumeVersionId").asLong()).isEqualTo(masterVersion1Id);

        // User B must NOT access User A's resume
        mockMvc.perform(get("/api/v1/resumes/" + resumeId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Preview section regeneration
        mockMvc.perform(post("/api/v1/resumes/" + resumeId + "/regenerate-section")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegenerateSectionRequest(
                                "SUMMARY", null, "ALIGN_JD", "Highlight Spring Boot",
                                generatedData.path("professionalSummary").asText(), null
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.suggestedText").isNotEmpty());

        // Manual edit and template switch (Technical Engineer, id=3)
        List<ResumeSectionDto> editedSections = objectMapper.convertValue(
                generatedData.path("sections"),
                objectMapper.getTypeFactory().constructCollectionType(List.class, ResumeSectionDto.class)
        );
        UpdateResumeRequest editReq = new UpdateResumeRequest(
                "Stripe - Tailored v1 Final",
                3L,
                "FINALIZED",
                null,
                "Manually polished summary for Stripe Staff Java Angular Engineer role.",
                editedSections,
                false,
                "Manual edits"
        );
        mockMvc.perform(put("/api/v1/resumes/" + resumeId)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.template.templateKey").value("technical-engineer"))
                .andExpect(jsonPath("$.data.professionalSummary")
                        .value("Manually polished summary for Stripe Staff Java Angular Engineer role."));

        // Export DOCX and check content/filename
        MvcResult docxRes = mockMvc.perform(post("/api/v1/resumes/" + resumeId + "/export/docx")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("Priya_Nair_Stripe")))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(".docx")))
                .andReturn();
        byte[] docxBytes = docxRes.getResponse().getContentAsByteArray();
        try (XWPFDocument parsedDocx = new XWPFDocument(new ByteArrayInputStream(docxBytes))) {
            String fullDocxText = parsedDocx.getParagraphs().stream()
                    .map(p -> p.getText())
                    .reduce("", (a, b) -> a + "\n" + b);
            assertThat(fullDocxText).contains("Priya Nair");
            assertThat(fullDocxText).contains("Manually polished summary for Stripe Staff Java Angular Engineer role.");
            assertThat(fullDocxText).contains("CloudScale Systems");
        }

        // Export PDF and check selectable text via PDFBox
        MvcResult pdfRes = mockMvc.perform(post("/api/v1/resumes/" + resumeId + "/export/pdf")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(".pdf")))
                .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        try (PDDocument parsedPdf = Loader.loadPDF(pdfBytes)) {
            String pdfText = new PDFTextStripper().getText(parsedPdf);
            assertThat(pdfText).contains("Priya Nair");
            assertThat(pdfText).contains("CloudScale Systems");
        }

        // Updating Master Resume after generation creates v2 without mutating existing exports
        UpdateMasterResumeRequest updatedMaster = new UpdateMasterResumeRequest(
                "Updated Master",
                false,
                new PersonalDetailsPayload("Priya Nair", "priya.nair@example.com", "+1-555-0199", "Austin, TX",
                        "https://linkedin.com/in/priyanair", "https://github.com/priyanair", null),
                "Brand new summary in master v2 that must NOT alter Stripe resume.",
                masterSave.skills(),
                masterSave.experiences(),
                masterSave.projects(),
                masterSave.education(),
                masterSave.certifications(),
                masterSave.awardsAndAchievements(),
                masterSave.otherInformation()
        );
        MvcResult masterV2Res = mockMvc.perform(put("/api/v1/master-resume")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatedMaster)))
                .andExpect(status().isOk())
                .andReturn();
        long masterVersion2Id = objectMapper.readTree(masterV2Res.getResponse().getContentAsString())
                .path("data").path("activeVersionId").asLong();
        assertThat(masterVersion2Id).isNotEqualTo(masterVersion1Id);

        // Verify previously generated resume still points to masterVersion1Id and keeps its original summary
        mockMvc.perform(get("/api/v1/resumes/" + resumeId)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.masterResumeVersionId").value(masterVersion1Id))
                .andExpect(jsonPath("$.data.professionalSummary")
                        .value("Manually polished summary for Stripe Staff Java Angular Engineer role."));

        // Verify project dates persisted on master resume & test version deletion rules
        mockMvc.perform(get("/api/v1/master-resume")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.projects[0].startDate").value("Jan 2023"))
                .andExpect(jsonPath("$.data.projects[0].endDate").value("Present"))
                .andExpect(jsonPath("$.data.projects[0].current").value(true));

        // Referenced version v1 cannot be deleted
        mockMvc.perform(delete("/api/v1/master-resume/versions/" + masterVersion1Id)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isConflict());

        // Unreferenced version v2 can be deleted cleanly (and switches active version back to v1)
        mockMvc.perform(delete("/api/v1/master-resume/versions/" + masterVersion2Id)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activeVersionId").value(masterVersion1Id));

        // Only remaining version v1 cannot be deleted
        mockMvc.perform(delete("/api/v1/master-resume/versions/" + masterVersion1Id)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());

        // Create a custom resume template and confirm it is listed
        mockMvc.perform(post("/api/v1/templates")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Nordic Studio Custom",
                                  "category": "CUSTOM",
                                  "description": "Custom minimal template for engineering leadership",
                                  "atsFriendly": true,
                                  "layoutConfig": {
                                    "accentColor": "#0F766E",
                                    "secondaryColor": "#334155",
                                    "fontFamily": "Helvetica",
                                    "headerAlignment": "LEFT"
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Nordic Studio Custom"))
                .andExpect(jsonPath("$.data.category").value("CUSTOM"))
                .andExpect(jsonPath("$.data.layoutConfig.accentColor").value("#0F766E"));

        // Dashboard summary and resume duplication
        mockMvc.perform(post("/api/v1/resumes/" + resumeId + "/duplicate")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title").value("Stripe - Tailored v1 Final (Copy)"));

        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalGeneratedResumes").value(2))
                .andExpect(jsonPath("$.data.totalJobApplications").value(1));

        // Export history, PDF master upload, and JD upload endpoints
        mockMvc.perform(get("/api/v1/resumes/" + resumeId + "/exports")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        // Upload real PDF master resume via User B to test PDFBox extraction path
        MockMultipartFile pdfMaster = new MockMultipartFile(
                "file", "other_master.pdf", "application/pdf", pdfBytes
        );
        mockMvc.perform(multipart("/api/v1/master-resume/upload")
                        .file(pdfMaster)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.originalFileName").value("other_master.pdf"))
                .andExpect(jsonPath("$.data.personalDetails.email").value("priya.nair@example.com"));

        // Upload JD text file
        MockMultipartFile jdFile = new MockMultipartFile(
                "file", "backend_jd.txt", "text/plain",
                "Senior Backend Java Engineer\nRequired: Java, Spring Boot, MySQL, Liquibase".getBytes()
        );
        mockMvc.perform(multipart("/api/v1/jobs/upload")
                        .file(jdFile)
                        .param("companyName", "Databricks")
                        .param("jobTitle", "Senior Backend Java Engineer")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.companyName").value("Databricks"));

        // Delete account and verify cleanup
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

    private byte[] createSampleDocxResume() throws Exception {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.createParagraph().createRun().setText("Priya Nair");
            doc.createParagraph().createRun().setText("priya.nair@example.com | +1-555-0199 | Seattle, WA");
            doc.createParagraph().createRun().setText("PROFESSIONAL SUMMARY");
            doc.createParagraph().createRun().setText("Backend & Full-Stack Engineer skilled in Java, Spring Boot, Angular, and MySQL.");
            doc.createParagraph().createRun().setText("TECHNICAL SKILLS");
            doc.createParagraph().createRun().setText("Java, Spring Boot, TypeScript, Angular, MySQL, Docker");
            doc.createParagraph().createRun().setText("WORK EXPERIENCE");
            doc.createParagraph().createRun().setText("Senior Software Engineer | CloudScale Systems | Jan 2022 - Present");
            doc.createParagraph().createRun().setText("- Built REST microservices using Java and Spring Boot.");
            doc.write(out);
            return out.toByteArray();
        }
    }
}
