import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DashboardService } from '../core/services/dashboard.service';
import { ResumeService } from '../core/services/resume.service';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { LanguageService } from '../core/services/language.service';
import { ToastService } from '../core/services/toast.service';
import { AuthService } from '../core/services/auth.service';
import { DashboardSummary, buildDownloadFilename } from '../core/models/api.models';
import { AtsScoreBadgeComponent } from '../shared/components/ats-score-badge/ats-score-badge.component';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    AtsScoreBadgeComponent,
    EmptyStateComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly langService = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly dashboardService = inject(DashboardService);
  private readonly resumeService = inject(ResumeService);
  private readonly coverLetterService = inject(CoverLetterService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly summary = signal<DashboardSummary | null>(null);

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe();
    this.dashboardService.getSummary().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  download(resumeId: number, format: 'docx' | 'pdf', company: string, role: string): void {
    this.resumeService.exportFile(resumeId, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename(this.auth.currentUser()?.fullName, company || role, format);
        const saved = this.resumeService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${saved}`);
      },
    });
  }

  downloadCoverLetter(coverLetterId: number, format: 'docx' | 'pdf', company: string, role: string): void {
    this.coverLetterService.exportFile(coverLetterId, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename(this.auth.currentUser()?.fullName, company || role, format);
        const saved = this.coverLetterService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${saved}`);
      },
    });
  }

  goMaster(): void {
    this.router.navigate(['/master-resume']);
  }
}
