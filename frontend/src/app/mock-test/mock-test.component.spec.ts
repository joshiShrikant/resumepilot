import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { MockTestComponent } from './mock-test.component';
import { MockTestService } from '../core/services/mock-test.service';
import { JobService } from '../core/services/job.service';
import { ToastService } from '../core/services/toast.service';
import { MockTestDetail } from '../core/models/api.models';

describe('MockTestComponent', () => {
  let mockTestSpy: jasmine.SpyObj<MockTestService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  const sampleTestInProgress: MockTestDetail = {
    test: {
      id: 41,
      jobDescriptionId: null,
      title: 'Senior Java Engineer — 10Q (INTERMEDIATE)',
      jobPosition: 'Senior Java Engineer',
      skills: ['Java', 'SQL'],
      difficulty: 'INTERMEDIATE',
      totalQuestions: 10,
      codingQuestionsCount: 2,
      mcqQuestionsCount: 8,
      durationSeconds: 900,
      remainingSeconds: 890,
      instantFeedback: true,
      status: 'IN_PROGRESS',
      aiModel: 'gemini-3.6-flash',
      correctCount: 0,
      wrongCount: 0,
      unansweredCount: 2,
      answeredCount: 0,
      scorePercentage: 0,
      codingScoreAvg: 0,
      startedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 900000).toISOString(),
      createdAt: new Date().toISOString(),
      timeSpentSeconds: 0,
    },
    questions: [
      {
        id: 101,
        questionOrder: 1,
        questionType: 'MCQ',
        topicSkill: 'Java',
        difficulty: 'INTERMEDIATE',
        questionText: 'Which Java collection provides O(1) average lookup?',
        options: ['HashMap', 'LinkedList', 'TreeSet', 'Vector'],
        answered: false,
      },
      {
        id: 102,
        questionOrder: 2,
        questionType: 'CODING',
        topicSkill: 'SQL',
        difficulty: 'INTERMEDIATE',
        questionText: 'Write a SQL query returning top 5 customers.',
        options: [],
        programmingLanguage: 'sql',
        starterCode: 'SELECT * FROM orders;',
        sampleInput: 'orders table',
        expectedOutput: 'top 5 rows',
        userCode: 'SELECT * FROM orders;',
        answered: false,
      },
    ],
    improvementReport: null,
  };

  beforeEach(async () => {
    mockTestSpy = jasmine.createSpyObj('MockTestService', [
      'generate',
      'list',
      'getById',
      'submitMcqAnswer',
      'submitCodingAnswer',
      'submitTest',
      'delete',
    ]);

    mockTestSpy.list.and.returnValue(
      of({
        items: [],
        page: 0,
        size: 8,
        totalElements: 0,
        totalPages: 0,
        totalTests: 0,
        completedTests: 0,
        averageScorePct: 0,
        bestScorePct: 0,
      })
    );
    mockTestSpy.generate.and.returnValue(of(sampleTestInProgress));
    mockTestSpy.submitMcqAnswer.and.returnValue(
      of({
        ...sampleTestInProgress.questions[0],
        userSelectedOption: 0,
        answered: true,
        isCorrect: true,
        correctOptionIndex: 0,
        explanation: 'HashMap uses hashing for average O(1) lookup.',
      })
    );
    mockTestSpy.submitCodingAnswer.and.returnValue(
      of({
        ...sampleTestInProgress.questions[1],
        userCode: 'SELECT customer_id FROM orders LIMIT 5;',
        answered: true,
        isCorrect: true,
        codingScore: 90,
        aiFeedback: 'Clean SQL query returning top rows.',
      })
    );
    mockTestSpy.submitTest.and.returnValue(
      of({
        test: {
          ...sampleTestInProgress.test,
          status: 'COMPLETED',
          correctCount: 2,
          wrongCount: 0,
          unansweredCount: 0,
          scorePercentage: 100,
          codingScoreAvg: 90,
        },
        questions: [
          {
            ...sampleTestInProgress.questions[0],
            answered: true,
            isCorrect: true,
            correctOptionIndex: 0,
            userSelectedOption: 0,
          },
          {
            ...sampleTestInProgress.questions[1],
            answered: true,
            isCorrect: true,
            codingScore: 90,
            referenceSolution: 'SELECT customer_id FROM orders LIMIT 5;',
          },
        ],
        improvementReport: {
          overallVerdict: 'Excellent score!',
          skillBreakdown: [
            { topicSkill: 'SQL', correctCount: 1, wrongCount: 0, unansweredCount: 0, totalCount: 1, accuracyPct: 100, status: 'STRONG' },
          ],
          strengths: ['SQL'],
          weakTopics: [],
          improvementSuggestions: ['Try Advanced difficulty'],
          recommendedPracticePlan: ['Build more projects'],
        },
      })
    );

    const jobSpy = jasmine.createSpyObj('JobService', ['list']);
    jobSpy.list.and.returnValue(of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true }));

    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [MockTestComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: MockTestService, useValue: mockTestSpy },
        { provide: JobService, useValue: jobSpy },
        { provide: ToastService, useValue: toastSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ],
    }).compileComponents();
  });

  it('adds custom skills, starts AI mock test, evaluates MCQ/coding answers, and shows final report', () => {
    const fixture = TestBed.createComponent(MockTestComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.customSkillInput = 'Kafka, Rust';
    comp.addCustomSkill();
    expect(comp.isSkillSelected('Kafka')).toBeTrue();
    expect(comp.isSkillSelected('Rust')).toBeTrue();

    comp.selectQuestionCount(30, 3);
    expect(comp.selectedQuestionCount).toBe(30);
    expect(comp.minutesForCount(30)).toBe(45);

    comp.startMockTest();
    expect(mockTestSpy.generate).toHaveBeenCalled();
    expect(comp.activeTest()?.test.id).toBe(41);
    expect(comp.formattedRemainingTime()).toContain(':');

    // Answer MCQ and confirm instant correctness flag
    const qMcq = comp.activeTest()!.questions[0];
    comp.chooseMcqOption(qMcq, 0);
    expect(mockTestSpy.submitMcqAnswer).toHaveBeenCalledWith(41, 101, 0);
    expect(comp.activeTest()!.questions[0].isCorrect).toBeTrue();

    // Check coding solution with AI
    const qCode = comp.activeTest()!.questions[1];
    comp.setCodeBuffer(102, 'SELECT customer_id FROM orders LIMIT 5;');
    comp.checkCodeWithAi(qCode);
    expect(mockTestSpy.submitCodingAnswer).toHaveBeenCalledWith(41, 102, 'SELECT customer_id FROM orders LIMIT 5;', true);
    expect(comp.activeTest()!.questions[1].codingScore).toBe(90);

    // Finalize test
    comp.finalizeSubmit(false);
    expect(mockTestSpy.submitTest).toHaveBeenCalled();
    expect(comp.activeTest()?.test.status).toBe('COMPLETED');
    expect(comp.activeTest()?.improvementReport?.overallVerdict).toBe('Excellent score!');

    comp.ngOnDestroy();
  });
});
