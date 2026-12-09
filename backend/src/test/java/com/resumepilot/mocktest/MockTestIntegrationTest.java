package com.resumepilot.mocktest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.resumepilot.auth.dto.RegisterRequest;
import com.resumepilot.mocktest.dto.MockTestDtos.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MockTestIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullMockTestFlowWithInstantFeedbackCodingCheckBatch50AndIsolation() throws Exception {
        String tokenA = registerAndGetToken("Mock Candidate", "mock.candidate@example.com", "SecurePass123!");
        String tokenB = registerAndGetToken("Other Candidate", "other.candidate@example.com", "SecurePass123!");

        // Validation check: unsupported question count (15) -> 400
        CreateMockTestRequest invalidCountReq = new CreateMockTestRequest(
                null, "Java Developer", List.of("Java"), "INTERMEDIATE", 15, 2, true
        );
        mockMvc.perform(post("/api/v1/mock-tests/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidCountReq)))
                .andExpect(status().isBadRequest());

        // Start a 10-question test (8 MCQ + 2 Coding, 15m timer, instant feedback)
        CreateMockTestRequest req10 = new CreateMockTestRequest(
                null,
                "Senior Full-Stack Engineer",
                List.of("Java", "Angular", "SQL", "AWS"),
                "INTERMEDIATE",
                10,
                2,
                true
        );

        MvcResult genRes = mockMvc.perform(post("/api/v1/mock-tests/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req10)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.test.totalQuestions").value(10))
                .andExpect(jsonPath("$.data.test.mcqQuestionsCount").value(8))
                .andExpect(jsonPath("$.data.test.codingQuestionsCount").value(2))
                .andExpect(jsonPath("$.data.test.durationSeconds").value(900))
                .andExpect(jsonPath("$.data.test.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.questions.length()").value(10))
                .andReturn();

        JsonNode data10 = objectMapper.readTree(genRes.getResponse().getContentAsString()).path("data");
        long test10Id = data10.path("test").path("id").asLong();
        JsonNode q1 = data10.path("questions").get(0);
        long q1Id = q1.path("id").asLong();
        JsonNode coding1 = data10.path("questions").get(8);
        long coding1Id = coding1.path("id").asLong();
        assertThat(coding1.path("questionType").asText()).isEqualTo("CODING");

        // User B cannot access User A's test
        mockMvc.perform(get("/api/v1/mock-tests/" + test10Id)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Submit MCQ answer and verify instant correctness and explanation
        MvcResult mcqAnsRes = mockMvc.perform(post("/api/v1/mock-tests/" + test10Id + "/questions/" + q1Id + "/answer")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SubmitMcqAnswerRequest(0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.answered").value(true))
                .andExpect(jsonPath("$.data.isCorrect").isBoolean())
                .andExpect(jsonPath("$.data.correctOptionIndex").isNumber())
                .andExpect(jsonPath("$.data.explanation").isNotEmpty())
                .andReturn();
        assertThat(mcqAnsRes.getResponse().getStatus()).isEqualTo(200);

        // Submit coding answer with immediate evaluation
        SubmitCodingAnswerRequest codeReq = new SubmitCodingAnswerRequest(
                "public char solve(String s) { for (char c : s.toCharArray()) { return c; } return '_'; }",
                true
        );
        mockMvc.perform(post("/api/v1/mock-tests/" + test10Id + "/questions/" + coding1Id + "/code")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(codeReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.answered").value(true))
                .andExpect(jsonPath("$.data.isCorrect").value(true))
                .andExpect(jsonPath("$.data.codingScore").value(85))
                .andExpect(jsonPath("$.data.aiFeedback").isNotEmpty());

        // Submit final test and check improvement report and review payload
        mockMvc.perform(post("/api/v1/mock-tests/" + test10Id + "/submit")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SubmitMockTestRequest(Map.of(), Map.of()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.test.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.improvementReport.overallVerdict").isNotEmpty())
                .andExpect(jsonPath("$.data.improvementReport.skillBreakdown").isArray())
                .andExpect(jsonPath("$.data.improvementReport.improvementSuggestions").isArray())
                .andExpect(jsonPath("$.data.questions[8].referenceSolution").isNotEmpty());

        // Generate 50-question batched ADVANCED test with custom skills and 4 coding tasks
        CreateMockTestRequest req50 = new CreateMockTestRequest(
                null,
                "Staff Distributed Systems Engineer",
                List.of("Java", "Kafka", "Rust", "SQL", "AWS"),
                "ADVANCED",
                50,
                4,
                false
        );

        MvcResult res50 = mockMvc.perform(post("/api/v1/mock-tests/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req50)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.test.totalQuestions").value(50))
                .andExpect(jsonPath("$.data.test.mcqQuestionsCount").value(46))
                .andExpect(jsonPath("$.data.test.codingQuestionsCount").value(4))
                .andExpect(jsonPath("$.data.test.durationSeconds").value(4500))
                .andExpect(jsonPath("$.data.questions.length()").value(50))
                .andReturn();

        long test50Id = objectMapper.readTree(res50.getResponse().getContentAsString())
                .path("data").path("test").path("id").asLong();
        long examMcqId = objectMapper.readTree(res50.getResponse().getContentAsString())
                .path("data").path("questions").get(0).path("id").asLong();

        // In Exam Mode (instantFeedback = false), correctness stays hidden until final /submit
        mockMvc.perform(post("/api/v1/mock-tests/" + test50Id + "/questions/" + examMcqId + "/answer")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SubmitMcqAnswerRequest(0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.answered").value(true))
                .andExpect(jsonPath("$.data.correctOptionIndex").doesNotExist())
                .andExpect(jsonPath("$.data.isCorrect").doesNotExist());

        // List endpoint reflects stats
        mockMvc.perform(get("/api/v1/mock-tests")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalTests").value(2))
                .andExpect(jsonPath("$.data.completedTests").value(1));

        // Account deletion cleans up all mock tests and questions without FK issues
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
