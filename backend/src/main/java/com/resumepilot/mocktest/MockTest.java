package com.resumepilot.mocktest;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "mock_tests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MockTest extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "job_description_id")
    private Long jobDescriptionId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "job_position", nullable = false, length = 200)
    private String jobPosition;

    @Lob
    @Column(name = "skills_json", nullable = false, columnDefinition = "LONGTEXT")
    private String skillsJson;

    @Column(nullable = false, length = 40)
    private String difficulty;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions;

    @Column(name = "coding_questions_count", nullable = false)
    private int codingQuestionsCount;

    @Column(name = "mcq_questions_count", nullable = false)
    private int mcqQuestionsCount;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "instant_feedback", nullable = false)
    @Builder.Default
    private boolean instantFeedback = true;

    @Column(nullable = false, length = 40)
    @Builder.Default
    private String status = "IN_PROGRESS";

    @Column(name = "ai_model", length = 100)
    private String aiModel;

    @Column(name = "prompt_version", length = 50)
    private String promptVersion;

    @Column(name = "correct_count", nullable = false)
    @Builder.Default
    private int correctCount = 0;

    @Column(name = "wrong_count", nullable = false)
    @Builder.Default
    private int wrongCount = 0;

    @Column(name = "unanswered_count", nullable = false)
    @Builder.Default
    private int unansweredCount = 0;

    @Column(name = "score_percentage", nullable = false)
    @Builder.Default
    private int scorePercentage = 0;

    @Column(name = "coding_score_avg", nullable = false)
    @Builder.Default
    private int codingScoreAvg = 0;

    @Lob
    @Column(name = "improvement_summary", columnDefinition = "LONGTEXT")
    private String improvementSummary;

    @Lob
    @Column(name = "improvement_report_json", columnDefinition = "LONGTEXT")
    private String improvementReportJson;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "time_spent_seconds", nullable = false)
    @Builder.Default
    private int timeSpentSeconds = 0;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}
