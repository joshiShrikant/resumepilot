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
  templateUrl: './ats-analysis-page.component.html',
  styleUrl: './ats-analysis-page.component.scss',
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

