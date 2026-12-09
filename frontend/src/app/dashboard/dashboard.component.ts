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
  template: `
    <div class="rp-page dashboard-compact-page">
      <div class="rp-page-header compact-header">
        <div>
          <h1>Welcome, {{ auth.currentUser()?.fullName }}</h1>
          <p>Your single-source-of-truth workspace for Master Resume management and job tailoring.</p>
        </div>
        <div class="rp-actions-row">
          <a mat-stroked-button routerLink="/master-resume" class="compact-btn">
            <mat-icon>badge</mat-icon>
            <span>Edit Master Resume</span>
          </a>
          <a mat-stroked-button routerLink="/cover-letters" class="compact-btn">
            <mat-icon>mail_outline</mat-icon>
            <span>Cover Letters</span>
          </a>
          <a mat-flat-button color="primary" routerLink="/generate" class="compact-btn">
            <mat-icon>auto_awesome</mat-icon>
            <span>Create Tailored Resume</span>
          </a>
        </div>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (summary()) {
        <div class="stats-grid">
          <div class="rp-card stat-card">
            <div class="stat-label">Generated Resumes</div>
            <div class="stat-value">{{ summary()!.totalGeneratedResumes }}</div>
            <div class="stat-sub">Saved tailored &amp; localized versions</div>
          </div>

          <div class="rp-card stat-card">
            <div class="stat-label">Cover Letters</div>
            <div class="stat-value">{{ summary()!.totalCoverLetters ?? 0 }}</div>
            <div class="stat-sub">Tailored &amp; EU localized letters</div>
          </div>

          <div class="rp-card stat-card">
            <div class="stat-label">Job Applications</div>
            <div class="stat-value">{{ summary()!.totalJobApplications }}</div>
            <div class="stat-sub">Saved descriptions &amp; analyses</div>
          </div>

          <div class="rp-card stat-card">
            <div class="stat-label">
              Avg Compatibility
              <mat-icon
                class="info-icon"
                [matTooltip]="summary()!.scoreDisclaimer">info_outline</mat-icon>
            </div>
            <div class="stat-value">{{ summary()!.averageEstimatedAtsScore | number:'1.0-0' }}%</div>
            <div class="stat-sub">Estimated keyword &amp; fit indicator</div>
          </div>

          <div class="rp-card stat-card">
            <div class="stat-label">Master Resume Readiness</div>
            <div class="stat-value">
              @if (summary()!.masterResumeReadiness.hasMasterResume) {
                v{{ summary()!.masterResumeReadiness.currentVersionNumber }}
              } @else {
                Not Set
              }
            </div>
            <div class="stat-sub">
              {{ summary()!.masterResumeReadiness.skillsCount }} skills &middot;
              {{ summary()!.masterResumeReadiness.experiencesCount }} roles
            </div>
          </div>
        </div>

        @if (!summary()!.masterResumeReadiness.hasMasterResume) {
          <div class="compact-empty-bar">
            <app-empty-state
              icon="upload_file"
              title="Start by uploading or creating your Master Resume"
              description="Upload your existing DOCX or PDF resume once. ResumePilot AI extracts your actual skills, roles, and education so every tailored application remains 100% truthful."
              actionLabel="Set Up Master Resume"
              (action)="goMaster()">
            </app-empty-state>
          </div>
        }

        <div class="rp-disclaimer compact-disclaimer">
          <mat-icon>info</mat-icon>
          <span>{{ summary()!.scoreDisclaimer }}</span>
        </div>

        <div class="dashboard-quad-grid">
          <section class="rp-card quad-card">
            <div class="card-head">
              <h2>Recently Edited Resumes</h2>
              <a routerLink="/history">View all</a>
            </div>
            @if (summary()!.recentlyEditedResumes.length === 0) {
              <p class="rp-muted">No tailored resumes generated yet.</p>
            } @else {
              <div class="list-stack">
                @for (item of summary()!.recentlyEditedResumes; track item.id) {
                  <div class="list-row">
                    <div class="row-main">
                      <div class="row-title">
                        {{ item.title }}
                        <span class="rp-chip lang-chip">{{ langService.shortBadge(item.languageCode) }}</span>
                      </div>
                      <div class="row-meta">
                        {{ item.companyName }} &middot; v{{ item.currentVersionNumber }} &middot; {{ item.templateName }}
                      </div>
                    </div>
                    <div class="rp-actions-row mini-actions">
                      @if (item.estimatedAtsScore != null) {
                        <app-ats-score-badge [score]="item.estimatedAtsScore"></app-ats-score-badge>
                      }
                      <a
                        mat-icon-button
                        class="compact-icon-btn"
                        [routerLink]="['/cover-letters']"
                        [queryParams]="{ jobId: item.jobDescriptionId, resumeId: item.id, lang: item.languageCode || 'en' }"
                        matTooltip="Write Cover Letter">
                        <mat-icon>mail_outline</mat-icon>
                      </a>
                      <a mat-icon-button class="compact-icon-btn" [routerLink]="['/editor', item.id]" matTooltip="Edit Resume">
                        <mat-icon>edit</mat-icon>
                      </a>
                      <button mat-icon-button class="compact-icon-btn" (click)="download(item.id, 'docx', item.companyName, item.jobTitle)" matTooltip="Download DOCX">
                        <mat-icon>description</mat-icon>
                      </button>
                      <button mat-icon-button class="compact-icon-btn" (click)="download(item.id, 'pdf', item.companyName, item.jobTitle)" matTooltip="Download PDF">
                        <mat-icon>picture_as_pdf</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </section>

          <section class="rp-card quad-card">
            <div class="card-head">
              <h2>Recent Job Applications</h2>
              <a routerLink="/jobs">Manage jobs</a>
            </div>
            @if (summary()!.recentJobApplications.length === 0) {
              <p class="rp-muted">No job descriptions saved yet.</p>
            } @else {
              <div class="list-stack">
                @for (job of summary()!.recentJobApplications; track job.id) {
                  <div class="list-row">
                    <div class="row-main">
                      <div class="row-title">{{ job.jobTitle }}</div>
                      <div class="row-meta">{{ job.companyName }} &middot; {{ job.status }}</div>
                    </div>
                    <div class="rp-actions-row mini-actions">
                      <a mat-stroked-button class="compact-btn" [routerLink]="['/ats-analysis', job.id]">
                        ATS
                      </a>
                      <a mat-stroked-button class="compact-btn" [routerLink]="['/cover-letters']" [queryParams]="{ jobId: job.id }">
                        Cover Letter
                      </a>
                      <a mat-flat-button color="primary" class="compact-btn" [routerLink]="['/generate']" [queryParams]="{ jobId: job.id }">
                        Tailor
                      </a>
                    </div>
                  </div>
                }
              </div>
            }
          </section>

          <section class="rp-card quad-card">
            <div class="card-head">
              <h2>Recent Cover Letters</h2>
              <a routerLink="/cover-letters">Manage</a>
            </div>
            @if (!summary()!.recentCoverLetters || summary()!.recentCoverLetters!.length === 0) {
              <p class="rp-muted">No tailored cover letters created yet.</p>
            } @else {
              <div class="list-stack">
                @for (cl of summary()!.recentCoverLetters!; track cl.id) {
                  <div class="list-row">
                    <div class="row-main">
                      <div class="row-title">
                        {{ cl.title }}
                        <span class="rp-chip lang-chip">{{ langService.shortBadge(cl.languageCode) }}</span>
                      </div>
                      <div class="row-meta">
                        {{ cl.companyName }} &middot; {{ cl.tone }} &middot; v{{ cl.currentVersionNumber }}
                      </div>
                    </div>
                    <div class="rp-actions-row mini-actions">
                      <a mat-icon-button class="compact-icon-btn" [routerLink]="['/cover-letters', cl.id]" matTooltip="Edit Cover Letter">
                        <mat-icon>edit</mat-icon>
                      </a>
                      <button mat-icon-button class="compact-icon-btn" (click)="downloadCoverLetter(cl.id, 'docx', cl.companyName, cl.jobTitle)" matTooltip="Download DOCX">
                        <mat-icon>description</mat-icon>
                      </button>
                      <button mat-icon-button class="compact-icon-btn" (click)="downloadCoverLetter(cl.id, 'pdf', cl.companyName, cl.jobTitle)" matTooltip="Download PDF">
                        <mat-icon>picture_as_pdf</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </section>

          <section class="rp-card quad-card">
            <div class="card-head">
              <h2>Most Frequently Targeted Skills</h2>
            </div>
            @if (summary()!.topTargetedSkills.length === 0) {
              <p class="rp-muted">Analyze job descriptions to see top recurring skill demands.</p>
            } @else {
              <div class="skills-bars">
                @for (sk of summary()!.topTargetedSkills; track sk.skillName) {
                  <div class="skill-bar-row">
                    <span class="skill-name">{{ sk.skillName }}</span>
                    <span class="rp-chip chip-accent">{{ sk.count }} jobs</span>
                  </div>
                }
              </div>
            }
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-compact-page {
      padding-top: 14px;
      padding-bottom: 14px;
    }
    .compact-header {
      margin-bottom: 10px;
      padding-bottom: 8px;
      h1 {
        font-size: 1.25rem;
        margin: 0;
        line-height: 1.2;
      }
      p {
        font-size: 0.82rem;
        margin: 2px 0 0;
        color: #64748b;
      }
    }
    .compact-btn {
      height: 32px;
      line-height: 32px;
      font-size: 0.8rem;
      padding: 0 10px;
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        margin-right: 4px;
      }
    }
    .compact-icon-btn {
      width: 28px;
      height: 28px;
      line-height: 28px;
      padding: 0;
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      margin-bottom: 10px;
    }
    .lang-chip {
      background: #dbeafe;
      color: #1e3a8a;
      font-weight: 700;
      font-size: 0.72rem;
      padding: 1px 6px;
      margin-left: 4px;
    }
    .stat-card {
      padding: 8px 12px;
      .stat-label {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.74rem;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.02em;
      }
      .stat-value {
        font-size: 1.35rem;
        font-weight: 700;
        margin: 4px 0 2px;
        color: #0f172a;
        line-height: 1.1;
      }
      .stat-sub {
        font-size: 0.74rem;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
    .info-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
      cursor: help;
    }
    .compact-disclaimer {
      margin: 0 0 10px;
      padding: 4px 10px;
      font-size: 0.76rem;
      border-radius: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }
    }
    .compact-empty-bar {
      margin-bottom: 10px;
    }
    .dashboard-quad-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .quad-card {
      padding: 10px 14px;
      max-height: 250px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      padding-bottom: 4px;
      border-bottom: 1px solid #f1f5f9;
      h2 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
      }
      a {
        font-size: 0.78rem;
        color: #1e3a8a;
        text-decoration: none;
        font-weight: 500;
      }
    }
    .list-stack {
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .list-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #f1f5f9;
      min-height: 38px;
    }
    .row-main {
      flex: 1;
      min-width: 0;
      overflow: hidden;
    }
    .row-title {
      font-weight: 600;
      font-size: 0.84rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .row-meta {
      font-size: 0.74rem;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .mini-actions {
      gap: 4px;
      flex-shrink: 0;
    }
    .skills-bars {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      overflow-y: auto;
    }
    .skill-bar-row {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      font-size: 0.78rem;
    }
    @media (max-width: 1024px) {
      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
      }
      .dashboard-quad-grid {
        grid-template-columns: 1fr;
      }
      .quad-card {
        max-height: none;
      }
    }
  `],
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
