import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MockTestDetail, MockTestQuestion } from '../../core/models/api.models';
import { ConfirmService } from '../../core/services/confirm.service';
import { MockTestService } from '../../core/services/mock-test.service';
import { ToastService } from '../../core/services/toast.service';
import { formatSeconds, optionLabel } from '../mock-test.utils';

export type PaletteFilter = 'ALL' | 'MCQ' | 'CODING' | 'UNANSWERED';

/**
 * A running (IN_PROGRESS) mock test: question palette, MCQ and coding answers,
 * countdown timer with auto-submit. The parent re-creates this component for
 * each test, so state is initialised once from the `test` input.
 */
@Component({
  selector: 'app-mock-exam',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule],
  templateUrl: './mock-exam.component.html',
  styleUrl: './mock-exam.component.scss',
  host: { style: 'display: contents' },
})
export class MockExamComponent implements OnInit {
  private readonly mockTestService = inject(MockTestService);
  private readonly toast = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);

  readonly test = input.required<MockTestDetail>();
  /** Emits the graded test after a successful submit. */
  readonly submitted = output<MockTestDetail>();
  readonly exit = output<void>();

  readonly activeTest = signal<MockTestDetail>(null!);
  readonly currentQuestionIndex = signal(0);
  readonly remainingSeconds = signal(0);
  readonly paletteFilter = signal<PaletteFilter>('ALL');
  readonly savingAnswer = signal(false);
  readonly evaluatingCode = signal(false);
  readonly submittingTest = signal(false);

  readonly optionLabel = optionLabel;

  private readonly codeBuffers = new Map<number, string>();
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

  readonly answeredCount = computed(() => this.countQuestions((q) => q.answered));
  readonly liveCorrectCount = computed(() => this.countQuestions((q) => q.isCorrect === true));
  readonly liveWrongCount = computed(() => this.countQuestions((q) => q.answered && q.isCorrect === false));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  ngOnInit(): void {
    const detail = this.test();
    detail.questions.forEach((q) => {
      if (q.questionType === 'CODING') {
        this.codeBuffers.set(q.id, q.userCode ?? q.starterCode ?? '');
      }
    });
    this.activeTest.set(detail);
    this.remainingSeconds.set(Math.max(0, detail.test.remainingSeconds));
    this.startTimer();
  }

  chooseMcqOption(question: MockTestQuestion, optionIdx: number): void {
    const test = this.activeTest();
    if (test.test.status !== 'IN_PROGRESS') return;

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
    return this.codeBuffers.has(q.id) ? (this.codeBuffers.get(q.id) ?? '') : (q.userCode ?? q.starterCode ?? '');
  }

  setCodeBuffer(questionId: number, code: string): void {
    this.codeBuffers.set(questionId, code);
  }

  resetStarterCode(q: MockTestQuestion): void {
    this.codeBuffers.set(q.id, q.starterCode || '');
  }

  /** Inserts two spaces on Tab instead of moving focus. */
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
    this.submitCode(q, false, () => this.toast.success('Code draft saved'));
  }

  checkCodeWithAi(q: MockTestQuestion): void {
    this.submitCode(q, true, (updatedQ) => {
      if (updatedQ.isCorrect) {
        this.toast.success(`Code passed! Score: ${updatedQ.codingScore}/100`);
      } else {
        this.toast.info(`Reviewed (${updatedQ.codingScore}/100) — check AI feedback below`);
      }
    });
  }

  confirmAndSubmitTest(): void {
    const unanswered = this.activeTest().questions.length - this.answeredCount();
    if (unanswered > 0) {
      this.confirmService
        .confirm({
          title: 'Submit Mock Test Now?',
          message: `You still have ${unanswered} unanswered question(s). Any written code will be evaluated by AI now.`,
          confirmLabel: 'Submit & Grade',
          destructive: false,
        })
        .subscribe(() => this.finalizeSubmit(false));
    } else {
      this.finalizeSubmit(false);
    }
  }

  finalizeSubmit(autoExpired: boolean): void {
    const test = this.activeTest();
    if (this.submittingTest()) return;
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
        this.toast.success(
          autoExpired
            ? `Time expired! Test auto-submitted — Score: ${completed.test.scorePercentage}%`
            : `Test graded! Score: ${completed.test.scorePercentage}%`
        );
        this.submitted.emit(completed);
      },
      error: () => this.submittingTest.set(false),
    });
  }

  exitToSetup(): void {
    this.stopTimer();
    this.exit.emit();
  }

  selectQuestionById(qId: number): void {
    const idx = this.activeTest().questions.findIndex((q) => q.id === qId);
    if (idx >= 0) {
      this.currentQuestionIndex.set(idx);
    }
  }

  stepQuestion(delta: number): void {
    const next = this.currentQuestionIndex() + delta;
    if (next >= 0 && next < this.activeTest().questions.length) {
      this.currentQuestionIndex.set(next);
    }
  }

  isOptionCorrectHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.correctOptionIndex != null && q.correctOptionIndex === idx;
  }

  isOptionWrongHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.isCorrect === false && q.userSelectedOption === idx;
  }

  formattedRemainingTime(): string {
    return formatSeconds(this.remainingSeconds());
  }

  private submitCode(q: MockTestQuestion, evaluate: boolean, onDone: (updated: MockTestQuestion) => void): void {
    const test = this.activeTest();
    this.evaluatingCode.set(true);
    this.mockTestService.submitCodingAnswer(test.test.id, q.id, this.getCodeBuffer(q), evaluate).subscribe({
      next: (updatedQ) => {
        this.evaluatingCode.set(false);
        this.patchQuestion(updatedQ);
        onDone(updatedQ);
      },
      error: () => this.evaluatingCode.set(false),
    });
  }

  private countQuestions(predicate: (q: MockTestQuestion) => boolean): number {
    const test = this.activeTest();
    return test ? test.questions.filter(predicate).length : 0;
  }

  private patchQuestion(updatedQ: MockTestQuestion): void {
    const cur = this.activeTest();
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
