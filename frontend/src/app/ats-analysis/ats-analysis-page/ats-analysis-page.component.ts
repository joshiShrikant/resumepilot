import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AiService } from '../../core/services/ai.service';
import { JobService } from '../../core/services/job.service';
import { MasterResumeService } from '../../core/services/master-resume.service';
import { ToastService } from '../../core/services/toast.service';
import { JobAnalysis, JobDescription } from '../../core/models/api.models';
import { AtsAnalysisPanelComponent } from '../ats-analysis-panel/ats-analysis-panel.component';

@Component({
  selector: 'app-ats-analysis-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    AtsAnalysisPanelComponent,
  ],
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>ATS Compatibility &amp; JD Analysis</h1>
          @if (job()) {
            <p>{{ job()!.jobTitle }} at {{ job()!.companyName }}</p>
          }
        </div>
        <div class="rp-actions-row">
          <a mat-stroked-button routerLink="/jobs">
            <mat-icon>arrow_back</mat-icon> Jobs
          </a>
          <a mat-stroked-button routerLink="/master-resume">
            <mat-icon>manage_accounts</mat-icon> Master Resume
          </a>
          <button mat-stroked-button (click)="runAnalysis()" [disabled]="analyzing()">
            <mat-icon>refresh</mat-icon> {{ analyzing() ? 'Analyzing...' : 'Re-Run Analysis' }}
          </button>
          @if (job()) {
            <a mat-flat-button color="primary" [routerLink]="['/generate']" [queryParams]="{ jobId: job()!.id }">
              <mat-icon>auto_awesome</mat-icon> Tailor Resume for Role
            </a>
          }
        </div>
      </div>

      @if (analyzing()) {
        <mat-progress-bar mode="indeterminate" style="margin-bottom:16px;"></mat-progress-bar>
      }

      @if (analysis()) {
        <app-ats-analysis-panel
          [analysis]="analysis()!"
          [showAddButtons]="true"
          (addSkillsToMaster)="onAddSkills($event)"
          (addSuggestionToMaster)="onAddSuggestion($event)">
        </app-ats-analysis-panel>
      } @else if (!analyzing()) {
        <div class="rp-card" style="text-align:center;padding:40px;">
          <p class="rp-muted">No analysis stored for this job yet.</p>
          <button mat-flat-button color="primary" (click)="runAnalysis()">
            Analyze Job vs Master Resume
          </button>
        </div>
      }

      <!-- Floating Action Bar -->
      @if (pendingNotes().length > 0 || addedSkillsCount() > 0) {
        <div class="staged-bar">
          <div class="staged-info">
            @if (addedSkillsCount() > 0) {
              <span><strong>{{ addedSkillsCount() }}</strong> skill(s) added to Master Resume</span>
            }
            @if (pendingNotes().length > 0) {
              <span><strong>{{ pendingNotes().length }}</strong> note(s) staged for Master Resume</span>
            }
          </div>
          <div class="staged-actions">
            <button mat-flat-button color="primary" (click)="goToMasterResume()">
              <mat-icon>manage_accounts</mat-icon> Open Master Resume →
            </button>
            <button mat-stroked-button (click)="clearPending()">
              <mat-icon>close</mat-icon> Dismiss
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .staged-bar {
      position: fixed;
      bottom: 24px;
      left: 24px;
      display: flex;
      align-items: center;
      gap: 16px;
      background: #1e3a8a;
      color: #fff;
      padding: 12px 20px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      z-index: 1000;
      flex-wrap: wrap;
    }
    .staged-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.9rem;
    }
    .staged-actions {
      display: flex;
      gap: 8px;
    }
  `],
})
export class AtsAnalysisPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly aiService = inject(AiService);
  private readonly jobService = inject(JobService);
  private readonly masterResumeService = inject(MasterResumeService);
  private readonly toast = inject(ToastService);

  readonly job = signal<JobDescription | null>(null);
  readonly analysis = signal<JobAnalysis | null>(null);
  readonly analyzing = signal(false);
  readonly pendingSkills = signal<string[]>([]);
  readonly pendingNotes = signal<string[]>([]);
  readonly addedSkillsCount = signal<number>(0);

  private jobId = 0;

  ngOnInit(): void {
    this.jobId = Number(this.route.snapshot.paramMap.get('jobId'));
    if (!this.jobId) return;

    this.jobService.getById(this.jobId).subscribe({
      next: (j) => this.job.set(j),
    });

    this.analyzing.set(true);
    this.aiService.getLatestAnalysis(this.jobId).subscribe({
      next: (res) => {
        this.analysis.set(res);
        this.analyzing.set(false);
      },
      error: () => {
        this.runAnalysis();
      },
    });
  }

  runAnalysis(): void {
    if (!this.jobId) return;
    this.analyzing.set(true);
    this.aiService.analyzeJob(this.jobId).subscribe({
      next: (res) => {
        this.analysis.set(res);
        this.analyzing.set(false);
        this.toast.success('JD analysis updated');
      },
      error: () => this.analyzing.set(false),
    });
  }

  onAddSkills(skills: string[]): void {
    if (!skills || skills.length === 0) return;
    this.masterResumeService.addSkills(skills).subscribe({
      next: () => {
        this.toast.success(`${skills.length} skill(s) added directly to Master Resume!`);
        this.addedSkillsCount.update((count) => count + skills.length);
        const curr = this.analysis();
        if (curr) {
          const addedSet = new Set(skills.map((s) => s.toLowerCase().trim()));
          const newMissing = curr.missingSkills.filter((s) => !addedSet.has(s.toLowerCase().trim()));
          const newlyMatched = skills.filter(
            (s) => !curr.matchingSkills.some((m) => m.toLowerCase().trim() === s.toLowerCase().trim())
          );
          const newMatching = [...curr.matchingSkills, ...newlyMatched];
          const totalKeywords =
            curr.importantAtsKeywords && curr.importantAtsKeywords.length > 0
              ? curr.importantAtsKeywords.length
              : newMatching.length + newMissing.length;
          const newCoverage =
            totalKeywords > 0
              ? Math.min(100, Math.round((newMatching.length / totalKeywords) * 100))
              : curr.keywordCoveragePct;

          this.analysis.set({
            ...curr,
            missingSkills: newMissing,
            matchingSkills: newMatching,
            keywordCoveragePct: newCoverage,
          });
        }
        const addedSet = new Set(skills.map((s) => s.toLowerCase().trim()));
        this.pendingSkills.set(this.pendingSkills().filter((s) => !addedSet.has(s.toLowerCase().trim())));
      },
      error: (err) => {
        this.toast.error('Failed to add skills to Master Resume: ' + (err.error?.message || err.message || 'Error'));
      },
    });
  }

  onAddSuggestion(text: string): void {
    if (!text || !text.trim()) return;
    const clean = text.trim();
    this.masterResumeService.addNotes([clean]).subscribe({
      next: () => {
        this.toast.success('Note added directly to Master Resume!');
        this.pendingNotes.update((notes) => [...notes, clean]);
      },
      error: (err) => {
        this.toast.error('Failed to add note to Master Resume: ' + (err.error?.message || err.message || 'Error'));
      },
    });
  }

  clearPending(): void {
    this.pendingSkills.set([]);
    this.pendingNotes.set([]);
    this.addedSkillsCount.set(0);
  }

  goToMasterResume(): void {
    const params: Record<string, string> = { tab: 'skills' };
    if (this.pendingSkills().length > 0) {
      params['addSkills'] = this.pendingSkills().join(',');
    }
    if (this.pendingNotes().length > 0) {
      params['addNotes'] = this.pendingNotes().join('||');
    }
    this.router.navigate(['/master-resume'], { queryParams: params });
  }
}

