import { Component, OnInit, inject, signal } from '@angular/core';
import { switchMap } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { PageEvent } from '@angular/material/paginator';
import { MockTestService } from '../core/services/mock-test.service';
import { JobService } from '../core/services/job.service';
import { ToastService } from '../core/services/toast.service';
import { ConfirmService } from '../core/services/confirm.service';
import { JobDescription, MockTestDetail, MockTestSummary } from '../core/models/api.models';
import { MockTestSetupForm } from './setup/mock-test-setup-form';
import { MockTestSetupComponent } from './setup/mock-test-setup.component';
import { MockTestHistoryComponent } from './history/mock-test-history.component';
import { MockExamComponent } from './exam/mock-exam.component';
import { MockTestResultsComponent } from './results/mock-test-results.component';

/**
 * Mock test page. Switches between setup/history, a running exam and the
 * results screen, and owns history loading and the setup form state.
 */
@Component({
  selector: 'app-mock-test',
  standalone: true,
  imports: [
    MatProgressBarModule,
    MockTestSetupComponent,
    MockTestHistoryComponent,
    MockExamComponent,
    MockTestResultsComponent,
  ],
  templateUrl: './mock-test.component.html',
  styleUrl: './mock-test.component.scss',
})
export class MockTestComponent implements OnInit {
  private readonly mockTestService = inject(MockTestService);
  private readonly jobService = inject(JobService);
  private readonly toast = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private readonly route = inject(ActivatedRoute);

  readonly setupForm = new MockTestSetupForm();
  readonly savedJobs = signal<JobDescription[]>([]);
  readonly generating = signal(false);
  readonly loadingHistory = signal(true);

  readonly historyItems = signal<MockTestSummary[]>([]);
  readonly totalHistoryElements = signal(0);
  readonly historyPageIndex = signal(0);
  readonly historyPageSize = 8;
  readonly totalTestsStat = signal(0);
  readonly completedTestsStat = signal(0);
  readonly averageScoreStat = signal(0);
  readonly bestScoreStat = signal(0);
  historyStatusFilter = '';

  readonly activeTest = signal<MockTestDetail | null>(null);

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

  startMockTest(): void {
    const error = this.setupForm.validate();
    if (error) {
      this.toast.error(error);
      return;
    }
    this.generating.set(true);
    this.mockTestService.generate(this.setupForm.toRequest()).subscribe({
      next: (detail) => {
        this.generating.set(false);
        this.activeTest.set(detail);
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
        this.activeTest.set(detail);
      },
      error: () => this.loadingHistory.set(false),
    });
  }

  onTestSubmitted(completed: MockTestDetail): void {
    this.activeTest.set(completed);
    this.loadHistory(0);
  }

  practiceWeakTopics(weakSkills: string[]): void {
    this.exitToSetup();
    if (weakSkills.length > 0) {
      this.setupForm.preselectSkills(weakSkills);
      this.toast.info(`Pre-selected weak topics: ${weakSkills.join(', ')}`);
    }
  }

  exitToSetup(): void {
    this.activeTest.set(null);
    this.loadHistory(this.historyPageIndex());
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
    this.confirmService
      .confirm({
        title: 'Delete Mock Test?',
        message: `Remove "${item.jobPosition}" (${item.totalQuestions}Q) from history?`,
        confirmLabel: 'Delete',
        destructive: true,
      })
      .pipe(switchMap(() => this.mockTestService.delete(item.id)))
      .subscribe(() => {
        this.toast.success('Mock test deleted');
        this.loadHistory(this.historyPageIndex());
      });
  }
}
