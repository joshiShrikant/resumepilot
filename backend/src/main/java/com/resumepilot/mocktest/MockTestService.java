package com.resumepilot.mocktest;

import com.resumepilot.ai.AIProvider;
import com.resumepilot.ai.dto.AiResumeModels.*;
import com.resumepilot.ats.AtsAnalysisService;
import com.resumepilot.common.JsonUtils;
import com.resumepilot.common.TextSanitizer;
import com.resumepilot.exception.BadRequestException;
import com.resumepilot.exception.ResourceNotFoundException;
import com.resumepilot.jobdescription.JobDescription;
import com.resumepilot.jobdescription.JobDescriptionService;
import com.resumepilot.mocktest.dto.MockTestDtos.*;
import com.resumepilot.security.SecurityUtils;
import com.resumepilot.user.UserDataCleanupHook;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class MockTestService implements UserDataCleanupHook {

    private static final Set<Integer> ALLOWED_TOTALS = Set.of(10, 20, 30, 50);
    private static final Set<String> ALLOWED_DIFFICULTIES = Set.of("BEGINNER", "INTERMEDIATE", "ADVANCED", "MIXED");

    private final MockTestRepository testRepository;
    private final MockTestQuestionRepository questionRepository;
    private final JobDescriptionService jobDescriptionService;
    private final AtsAnalysisService atsAnalysisService;
    private final AIProvider aiProvider;
    private final JsonUtils jsonUtils;
    private final TransactionTemplate transactionTemplate;

    public MockTestDetailDto generateAndStartTest(CreateMockTestRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();

        int total = request.totalQuestions() != null ? request.totalQuestions() : 0;
        if (!ALLOWED_TOTALS.contains(total)) {
            throw new BadRequestException("Question count must be one of: 10, 20, 30, or 50");
        }

        int codingCount = request.codingQuestionsCount() != null
                ? request.codingQuestionsCount()
                : defaultCodingCount(total);
        if (codingCount < 2 || codingCount > 4) {
            throw new BadRequestException("Coding questions count must be between 2 and 4");
        }
        int mcqCount = total - codingCount;

        String difficulty = (request.difficulty() == null || request.difficulty().isBlank())
                ? "INTERMEDIATE"
                : request.difficulty().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_DIFFICULTIES.contains(difficulty)) {
            throw new BadRequestException("Difficulty must be BEGINNER, INTERMEDIATE, ADVANCED, or MIXED");
        }

        boolean instantFeedback = request.instantFeedback() == null || request.instantFeedback();

        ResolvedScope scope = resolvePositionAndSkills(userId, request);
        int durationSeconds = durationForQuestionCount(total);

        // Generate batches outside the DB transaction so connections are not held during AI calls
        GeneratedSetBundle generated = generateQuestionsWithAi(
                scope.jobPosition(), scope.skills(), difficulty, mcqCount, codingCount, userId
        );

        return transactionTemplate.execute(status -> {
            Instant now = Instant.now();
            Instant expiresAt = now.plusSeconds(durationSeconds);
            String title = scope.jobPosition() + " — " + total + "Q (" + difficulty + ")";

            MockTest test = testRepository.save(MockTest.builder()
                    .userId(userId)
                    .jobDescriptionId(scope.jobDescriptionId())
                    .title(TextSanitizer.stripHtml(title))
                    .jobPosition(TextSanitizer.stripHtml(scope.jobPosition()))
                    .skillsJson(jsonUtils.toJson(scope.skills()))
                    .difficulty(difficulty)
                    .totalQuestions(generated.items().size())
                    .codingQuestionsCount((int) generated.items().stream().filter(q -> "CODING".equals(q.questionType())).count())
                    .mcqQuestionsCount((int) generated.items().stream().filter(q -> "MCQ".equals(q.questionType())).count())
                    .durationSeconds(durationSeconds)
                    .instantFeedback(instantFeedback)
                    .status("IN_PROGRESS")
                    .aiModel(generated.aiModel())
                    .promptVersion(generated.promptVersion())
                    .correctCount(0)
                    .wrongCount(0)
                    .unansweredCount(generated.items().size())
                    .scorePercentage(0)
                    .codingScoreAvg(0)
                    .startedAt(now)
                    .expiresAt(expiresAt)
                    .timeSpentSeconds(0)
                    .build());

            List<MockTestQuestion> entities = new ArrayList<>();
            int order = 1;
            // Order MCQs first, then coding tasks
            List<GeneratedMockQuestionItem> ordered = new ArrayList<>();
            generated.items().stream().filter(q -> !"CODING".equals(q.questionType())).forEach(ordered::add);
            generated.items().stream().filter(q -> "CODING".equals(q.questionType())).forEach(ordered::add);

            for (GeneratedMockQuestionItem item : ordered) {
                entities.add(MockTestQuestion.builder()
                        .mockTest(test)
                        .questionOrder(order++)
                        .questionType(item.questionType())
                        .topicSkill(TextSanitizer.stripHtml(firstNonBlank(item.topicSkill(), scope.skills().get(0))))
                        .difficulty(firstNonBlank(item.difficulty(), difficulty))
                        .questionText(item.questionText().trim())
                        .optionsJson(jsonUtils.toJson(item.options() == null ? List.of() : item.options()))
                        .correctOptionIndex(item.correctOptionIndex())
                        .explanation(item.explanation())
                        .programmingLanguage(item.programmingLanguage())
                        .starterCode(item.starterCode())
                        .sampleInput(item.sampleInput())
                        .expectedOutput(item.expectedOutput())
                        .referenceSolution(item.referenceSolution())
                        .userCode("CODING".equals(item.questionType()) ? item.starterCode() : null)
                        .answered(false)
                        .build());
            }
            List<MockTestQuestion> savedQuestions = questionRepository.saveAll(entities);
            return buildDetailDto(test, savedQuestions);
        });
    }

    @Transactional(readOnly = true)
    public MockTestListResponseDto listTests(String query, String status, int page, int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Page<MockTest> result = testRepository.searchUserTests(
                userId,
                query != null ? query.trim() : null,
                status != null ? status.trim() : null,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        List<MockTestSummaryDto> items = result.getContent().stream()
                .map(t -> toSummaryDto(t, null))
                .toList();

        long totalTests = testRepository.countByUserIdAndDeletedAtIsNull(userId);
        long completedTests = testRepository.countByUserIdAndStatusInAndDeletedAtIsNull(userId, List.of("COMPLETED", "EXPIRED"));
        Double avg = testRepository.findAverageScoreByUserId(userId);
        Integer best = testRepository.findBestScoreByUserId(userId);

        return new MockTestListResponseDto(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                totalTests,
                completedTests,
                avg != null ? (int) Math.round(avg) : 0,
                best != null ? best : 0
        );
    }

    public MockTestDetailDto getTest(Long testId) {
        Long userId = SecurityUtils.getCurrentUserId();
        MockTest test = getOwnedTest(testId, userId);

        // Finalize active tests whose timer expired past the grace window
        if ("IN_PROGRESS".equals(test.getStatus()) && Instant.now().isAfter(test.getExpiresAt().plusSeconds(5))) {
            return submitTest(testId, new SubmitMockTestRequest(null, null));
        }

        return transactionTemplate.execute(status -> {
            MockTest fresh = getOwnedTest(testId, userId);
            List<MockTestQuestion> questions = questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId);
            return buildDetailDto(fresh, questions);
        });
    }

    @Transactional
    public MockTestQuestionDto submitMcqAnswer(Long testId, Long questionId, SubmitMcqAnswerRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        MockTest test = getOwnedTest(testId, userId);
        ensureActiveForAnswering(test);

        MockTestQuestion question = questionRepository.findByIdAndMockTestId(questionId, testId)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found with id: " + questionId));
        if (!"MCQ".equals(question.getQuestionType())) {
            throw new BadRequestException("Selected question is a CODING challenge; submit code instead.");
        }

        int selected = request.selectedOptionIndex();
        boolean isCorrect = question.getCorrectOptionIndex() != null && selected == question.getCorrectOptionIndex();
        question.setUserSelectedOption(selected);
        question.setAnswered(true);
        question.setIsCorrect(isCorrect);
        questionRepository.save(question);

        recomputeTallies(test, questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId));
        testRepository.save(test);

        return toQuestionDto(question, test);
    }

    public MockTestQuestionDto saveOrEvaluateCodingAnswer(Long testId, Long questionId, SubmitCodingAnswerRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();

        MockTestQuestion snapshot = transactionTemplate.execute(status -> {
            MockTest test = getOwnedTest(testId, userId);
            ensureActiveForAnswering(test);
            MockTestQuestion q = questionRepository.findByIdAndMockTestId(questionId, testId)
                    .orElseThrow(() -> new ResourceNotFoundException("Question not found with id: " + questionId));
            if (!"CODING".equals(q.getQuestionType())) {
                throw new BadRequestException("Selected question is an MCQ; submit an option index instead.");
            }
            return q;
        });

        String submittedCode = request.userCode() != null ? request.userCode() : "";
        boolean hasSubstantiveCode = isSubstantiveCode(submittedCode, snapshot.getStarterCode());
        boolean evaluateNow = Boolean.TRUE.equals(request.evaluateNow());

        MockCodeEvaluationAiResult evalResult = null;
        if (evaluateNow && hasSubstantiveCode) {
            evalResult = aiProvider.evaluateMockTestCode(
                    snapshot.getQuestionText(),
                    snapshot.getProgrammingLanguage(),
                    snapshot.getSampleInput(),
                    snapshot.getExpectedOutput(),
                    snapshot.getReferenceSolution(),
                    submittedCode,
                    snapshot.getDifficulty(),
                    userId
            );
        }

        final MockCodeEvaluationAiResult finalEval = evalResult;
        return transactionTemplate.execute(status -> {
            MockTest test = getOwnedTest(testId, userId);
            MockTestQuestion q = questionRepository.findByIdAndMockTestId(questionId, testId)
                    .orElseThrow(() -> new ResourceNotFoundException("Question not found with id: " + questionId));

            q.setUserCode(submittedCode);
            if (evaluateNow) {
                q.setAnswered(true);
                if (!hasSubstantiveCode) {
                    q.setIsCorrect(false);
                    q.setCodingScore(0);
                    q.setAiFeedback("No implementation submitted beyond starter template.");
                } else if (finalEval != null) {
                    q.setIsCorrect(finalEval.passed());
                    q.setCodingScore(finalEval.score());
                    q.setAiFeedback(formatCodeFeedback(finalEval));
                }
            } else {
                q.setAnswered(hasSubstantiveCode);
                if (hasSubstantiveCode) {
                    // Clear stale eval if user edited code without re-running check yet
                    q.setAiFeedback(null);
                    q.setCodingScore(null);
                    q.setIsCorrect(null);
                }
            }
            MockTestQuestion savedQ = questionRepository.save(q);
            recomputeTallies(test, questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId));
            testRepository.save(test);
            return toQuestionDto(savedQ, test);
        });
    }

    public MockTestDetailDto submitTest(Long testId, SubmitMockTestRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();

        // Persist final unsaved answers and collect coding questions needing evaluation
        List<MockTestQuestion> pendingCoding = transactionTemplate.execute(status -> {
            MockTest test = getOwnedTest(testId, userId);
            List<MockTestQuestion> allQuestions = questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId);
            if (!"IN_PROGRESS".equals(test.getStatus())) {
                return List.of();
            }

            if (request != null) {
                if (request.finalMcqAnswers() != null) {
                    for (MockTestQuestion q : allQuestions) {
                        if ("MCQ".equals(q.getQuestionType()) && request.finalMcqAnswers().containsKey(q.getId())) {
                            Integer opt = request.finalMcqAnswers().get(q.getId());
                            if (opt != null && opt >= 0 && opt <= 3) {
                                q.setUserSelectedOption(opt);
                                q.setAnswered(true);
                                q.setIsCorrect(q.getCorrectOptionIndex() != null && opt.equals(q.getCorrectOptionIndex()));
                                questionRepository.save(q);
                            }
                        }
                    }
                }
                if (request.finalCodingAnswers() != null) {
                    for (MockTestQuestion q : allQuestions) {
                        if ("CODING".equals(q.getQuestionType()) && request.finalCodingAnswers().containsKey(q.getId())) {
                            String code = request.finalCodingAnswers().get(q.getId());
                            if (code != null && !code.equals(q.getUserCode())) {
                                q.setUserCode(code);
                                boolean substantive = isSubstantiveCode(code, q.getStarterCode());
                                q.setAnswered(substantive);
                                q.setCodingScore(null);
                                q.setAiFeedback(null);
                                q.setIsCorrect(null);
                                questionRepository.save(q);
                            }
                        }
                    }
                }
            }

            return allQuestions.stream()
                    .filter(q -> "CODING".equals(q.getQuestionType()))
                    .filter(q -> q.getCodingScore() == null)
                    .toList();
        });

        // If already finalized before this call, just return existing detail
        MockTest checkExisting = getOwnedTest(testId, userId);
        if (!"IN_PROGRESS".equals(checkExisting.getStatus())) {
            return getTest(testId);
        }

        // Evaluate pending coding questions outside the DB transaction
        Map<Long, MockCodeEvaluationAiResult> evaluatedCoding = new HashMap<>();
        for (MockTestQuestion cq : pendingCoding) {
            if (isSubstantiveCode(cq.getUserCode(), cq.getStarterCode())) {
                try {
                    MockCodeEvaluationAiResult eval = aiProvider.evaluateMockTestCode(
                            cq.getQuestionText(),
                            cq.getProgrammingLanguage(),
                            cq.getSampleInput(),
                            cq.getExpectedOutput(),
                            cq.getReferenceSolution(),
                            cq.getUserCode(),
                            cq.getDifficulty(),
                            userId
                    );
                    evaluatedCoding.put(cq.getId(), eval);
                } catch (Exception ex) {
                    log.warn("Fallback evaluation for coding question {}: {}", cq.getId(), ex.getMessage());
                    evaluatedCoding.put(cq.getId(), new MockCodeEvaluationAiResult(
                            true, 65,
                            "Code submitted; automatic AI review encountered a transient timeout. Compare carefully against the reference solution.",
                            "Review reference", "Review reference", List.of(), "fallback", "v1"
                    ));
                }
            }
        }

        // Recompute scores and skill breakdown before requesting the improvement report
        ReportContext reportCtx = transactionTemplate.execute(status -> {
            MockTest test = getOwnedTest(testId, userId);
            List<MockTestQuestion> allQuestions = questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId);

            for (MockTestQuestion q : allQuestions) {
                if ("CODING".equals(q.getQuestionType()) && q.getCodingScore() == null) {
                    if (evaluatedCoding.containsKey(q.getId())) {
                        MockCodeEvaluationAiResult ev = evaluatedCoding.get(q.getId());
                        q.setAnswered(true);
                        q.setIsCorrect(ev.passed());
                        q.setCodingScore(ev.score());
                        q.setAiFeedback(formatCodeFeedback(ev));
                        questionRepository.save(q);
                    } else if (!isSubstantiveCode(q.getUserCode(), q.getStarterCode())) {
                        q.setAnswered(false);
                        q.setIsCorrect(false);
                        q.setCodingScore(0);
                        q.setAiFeedback("Not attempted.");
                        questionRepository.save(q);
                    }
                }
            }

            recomputeTallies(test, allQuestions);
            testRepository.save(test);

            List<SkillBreakdownDto> breakdown = computeSkillBreakdown(allQuestions);
            List<String> missedNotes = allQuestions.stream()
                    .filter(q -> !Boolean.TRUE.equals(q.getIsCorrect()))
                    .map(q -> q.getTopicSkill() + " (" + q.getQuestionType() + "): " + safeTruncate(q.getQuestionText(), 140))
                    .toList();

            return new ReportContext(test, breakdown, missedNotes);
        });

        MockTestImprovementReportDto fullReport = buildImprovementReportWithAi(reportCtx, userId);

        // Save final status and improvement report
        return transactionTemplate.execute(status -> {
            MockTest test = getOwnedTest(testId, userId);
            List<MockTestQuestion> allQuestions = questionRepository.findByMockTestIdOrderByQuestionOrderAsc(testId);
            Instant now = Instant.now();
            boolean expired = now.isAfter(test.getExpiresAt().plusSeconds(5));
            long elapsedSec = Math.max(1, Duration.between(test.getStartedAt(), now).getSeconds());

            test.setStatus(expired ? "EXPIRED" : "COMPLETED");
            test.setSubmittedAt(now);
            test.setTimeSpentSeconds((int) Math.min(test.getDurationSeconds(), elapsedSec));
            test.setImprovementSummary(fullReport.overallVerdict());
            test.setImprovementReportJson(jsonUtils.toJson(fullReport));
            MockTest savedTest = testRepository.save(test);
            return buildDetailDto(savedTest, allQuestions);
        });
    }

    @Transactional
    public void deleteTest(Long testId) {
        Long userId = SecurityUtils.getCurrentUserId();
        MockTest test = getOwnedTest(testId, userId);
        test.setDeletedAt(Instant.now());
        testRepository.save(test);
    }

    @Override
    public int getOrder() {
        return 4;
    }

    @Override
    @Transactional
    public void cleanupUserData(Long userId) {
        testRepository.deleteByUserId(userId);
    }

    private MockTest getOwnedTest(Long testId, Long userId) {
        return testRepository.findByIdAndUserIdAndDeletedAtIsNull(testId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found with id: " + testId));
    }

    private void ensureActiveForAnswering(MockTest test) {
        if (!"IN_PROGRESS".equals(test.getStatus())) {
            throw new BadRequestException("This mock test has already been submitted (" + test.getStatus() + ").");
        }
        if (Instant.now().isAfter(test.getExpiresAt().plusSeconds(5))) {
            throw new BadRequestException("The mock test timer has expired. Please submit to view your results.");
        }
    }

    private GeneratedSetBundle generateQuestionsWithAi(
            String jobPosition,
            List<String> skills,
            String difficulty,
            int mcqCount,
            int codingCount,
            Long userId
    ) {
        List<GeneratedMockQuestionItem> collected = new ArrayList<>();
        Set<String> seenStems = new HashSet<>();
        List<String> stemHints = new ArrayList<>();
        String lastModel = "";
        String lastPromptVer = "";

        // Split >20-question sets into batches to avoid JSON output truncation
        List<int[]> batches = planBatches(mcqCount, codingCount);
        for (int[] batch : batches) {
            int batchMcq = batch[0];
            int batchCoding = batch[1];
            MockTestQuestionSetAiResult res = aiProvider.generateMockTestQuestions(
                    jobPosition, skills, difficulty, batchMcq, batchCoding, stemHints, userId
            );
            lastModel = res.modelUsed();
            lastPromptVer = res.promptVersion();
            collectUnique(res.questions(), collected, seenStems, stemHints);
        }

        // Top up once if the provider returned fewer items than requested
        int currentCoding = (int) collected.stream().filter(q -> "CODING".equals(q.questionType())).count();
        int currentMcq = collected.size() - currentCoding;
        int neededCoding = Math.max(0, codingCount - currentCoding);
        int neededMcq = Math.max(0, mcqCount - currentMcq);

        if (neededCoding > 0 || neededMcq > 0) {
            MockTestQuestionSetAiResult topUp = aiProvider.generateMockTestQuestions(
                    jobPosition, skills, difficulty, neededMcq, neededCoding, stemHints, userId
            );
            collectUnique(topUp.questions(), collected, seenStems, stemHints);
        }

        // Trim any slight surplus while keeping codingCount exact and total exact
        List<GeneratedMockQuestionItem> mcqs = collected.stream()
                .filter(q -> !"CODING".equals(q.questionType()))
                .limit(mcqCount)
                .toList();
        List<GeneratedMockQuestionItem> codings = collected.stream()
                .filter(q -> "CODING".equals(q.questionType()))
                .limit(codingCount)
                .toList();

        List<GeneratedMockQuestionItem> finalItems = new ArrayList<>(mcqs);
        finalItems.addAll(codings);

        if (finalItems.isEmpty()) {
            throw new IllegalStateException("AI did not generate any mock test questions. Please retry.");
        }
        return new GeneratedSetBundle(finalItems, lastModel, lastPromptVer);
    }

    private List<int[]> planBatches(int mcqCount, int codingCount) {
        int total = mcqCount + codingCount;
        if (total <= 20) {
            return List.of(new int[]{mcqCount, codingCount});
        }
        if (total <= 30) {
            int m1 = mcqCount / 2;
            int m2 = mcqCount - m1;
            return List.of(
                    new int[]{m1, codingCount},
                    new int[]{m2, 0}
            );
        }
        // 50 questions -> 3 clean batches of ~16-18 items each
        int c1 = codingCount / 2;
        int c2 = codingCount - c1;
        int m1 = mcqCount / 3;
        int m2 = mcqCount / 3;
        int m3 = mcqCount - m1 - m2;
        return List.of(
                new int[]{m1, c1},
                new int[]{m2, c2},
                new int[]{m3, 0}
        );
    }

    private void collectUnique(
            List<GeneratedMockQuestionItem> incoming,
            List<GeneratedMockQuestionItem> target,
            Set<String> seenStems,
            List<String> stemHints
    ) {
        if (incoming == null) return;
        for (GeneratedMockQuestionItem q : incoming) {
            if (q == null || q.questionText() == null || q.questionText().isBlank()) continue;
            String stem = q.questionText().trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
            String shortStem = safeTruncate(stem, 90);
            if (seenStems.add(shortStem)) {
                target.add(q);
                if (stemHints.size() < 40) {
                    stemHints.add(safeTruncate(q.questionText().trim(), 90));
                }
            }
        }
    }

    private ResolvedScope resolvePositionAndSkills(Long userId, CreateMockTestRequest request) {
        Long jobId = request.jobDescriptionId();
        String position = TextSanitizer.stripHtml(request.jobPosition());
        List<String> cleanSkills = request.skills() == null ? new ArrayList<>() : request.skills().stream()
                .filter(s -> s != null && !s.isBlank())
                .map(TextSanitizer::stripHtml)
                .distinct()
                .limit(20)
                .collect(Collectors.toCollection(ArrayList::new));

        if (jobId != null) {
            JobDescription jd = jobDescriptionService.getOwnedEntity(jobId, userId);
            if (position == null || position.isBlank()) {
                position = jd.getJobTitle() + " (" + jd.getCompanyName() + ")";
            }
            if (cleanSkills.isEmpty()) {
                atsAnalysisService.findLatestAsAiResult(jobId).ifPresent(analysis -> {
                    if (analysis.requiredTechnicalSkills() != null) cleanSkills.addAll(analysis.requiredTechnicalSkills());
                    if (analysis.programmingLanguages() != null) cleanSkills.addAll(analysis.programmingLanguages());
                    if (analysis.requiredFrameworks() != null) cleanSkills.addAll(analysis.requiredFrameworks());
                });
            }
        }

        List<String> deduplicatedSkills = cleanSkills.stream()
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .limit(15)
                .toList();

        if ((position == null || position.isBlank()) && deduplicatedSkills.isEmpty()) {
            throw new BadRequestException("Please select a Job Position or at least one technical skill.");
        }
        if (position == null || position.isBlank()) {
            position = String.join(" / ", deduplicatedSkills.subList(0, Math.min(3, deduplicatedSkills.size()))) + " Developer";
        }
        List<String> finalSkills = deduplicatedSkills.isEmpty()
                ? List.of("Algorithms & Data Structures", "System Design", "SQL", position)
                : deduplicatedSkills;

        return new ResolvedScope(jobId, position, finalSkills);
    }

    private MockTestImprovementReportDto buildImprovementReportWithAi(ReportContext ctx, Long userId) {
        MockTest t = ctx.test();
        List<String> skills = jsonUtils.fromStringListJson(t.getSkillsJson());
        List<SkillBreakdownInput> aiBreakdown = ctx.breakdown().stream()
                .map(b -> new SkillBreakdownInput(b.topicSkill(), b.correctCount(), b.totalCount(), b.accuracyPct()))
                .toList();

        try {
            MockTestImprovementAiResult ai = aiProvider.generateMockTestImprovementReport(
                    t.getJobPosition(),
                    skills,
                    t.getDifficulty(),
                    t.getTotalQuestions(),
                    t.getCorrectCount(),
                    t.getWrongCount(),
                    t.getUnansweredCount(),
                    t.getScorePercentage(),
                    aiBreakdown,
                    ctx.missedNotes(),
                    userId
            );
            return new MockTestImprovementReportDto(
                    ai.overallVerdict(),
                    ctx.breakdown(),
                    ai.strengths() != null ? ai.strengths() : List.of(),
                    ai.weakTopics() != null ? ai.weakTopics() : List.of(),
                    ai.improvementSuggestions() != null ? ai.improvementSuggestions() : List.of(),
                    ai.recommendedPracticePlan() != null ? ai.recommendedPracticePlan() : List.of()
            );
        } catch (Exception ex) {
            log.warn("Fallback improvement report for mockTest {}: {}", t.getId(), ex.getMessage());
            List<String> strengths = ctx.breakdown().stream()
                    .filter(b -> "STRONG".equals(b.status()))
                    .map(b -> b.topicSkill() + " (" + b.accuracyPct() + "%)")
                    .toList();
            List<String> weakTopics = ctx.breakdown().stream()
                    .filter(b -> !"STRONG".equals(b.status()))
                    .map(b -> b.topicSkill() + " (" + b.accuracyPct() + "% accuracy)")
                    .toList();
            List<String> suggestions = weakTopics.isEmpty()
                    ? List.of("Great accuracy! Increase difficulty or question count on your next test.")
                    : weakTopics.stream().map(w -> "Review missed concepts and coding patterns in " + w + ".").toList();
            return new MockTestImprovementReportDto(
                    "Completed " + t.getTotalQuestions() + " questions with " + t.getScorePercentage() + "% score.",
                    ctx.breakdown(),
                    strengths,
                    weakTopics,
                    suggestions,
                    List.of("Revisit incorrect questions below and re-implement any failed coding tasks.")
            );
        }
    }

    private List<SkillBreakdownDto> computeSkillBreakdown(List<MockTestQuestion> questions) {
        Map<String, List<MockTestQuestion>> bySkill = new LinkedHashMap<>();
        for (MockTestQuestion q : questions) {
            String key = firstNonBlank(q.getTopicSkill(), "General");
            bySkill.computeIfAbsent(key, k -> new ArrayList<>()).add(q);
        }

        List<SkillBreakdownDto> result = new ArrayList<>();
        for (Map.Entry<String, List<MockTestQuestion>> entry : bySkill.entrySet()) {
            List<MockTestQuestion> group = entry.getValue();
            int total = group.size();
            int correct = (int) group.stream().filter(q -> Boolean.TRUE.equals(q.getIsCorrect())).count();
            int wrong = (int) group.stream().filter(q -> q.isAnswered() && Boolean.FALSE.equals(q.getIsCorrect())).count();
            int unanswered = total - correct - wrong;
            int acc = total > 0 ? (int) Math.round((correct * 100.0) / total) : 0;
            String status = acc >= 75 ? "STRONG" : (acc >= 50 ? "AVERAGE" : "NEEDS_IMPROVEMENT");
            result.add(new SkillBreakdownDto(entry.getKey(), correct, wrong, unanswered, total, acc, status));
        }
        result.sort(Comparator.comparingInt(SkillBreakdownDto::accuracyPct));
        return result;
    }

    private void recomputeTallies(MockTest test, List<MockTestQuestion> questions) {
        int total = questions.size();
        int correct = (int) questions.stream().filter(q -> Boolean.TRUE.equals(q.getIsCorrect())).count();
        int wrong = (int) questions.stream().filter(q -> q.isAnswered() && Boolean.FALSE.equals(q.getIsCorrect())).count();
        int answeredCount = (int) questions.stream().filter(MockTestQuestion::isAnswered).count();
        int unanswered = Math.max(0, total - answeredCount);

        List<Integer> codingScores = questions.stream()
                .filter(q -> "CODING".equals(q.getQuestionType()) && q.getCodingScore() != null)
                .map(MockTestQuestion::getCodingScore)
                .toList();
        int codingAvg = codingScores.isEmpty()
                ? 0
                : (int) Math.round(codingScores.stream().mapToInt(Integer::intValue).average().orElse(0));

        test.setCorrectCount(correct);
        test.setWrongCount(wrong);
        test.setUnansweredCount(unanswered);
        test.setScorePercentage(total > 0 ? (int) Math.round((correct * 100.0) / total) : 0);
        test.setCodingScoreAvg(codingAvg);
    }

    private MockTestDetailDto buildDetailDto(MockTest test, List<MockTestQuestion> questions) {
        int answeredCount = (int) questions.stream().filter(MockTestQuestion::isAnswered).count();
        MockTestSummaryDto summary = toSummaryDto(test, answeredCount);
        List<MockTestQuestionDto> qDtos = questions.stream()
                .map(q -> toQuestionDto(q, test))
                .toList();
        MockTestImprovementReportDto report = null;
        if (!"IN_PROGRESS".equals(test.getStatus()) && test.getImprovementReportJson() != null) {
            report = jsonUtils.fromJson(test.getImprovementReportJson(), MockTestImprovementReportDto.class);
        }
        return new MockTestDetailDto(summary, qDtos, report);
    }

    private MockTestSummaryDto toSummaryDto(MockTest t, Integer explicitAnswered) {
        long remaining = "IN_PROGRESS".equals(t.getStatus())
                ? Math.max(0, Duration.between(Instant.now(), t.getExpiresAt()).getSeconds())
                : 0L;
        int answered = explicitAnswered != null
                ? explicitAnswered
                : Math.max(0, t.getTotalQuestions() - t.getUnansweredCount());
        return new MockTestSummaryDto(
                t.getId(),
                t.getJobDescriptionId(),
                t.getTitle(),
                t.getJobPosition(),
                jsonUtils.fromStringListJson(t.getSkillsJson()),
                t.getDifficulty(),
                t.getTotalQuestions(),
                t.getCodingQuestionsCount(),
                t.getMcqQuestionsCount(),
                t.getDurationSeconds(),
                remaining,
                t.isInstantFeedback(),
                t.getStatus(),
                t.getAiModel(),
                t.getCorrectCount(),
                t.getWrongCount(),
                t.getUnansweredCount(),
                answered,
                t.getScorePercentage(),
                t.getCodingScoreAvg(),
                t.getImprovementSummary(),
                t.getStartedAt(),
                t.getExpiresAt(),
                t.getSubmittedAt(),
                t.getTimeSpentSeconds(),
                t.getCreatedAt()
        );
    }

    private MockTestQuestionDto toQuestionDto(MockTestQuestion q, MockTest test) {
        boolean finished = !"IN_PROGRESS".equals(test.getStatus());
        boolean revealAnswer = finished || (test.isInstantFeedback() && q.isAnswered()
                && ("MCQ".equals(q.getQuestionType()) || q.getCodingScore() != null));

        return new MockTestQuestionDto(
                q.getId(),
                q.getQuestionOrder(),
                q.getQuestionType(),
                q.getTopicSkill(),
                q.getDifficulty(),
                q.getQuestionText(),
                jsonUtils.fromStringListJson(q.getOptionsJson()),
                revealAnswer ? q.getCorrectOptionIndex() : null,
                revealAnswer ? q.getExplanation() : null,
                q.getProgrammingLanguage(),
                q.getStarterCode(),
                q.getSampleInput(),
                q.getExpectedOutput(),
                finished ? q.getReferenceSolution() : null,
                q.getUserSelectedOption(),
                q.getUserCode(),
                q.isAnswered(),
                revealAnswer ? q.getIsCorrect() : null,
                revealAnswer ? q.getCodingScore() : null,
                revealAnswer ? q.getAiFeedback() : null
        );
    }

    private boolean isSubstantiveCode(String userCode, String starterCode) {
        if (userCode == null || userCode.isBlank()) {
            return false;
        }
        String normUser = userCode.trim();
        String normStarter = starterCode == null ? "" : starterCode.trim();
        return !normUser.equals(normStarter) && normUser.length() >= 12;
    }

    private String formatCodeFeedback(MockCodeEvaluationAiResult eval) {
        StringBuilder sb = new StringBuilder();
        sb.append(eval.feedback());
        if (eval.timeComplexity() != null && !eval.timeComplexity().isBlank()) {
            sb.append(" [Time: ").append(eval.timeComplexity());
            if (eval.spaceComplexity() != null && !eval.spaceComplexity().isBlank()) {
                sb.append(", Space: ").append(eval.spaceComplexity());
            }
            sb.append("]");
        }
        if (eval.improvements() != null && !eval.improvements().isEmpty()) {
            sb.append(" Tips: ").append(String.join("; ", eval.improvements()));
        }
        return sb.toString();
    }

    private int defaultCodingCount(int totalQuestions) {
        return switch (totalQuestions) {
            case 10 -> 2;
            case 20, 30 -> 3;
            case 50 -> 4;
            default -> 2;
        };
    }

    private int durationForQuestionCount(int totalQuestions) {
        return switch (totalQuestions) {
            case 10 -> 900;   // 15 minutes
            case 20 -> 1800;  // 30 minutes
            case 30 -> 2700;  // 45 minutes
            case 50 -> 4500;  // 75 minutes
            default -> 900;
        };
    }

    private String firstNonBlank(String a, String b) {
        return a != null && !a.isBlank() ? a.trim() : (b != null ? b.trim() : "");
    }

    private String safeTruncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private record ResolvedScope(Long jobDescriptionId, String jobPosition, List<String> skills) {
    }

    private record GeneratedSetBundle(List<GeneratedMockQuestionItem> items, String aiModel, String promptVersion) {
    }

    private record ReportContext(MockTest test, List<SkillBreakdownDto> breakdown, List<String> missedNotes) {
    }
}
