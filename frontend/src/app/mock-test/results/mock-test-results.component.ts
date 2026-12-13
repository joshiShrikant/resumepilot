import { Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MockTestDetail, MockTestQuestion } from '../../core/models/api.models';
import { formatSeconds, optionLabel } from '../mock-test.utils';

export type ReviewFilter = 'ALL' | 'WRONG' | 'CORRECT' | 'CODING';

/** Completed test: score summary, improvement report and question review. */
@Component({
  selector: 'app-mock-test-results',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './mock-test-results.component.html',
  styleUrl: './mock-test-results.component.scss',
  host: { style: 'display: contents' },
})
export class MockTestResultsComponent {
  readonly activeTest = input.required<MockTestDetail>({ alias: 'test' });
  /** Emits the skills that were not rated STRONG, to retake a test on them. */
  readonly practice = output<string[]>();
  readonly exit = output<void>();

  readonly reviewFilter = signal<ReviewFilter>('ALL');
  readonly optionLabel = optionLabel;
  readonly formatSeconds = formatSeconds;

  readonly reviewQuestions = computed<MockTestQuestion[]>(() => {
    const f = this.reviewFilter();
    return this.activeTest().questions.filter((q) => {
      if (f === 'WRONG') return q.isCorrect !== true;
      if (f === 'CORRECT') return q.isCorrect === true;
      if (f === 'CODING') return q.questionType === 'CODING';
      return true;
    });
  });

  practiceWeakTopics(): void {
    const weakSkills =
      this.activeTest()
        .improvementReport?.skillBreakdown?.filter((s) => s.status !== 'STRONG')
        .map((s) => s.topicSkill) || [];
    this.practice.emit(weakSkills);
  }

  exitToSetup(): void {
    this.exit.emit();
  }
}
