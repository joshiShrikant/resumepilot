package com.resumepilot.mocktest.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class MockTestDtos {

    private MockTestDtos() {
    }

    public record CreateMockTestRequest(
            Long jobDescriptionId,

            @Size(max = 200)
            String jobPosition,

            @Size(max = 20)
            List<@Size(max = 80) String> skills,

            @Size(max = 40)
            String difficulty,

            @NotNull(message = "Question count is required (10, 20, 30, or 50)")
            Integer totalQuestions,

            @Min(value = 2, message = "Coding questions must be between 2 and 4")
            @Max(value = 4, message = "Coding questions must be between 2 and 4")
            Integer codingQuestionsCount,

            Boolean instantFeedback
    ) {
    }

    public record SubmitMcqAnswerRequest(
            @NotNull(message = "Selected option index is required")
            @Min(0)
            @Max(3)
            Integer selectedOptionIndex
    ) {
    }

    public record SubmitCodingAnswerRequest(
            @Size(max = 30000)
            String userCode,

            Boolean evaluateNow
    ) {
    }

    public record SubmitMockTestRequest(
            Map<Long, Integer> finalMcqAnswers,
            Map<Long, String> finalCodingAnswers
    ) {
    }

    public record MockTestQuestionDto(
            Long id,
            int questionOrder,
            String questionType,
            String topicSkill,
            String difficulty,
            String questionText,
            List<String> options,
            Integer correctOptionIndex,
            String explanation,
            String programmingLanguage,
            String starterCode,
            String sampleInput,
            String expectedOutput,
            String referenceSolution,
            Integer userSelectedOption,
            String userCode,
            boolean answered,
            Boolean isCorrect,
            Integer codingScore,
            String aiFeedback
    ) {
    }

    public record SkillBreakdownDto(
            String topicSkill,
            int correctCount,
            int wrongCount,
            int unansweredCount,
            int totalCount,
            int accuracyPct,
            String status
    ) {
    }

    public record MockTestImprovementReportDto(
            String overallVerdict,
            List<SkillBreakdownDto> skillBreakdown,
            List<String> strengths,
            List<String> weakTopics,
            List<String> improvementSuggestions,
            List<String> recommendedPracticePlan
    ) {
    }

    public record MockTestSummaryDto(
            Long id,
            Long jobDescriptionId,
            String title,
            String jobPosition,
            List<String> skills,
            String difficulty,
            int totalQuestions,
            int codingQuestionsCount,
            int mcqQuestionsCount,
            int durationSeconds,
            long remainingSeconds,
            boolean instantFeedback,
            String status,
            String aiModel,
            int correctCount,
            int wrongCount,
            int unansweredCount,
            int answeredCount,
            int scorePercentage,
            int codingScoreAvg,
            String improvementSummary,
            Instant startedAt,
            Instant expiresAt,
            Instant submittedAt,
            int timeSpentSeconds,
            Instant createdAt
    ) {
    }

    public record MockTestDetailDto(
            MockTestSummaryDto test,
            List<MockTestQuestionDto> questions,
            MockTestImprovementReportDto improvementReport
    ) {
    }

    public record MockTestListResponseDto(
            List<MockTestSummaryDto> items,
            int page,
            int size,
            long totalElements,
            int totalPages,
            long totalTests,
            long completedTests,
            int averageScorePct,
            int bestScorePct
    ) {
    }
}
