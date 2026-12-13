import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MockTestService } from '../core/services/mock-test.service';
import { JobService } from '../core/services/job.service';
import { ToastService } from '../core/services/toast.service';
import {
  JobDescription,
  MockTestDetail,
  MockTestQuestion,
  MockTestSummary,
} from '../core/models/api.models';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';

const POPULAR_SKILLS = [
  'Java',
  'Spring Boot',
  'Angular',
  'React',
  'SQL',
  'AWS',
  'TypeScript',
  'JavaScript',
  'Python',
  'Node.js',
  'Docker',
  'Kubernetes',
  'PostgreSQL',
  'Microservices',
  'System Design',
  'REST API',
];

@Component({
  selector: 'app-mock-test',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatProgressBarModule,
    MatPaginatorModule,
    MatTooltipModule,
    EmptyStateComponent,
  ],
  templateUrl: './mock-test.component.html',
  styleUrl: './mock-test.component.scss',
})
export class MockTestComponent implements OnInit, OnDestroy {
  private readonly mockTestService = inject(MockTestService);
  private readonly jobService = inject(JobService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);

  readonly difficultyOptions = [
    { value: 'BEGINNER', label: 'Beginner', sub: 'Junior / Core' },
    { value: 'INTERMEDIATE', label: 'Intermediate', sub: 'Mid-Level Prod' },
    { value: 'ADVANCED', label: 'Advanced', sub: 'Senior / System' },
    { value: 'MIXED', label: 'Mixed', sub: 'Progressive' },
  ];

  readonly questionCountOptions = [
    { count: 10, minutes: 15, defaultCoding: 2 },
    { count: 20, minutes: 30, defaultCoding: 3 },
    { count: 30, minutes: 45, defaultCoding: 3 },
    { count: 50, minutes: 75, defaultCoding: 4 },
  ];

  readonly presetSkills = signal<string[]>([...POPULAR_SKILLS]);
  readonly selectedSkills = signal<string[]>(['Java', 'Spring Boot', 'Angular', 'SQL']);
  readonly savedJobs = signal<JobDescription[]>([]);

  readonly generating = signal(false);
  readonly loadingHistory = signal(true);
  readonly savingAnswer = signal(false);
  readonly evaluatingCode = signal(false);
  readonly submittingTest = signal(false);

  readonly historyItems = signal<MockTestSummary[]>([]);
  readonly totalHistoryElements = signal(0);
  readonly historyPageIndex = signal(0);
  readonly historyPageSize = 8;
  readonly totalTestsStat = signal(0);
  readonly completedTestsStat = signal(0);
  readonly averageScoreStat = signal(0);
  readonly bestScoreStat = signal(0);

  readonly activeTest = signal<MockTestDetail | null>(null);
  readonly currentQuestionIndex = signal(0);
  readonly remainingSeconds = signal(0);
  readonly paletteFilter = signal<'ALL' | 'MCQ' | 'CODING' | 'UNANSWERED'>('ALL');
  readonly reviewFilter = signal<'ALL' | 'WRONG' | 'CORRECT' | 'CODING'>('ALL');

  selectedJobId: number | null = null;
  jobPositionInput = 'Senior Full-Stack Software Engineer';
  customSkillInput = '';
  selectedDifficulty = 'INTERMEDIATE';
  selectedQuestionCount = 10;
  selectedCodingCount = 2;
  instantFeedback = true;
  historyStatusFilter = '';

  private codeBuffers = new Map<number, string>();
  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly currentQuestion = computed<MockTestQuestion | null>(() => {
    const test = this.activeTest();
    if (!test || !test.questions.length) return null;
    const idx = Math.max(0, Math.min(test.questions.length - 1, this.currentQuestionIndex()));
    return test.questions[idx];
  });

  readonly filteredPaletteQuestions = computed<MockTestQuestion[]>(() => {
    const test = this.activeTest();
    if (!test) return [];
    const f = this.paletteFilter();
    return test.questions.filter((q) => {
      if (f === 'MCQ') return q.questionType === 'MCQ';
      if (f === 'CODING') return q.questionType === 'CODING';
      if (f === 'UNANSWERED') return !q.answered;
      return true;
    });
  });

  readonly reviewQuestions = computed<MockTestQuestion[]>(() => {
    const test = this.activeTest();
    if (!test) return [];
    const f = this.reviewFilter();
    return test.questions.filter((q) => {
      if (f === 'WRONG') return q.isCorrect !== true;
      if (f === 'CORRECT') return q.isCorrect === true;
      if (f === 'CODING') return q.questionType === 'CODING';
      return true;
    });
  });

  readonly answeredCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.answered).length : 0;
  });

  readonly liveCorrectCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.isCorrect === true).length : 0;
  });

  readonly liveWrongCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.answered && q.isCorrect === false).length : 0;
  });

  ngOnInit(): void {
    this.loadHistory(0);
    this.jobService.list('', '', 0, 20).subscribe({
      next: (res) => this.savedJobs.set(res.items || []),
      error: () => { /* ignore */ },
    });
    const testId = Number(this.route.snapshot.queryParamMap.get('testId'));
    if (testId > 0) {
      this.openTest(testId);
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  onSavedJobSelected(jobId: number | null): void {
    if (!jobId) return;
    const found = this.savedJobs().find((j) => j.id === jobId);
    if (!found) return;
    this.jobPositionInput = `${found.jobTitle} (${found.companyName})`;
    const textLower = (found.descriptionText || '').toLowerCase();
    const detected = this.presetSkills().filter((s) => textLower.includes(s.toLowerCase()));
    if (detected.length > 0) {
      this.selectedSkills.set(detected);
    }
  }

  isSkillSelected(skill: string): boolean {
    return this.selectedSkills().some((s) => s.toLowerCase() === skill.toLowerCase());
  }

  toggleSkill(skill: string): void {
    const current = this.selectedSkills();
    if (this.isSkillSelected(skill)) {
      this.selectedSkills.set(current.filter((s) => s.toLowerCase() !== skill.toLowerCase()));
    } else {
      this.selectedSkills.set([...current, skill]);
    }
  }

  addCustomSkill(): void {
    const raw = this.customSkillInput.trim();
    if (!raw) return;
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const presets = [...this.presetSkills()];
    const selected = [...this.selectedSkills()];
    for (const p of parts) {
      if (!presets.some((x) => x.toLowerCase() === p.toLowerCase())) {
        presets.push(p);
      }
      if (!selected.some((x) => x.toLowerCase() === p.toLowerCase())) {
        selected.push(p);
      }
    }
    this.presetSkills.set(presets);
    this.selectedSkills.set(selected);
    this.customSkillInput = '';
  }

  selectQuestionCount(count: number, defaultCoding: number): void {
    this.selectedQuestionCount = count;
    this.selectedCodingCount = defaultCoding;
  }

  minutesForCount(count: number): number {
    return this.questionCountOptions.find((o) => o.count === count)?.minutes || 15;
  }

  startMockTest(): void {
    if (!this.jobPositionInput.trim() && this.selectedSkills().length === 0) {
      this.toast.error('Please enter a Job Position or select at least one skill.');
      return;
    }
    this.generating.set(true);
    this.mockTestService
      .generate({
        jobDescriptionId: this.selectedJobId,
        jobPosition: this.jobPositionInput.trim(),
        skills: this.selectedSkills(),
        difficulty: this.selectedDifficulty,
        totalQuestions: this.selectedQuestionCount,
        codingQuestionsCount: this.selectedCodingCount,
        instantFeedback: this.instantFeedback,
      })
      .subscribe({
        next: (detail) => {
          this.generating.set(false);
          this.enterTestDetail(detail);
          this.loadHistory(0);
          this.toast.success(`Generated ${detail.questions.length} AI questions — timer started!`);
        },
        error: () => this.generating.set(false),
      });
  }

  openTest(id: number): void {
    this.loadingHistory.set(true);
    this.mockTestService.getById(id).subscribe({
      next: (detail) => {
        this.loadingHistory.set(false);
        this.enterTestDetail(detail);
      },
      error: () => this.loadingHistory.set(false),
    });
  }

  chooseMcqOption(question: MockTestQuestion, optionIdx: number): void {
    const test = this.activeTest();
    if (!test || test.test.status !== 'IN_PROGRESS') return;

    this.savingAnswer.set(true);
    this.mockTestService.submitMcqAnswer(test.test.id, question.id, optionIdx).subscribe({
      next: (updatedQ) => {
        this.savingAnswer.set(false);
        this.patchQuestion(updatedQ);
      },
      error: () => this.savingAnswer.set(false),
    });
  }

  getCodeBuffer(q: MockTestQuestion): string {
    return this.codeBuffers.has(q.id)
      ? (this.codeBuffers.get(q.id) ?? '')
      : (q.userCode ?? q.starterCode ?? '');
  }

  setCodeBuffer(questionId: number, code: string): void {
    this.codeBuffers.set(questionId, code);
  }

  resetStarterCode(q: MockTestQuestion): void {
    this.codeBuffers.set(q.id, q.starterCode || '');
  }

  handleCodeTab(event: KeyboardEvent, questionId: number): void {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const textarea = event.target as HTMLTextAreaElement;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    const updated = val.substring(0, start) + '  ' + val.substring(end);
    textarea.value = updated;
    textarea.selectionStart = textarea.selectionEnd = start + 2;
    this.setCodeBuffer(questionId, updated);
  }

  saveCodingDraft(q: MockTestQuestion): void {
    const test = this.activeTest();
    if (!test) return;
    const code = this.getCodeBuffer(q);
    this.evaluatingCode.set(true);
    this.mockTestService.submitCodingAnswer(test.test.id, q.id, code, false).subscribe({
      next: (updatedQ) => {
        this.evaluatingCode.set(false);
        this.patchQuestion(updatedQ);
        this.toast.success('Code draft saved');
      },
      error: () => this.evaluatingCode.set(false),
    });
  }

  checkCodeWithAi(q: MockTestQuestion): void {
    const test = this.activeTest();
    if (!test) return;
    const code = this.getCodeBuffer(q);
    this.evaluatingCode.set(true);
    this.mockTestService.submitCodingAnswer(test.test.id, q.id, code, true).subscribe({
      next: (updatedQ) => {
        this.evaluatingCode.set(false);
        this.patchQuestion(updatedQ);
        if (updatedQ.isCorrect) {
          this.toast.success(`Code passed! Score: ${updatedQ.codingScore}/100`);
        } else {
          this.toast.info(`Reviewed (${updatedQ.codingScore}/100) — check AI feedback below`);
        }
      },
      error: () => this.evaluatingCode.set(false),
    });
  }

  confirmAndSubmitTest(): void {
    const test = this.activeTest();
    if (!test) return;
    const unanswered = test.questions.length - this.answeredCount();
    if (unanswered > 0) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        data: {
          title: 'Submit Mock Test Now?',
          message: `You still have ${unanswered} unanswered question(s). Any written code will be evaluated by AI now.`,
          confirmLabel: 'Submit & Grade',
          destructive: false,
        },
      });
      ref.afterClosed().subscribe((ok) => {
        if (ok) this.finalizeSubmit(false);
      });
    } else {
      this.finalizeSubmit(false);
    }
  }

  finalizeSubmit(autoExpired: boolean): void {
    const test = this.activeTest();
    if (!test || this.submittingTest()) return;
    this.stopTimer();
    this.submittingTest.set(true);

    const codingMap: Record<number, string> = {};
    test.questions
      .filter((q) => q.questionType === 'CODING')
      .forEach((q) => {
        codingMap[q.id] = this.getCodeBuffer(q);
      });

    this.mockTestService.submitTest(test.test.id, {}, codingMap).subscribe({
      next: (completed) => {
        this.submittingTest.set(false);
        this.enterTestDetail(completed);
        this.loadHistory(0);
        this.toast.success(
          autoExpired
            ? `Time expired! Test auto-submitted — Score: ${completed.test.scorePercentage}%`
            : `Test graded! Score: ${completed.test.scorePercentage}%`
        );
      },
      error: () => this.submittingTest.set(false),
    });
  }

  practiceWeakTopics(): void {
    const report = this.activeTest()?.improvementReport;
    const weakSkills = report?.skillBreakdown
      ?.filter((s) => s.status !== 'STRONG')
      .map((s) => s.topicSkill) || [];
    this.exitToSetup();
    if (weakSkills.length > 0) {
      const merged = Array.from(new Set([...this.presetSkills(), ...weakSkills]));
      this.presetSkills.set(merged);
      this.selectedSkills.set(weakSkills);
      this.toast.info(`Pre-selected weak topics: ${weakSkills.join(', ')}`);
    }
  }

  exitToSetup(): void {
    this.stopTimer();
    this.activeTest.set(null);
    this.loadHistory(this.historyPageIndex());
  }

  selectQuestionById(qId: number): void {
    const test = this.activeTest();
    if (!test) return;
    const idx = test.questions.findIndex((q) => q.id === qId);
    if (idx >= 0) {
      this.currentQuestionIndex.set(idx);
    }
  }

  stepQuestion(delta: number): void {
    const test = this.activeTest();
    if (!test) return;
    const next = this.currentQuestionIndex() + delta;
    if (next >= 0 && next < test.questions.length) {
      this.currentQuestionIndex.set(next);
    }
  }

  isOptionCorrectHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.correctOptionIndex != null && q.correctOptionIndex === idx;
  }

  isOptionWrongHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.isCorrect === false && q.userSelectedOption === idx;
  }

  optionLabel(idx: number): string {
    return ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
  }

  formattedRemainingTime(): string {
    return this.formatSeconds(this.remainingSeconds());
  }

  formatSeconds(sec: number): string {
    const safe = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n: number) => (n < 10 ? '0' + n : String(n));
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  loadHistory(page: number): void {
    this.loadingHistory.set(true);
    this.historyPageIndex.set(page);
    this.mockTestService.list('', this.historyStatusFilter, page, this.historyPageSize).subscribe({
      next: (res) => {
        this.historyItems.set(res.items || []);
        this.totalHistoryElements.set(res.totalElements);
        this.totalTestsStat.set(res.totalTests);
        this.completedTestsStat.set(res.completedTests);
        this.averageScoreStat.set(res.averageScorePct);
        this.bestScoreStat.set(res.bestScorePct);
        this.loadingHistory.set(false);
      },
      error: () => this.loadingHistory.set(false),
    });
  }

  onHistoryPage(event: PageEvent): void {
    this.loadHistory(event.pageIndex);
  }

  deleteTest(item: MockTestSummary): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Mock Test?',
        message: `Remove "${item.jobPosition}" (${item.totalQuestions}Q) from history?`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.mockTestService.delete(item.id).subscribe({
          next: () => {
            this.toast.success('Mock test deleted');
            this.loadHistory(this.historyPageIndex());
          },
        });
      }
    });
  }

  private enterTestDetail(detail: MockTestDetail): void {
    this.stopTimer();
    this.codeBuffers.clear();
    detail.questions.forEach((q) => {
      if (q.questionType === 'CODING') {
        this.codeBuffers.set(q.id, q.userCode ?? q.starterCode ?? '');
      }
    });
    this.activeTest.set(detail);
    this.currentQuestionIndex.set(0);
    this.paletteFilter.set('ALL');
    this.reviewFilter.set('ALL');

    if (detail.test.status === 'IN_PROGRESS') {
      this.remainingSeconds.set(Math.max(0, detail.test.remainingSeconds));
      this.startTimer();
    } else {
      this.remainingSeconds.set(0);
    }
  }

  private patchQuestion(updatedQ: MockTestQuestion): void {
    const cur = this.activeTest();
    if (!cur) return;
    const questions = cur.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q));
    this.activeTest.set({ ...cur, questions });
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerHandle = setInterval(() => {
      const rem = this.remainingSeconds();
      if (rem <= 1) {
        this.remainingSeconds.set(0);
        this.finalizeSubmit(true);
      } else {
        this.remainingSeconds.set(rem - 1);
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
