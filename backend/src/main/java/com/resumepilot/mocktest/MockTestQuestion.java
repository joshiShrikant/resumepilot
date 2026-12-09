package com.resumepilot.mocktest;

import com.resumepilot.common.BaseAuditEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "mock_test_questions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MockTestQuestion extends BaseAuditEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mock_test_id", nullable = false)
    private MockTest mockTest;

    @Column(name = "question_order", nullable = false)
    private int questionOrder;

    @Column(name = "question_type", nullable = false, length = 20)
    private String questionType;

    @Column(name = "topic_skill", nullable = false, length = 120)
    private String topicSkill;

    @Column(nullable = false, length = 40)
    private String difficulty;

    @Lob
    @Column(name = "question_text", nullable = false, columnDefinition = "LONGTEXT")
    private String questionText;

    @Lob
    @Column(name = "options_json", columnDefinition = "LONGTEXT")
    private String optionsJson;

    @Column(name = "correct_option_index")
    private Integer correctOptionIndex;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String explanation;

    @Column(name = "programming_language", length = 50)
    private String programmingLanguage;

    @Lob
    @Column(name = "starter_code", columnDefinition = "LONGTEXT")
    private String starterCode;

    @Lob
    @Column(name = "sample_input", columnDefinition = "LONGTEXT")
    private String sampleInput;

    @Lob
    @Column(name = "expected_output", columnDefinition = "LONGTEXT")
    private String expectedOutput;

    @Lob
    @Column(name = "reference_solution", columnDefinition = "LONGTEXT")
    private String referenceSolution;

    @Column(name = "user_selected_option")
    private Integer userSelectedOption;

    @Lob
    @Column(name = "user_code", columnDefinition = "LONGTEXT")
    private String userCode;

    @Column(nullable = false)
    @Builder.Default
    private boolean answered = false;

    @Column(name = "is_correct")
    private Boolean isCorrect;

    @Column(name = "coding_score")
    private Integer codingScore;

    @Lob
    @Column(name = "ai_feedback", columnDefinition = "LONGTEXT")
    private String aiFeedback;
}
