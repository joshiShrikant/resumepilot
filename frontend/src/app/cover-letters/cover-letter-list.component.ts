import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { JobService } from '../core/services/job.service';
import { ResumeService } from '../core/services/resume.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { TemplateService } from '../core/services/template.service';
import { LanguageService } from '../core/services/language.service';
import { ToastService } from '../core/services/toast.service';
import {
  CoverLetterSummary,
  CoverLetterTone,
  GeneratedResumeSummary,
  JobDescription,
  MasterResumeVersionSummary,
  ResumeTemplate,
  SupportedLanguage,
  TranslateDocumentRequest,
  buildDownloadFilename,
} from '../core/models/api.models';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';
import { TranslateDialogComponent } from '../shared/components/translate-dialog/translate-dialog.component';

@Component({
  selector: 'app-cover-letter-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatTooltipModule,
    EmptyStateComponent,
  ],
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Tailored Cover Letters</h1>
          <p>
            Generate job-specific cover letters strictly from your verified Master Resume &amp; Tailored Resumes,
            refine tone with AI, and convert to German or any EU language.
          </p>
        </div>
        <button mat-flat-button color="primary" type="button" (click)="showGenerator.set(!showGenerator())">
          <mat-icon>{{ showGenerator() ? 'close' : 'auto_awesome' }}</mat-icon>
          <span>{{ showGenerator() ? 'Hide Generator' : 'Generate Tailored Cover Letter' }}</span>
        </button>
      </div>

      @if (showGenerator()) {
        <section class="rp-card generator-card" style="margin-bottom:20px;">
          <div class="gen-head">
            <div>
              <h2>Create Job-Specific Cover Letter</h2>
              <p class="rp-muted" style="margin:2px 0 0;">
                Strictly grounded in your real roles, verified achievements, and selected job description.
              </p>
            </div>
            <button mat-stroked-button type="button" (click)="targetLanguage = 'de'" [class.de-active]="targetLanguage === 'de'">
              <mat-icon>translate</mat-icon> Quick Pick: German (Deutsch)
            </button>
          </div>

          <div class="rp-grid-2" style="margin-top:14px;">
            <mat-form-field appearance="outline">
              <mat-label>Target Job Application *</mat-label>
              <mat-select [(ngModel)]="selectedJobId" (selectionChange)="onJobSelected($event.value)">
                @for (job of savedJobs(); track job.id) {
                  <mat-option [value]="job.id">{{ job.companyName }} &mdash; {{ job.jobTitle }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Link Tailored Resume (Optional)</mat-label>
              <mat-select [(ngModel)]="selectedResumeId">
                <mat-option [value]="null">-- Use Master Resume Directly --</mat-option>
                @for (res of savedResumes(); track res.id) {
                  <mat-option [value]="res.id">
                    {{ res.title }} [{{ (res.languageCode || 'en').toUpperCase() }}]
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Output Language (English, German &amp; 24 EU Languages)</mat-label>
              <mat-select [(ngModel)]="targetLanguage">
                @for (lang of languages(); track lang.code) {
                  <mat-option [value]="lang.code">
                    [{{ lang.code.toUpperCase() }}] {{ lang.englishName }} &mdash; {{ lang.nativeName }}
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Tone</mat-label>
              <mat-select [(ngModel)]="tone">
                <mat-option value="PROFESSIONAL">Professional &amp; Balanced</mat-option>
                <mat-option value="FORMAL">Formal (Executive / German Standard)</mat-option>
                <mat-option value="CONCISE">Concise &amp; Direct</mat-option>
                <mat-option value="ENTHUSIASTIC">Warm &amp; Enthusiastic</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Document Template</mat-label>
              <mat-select [(ngModel)]="selectedTemplateId">
                @for (tpl of templates(); track tpl.id) {
                  <mat-option [value]="tpl.id">{{ tpl.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Master Resume Version</mat-label>
              <mat-select [(ngModel)]="selectedMasterVersionId">
                @for (v of masterVersions(); track v.id) {
                  <mat-option [value]="v.id">
                    v{{ v.versionNumber }} &mdash; {{ v.versionLabel || 'Snapshot' }} @if (v.current) { (Active) }
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Hiring Manager / Recipient Name (Optional)</mat-label>
              <input matInput [(ngModel)]="recipientName" placeholder="e.g. Dr. Elena Weber">
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Recipient Title (Optional)</mat-label>
              <input matInput [(ngModel)]="recipientTitle" placeholder="e.g. VP Engineering">
            </mat-form-field>
          </div>

          <div class="rp-grid-2">
            <mat-form-field appearance="outline">
              <mat-label>Company Address (Optional)</mat-label>
              <textarea matInput rows="2" [(ngModel)]="companyAddress" placeholder="Street address, Postal code City"></textarea>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Additional Instructions (Optional)</mat-label>
              <textarea matInput rows="2" [(ngModel)]="additionalInstructions" placeholder="e.g. Emphasize Spring Boot reliability and backend latency improvements."></textarea>
            </mat-form-field>
          </div>

          <div class="rp-truth-banner" style="margin-bottom:14px;">
            <mat-icon>shield</mat-icon>
            <span>No fabricated experience, dates, or unverified tools. Every claim maps directly to your Master Resume.</span>
          </div>

          <div class="rp-actions-row" style="justify-content:flex-end;">
            @if (savedJobs().length === 0) {
              <a mat-stroked-button routerLink="/jobs/new">Create Job Application First</a>
            }
            <button
              mat-flat-button
              color="primary"
              type="button"
              (click)="generate()"
              [disabled]="generating() || !selectedJobId">
              <mat-icon>auto_awesome</mat-icon>
              <span>{{ generating() ? 'Generating Cover Letter...' : 'Generate Tailored Cover Letter' }}</span>
            </button>
          </div>
        </section>
      }

      <div class="rp-card filters-bar" style="margin-bottom:18px;">
        <mat-form-field appearance="outline" style="flex:1;min-width:220px;">
          <mat-label>Search by title, company, or job role</mat-label>
          <input matInput [(ngModel)]="query" (keyup.enter)="load(0)">
          <button mat-icon-button matSuffix type="button" (click)="load(0)">
            <mat-icon>search</mat-icon>
          </button>
        </mat-form-field>

        <mat-form-field appearance="outline" style="width:170px;">
          <mat-label>Status</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load(0)">
            <mat-option value="">All Statuses</mat-option>
            <mat-option value="DRAFT">Draft</mat-option>
            <mat-option value="FINALIZED">Finalized</mat-option>
            <mat-option value="EXPORTED">Exported</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" style="width:190px;">
          <mat-label>Language</mat-label>
          <mat-select [(ngModel)]="languageFilter" (selectionChange)="load(0)">
            <mat-option value="">All Languages</mat-option>
            @for (lang of languages(); track lang.code) {
              <mat-option [value]="lang.code">{{ lang.code.toUpperCase() }} &mdash; {{ lang.englishName }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (letters().length === 0) {
        <app-empty-state
          icon="mail_outline"
          title="No cover letters generated yet"
          description="Select a saved Job Application and generate a tailored cover letter in English, German, or any EU language."
          actionLabel="Generate First Cover Letter"
          (action)="showGenerator.set(true)">
        </app-empty-state>
      } @else {
        <div class="cards-stack">
          @for (item of letters(); track item.id) {
            <article class="rp-card letter-row">
              <div class="row-info">
                <div class="row-top">
                  <h3>{{ item.title }}</h3>
                  <span class="rp-chip lang-chip">{{ langService.shortBadge(item.languageCode) }}</span>
                  <span class="rp-chip">{{ item.status }}</span>
                  <span class="rp-chip chip-accent">{{ item.tone }}</span>
                  <span class="rp-chip">v{{ item.currentVersionNumber }}</span>
                </div>
                <div class="row-meta">
                  <strong>{{ item.companyName }}</strong> &mdash; {{ item.jobTitle }} &middot;
                  {{ langService.labelFor(item.languageCode) }} &middot;
                  Template: {{ item.templateName }} &middot;
                  Created {{ item.createdAt | date:'mediumDate' }}
                </div>
              </div>

              <div class="rp-actions-row">
                <a mat-stroked-button [routerLink]="['/cover-letters', item.id]">
                  <mat-icon>edit</mat-icon> Edit
                </a>
                <button mat-stroked-button (click)="translate(item)" matTooltip="Convert to German or EU language">
                  <mat-icon>translate</mat-icon> DE / EU
                </button>
                <button mat-stroked-button (click)="download(item, 'docx')" matTooltip="Download Word DOCX">
                  <mat-icon>description</mat-icon> DOCX
                </button>
                <button mat-flat-button color="primary" (click)="download(item, 'pdf')" matTooltip="Download PDF">
                  <mat-icon>picture_as_pdf</mat-icon> PDF
                </button>
                <button mat-icon-button (click)="duplicate(item)" matTooltip="Duplicate">
                  <mat-icon>content_copy</mat-icon>
                </button>
                <button mat-icon-button color="warn" (click)="remove(item)" matTooltip="Delete">
                  <mat-icon>delete_outline</mat-icon>
                </button>
              </div>
            </article>
          }
        </div>

        <mat-paginator
          [length]="totalElements()"
          [pageSize]="pageSize"
          [pageIndex]="pageIndex()"
          (page)="onPage($event)">
        </mat-paginator>
      }
    </div>
  `,
  styles: [`
    .generator-card {
      padding: 20px;
      border-color: #bfdbfe;
      background: #ffffff;
    }
    .gen-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      h2 { margin: 0; font-size: 1.15rem; }
    }
    .de-active {
      border-color: #1e3a8a !important;
      background: #eff6ff !important;
      color: #1e3a8a !important;
    }
    .filters-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      padding: 16px 20px 2px;
    }
    .cards-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 16px;
    }
    .letter-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
    }
    .row-info {
      flex: 1;
      min-width: 260px;
    }
    .row-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      h3 { margin: 0; font-size: 1.05rem; }
    }
    .lang-chip {
      background: #dbeafe !important;
      color: #1e3a8a !important;
      font-weight: 700;
    }
    .row-meta {
      margin-top: 6px;
      font-size: 0.85rem;
      color: #64748b;
    }
  `],
})
export class CoverLetterListComponent implements OnInit {
  private readonly coverLetterService = inject(CoverLetterService);
  private readonly jobService = inject(JobService);
  private readonly resumeService = inject(ResumeService);
  private readonly masterService = inject(MasterResumeService);
  private readonly templateService = inject(TemplateService);
  readonly langService = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly generating = signal(false);
  readonly showGenerator = signal(false);
  readonly letters = signal<CoverLetterSummary[]>([]);
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);

  readonly savedJobs = signal<JobDescription[]>([]);
  readonly savedResumes = signal<GeneratedResumeSummary[]>([]);
  readonly masterVersions = signal<MasterResumeVersionSummary[]>([]);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly languages = signal<SupportedLanguage[]>(this.langService.languages());

  selectedJobId: number | null = null;
  selectedResumeId: number | null = null;
  selectedMasterVersionId: number | null = null;
  selectedTemplateId: number | null = 1;
  targetLanguage = 'en';
  tone: CoverLetterTone = 'PROFESSIONAL';
  recipientName = '';
  recipientTitle = '';
  companyAddress = '';
  additionalInstructions = '';

  query = '';
  statusFilter = '';
  languageFilter = '';
  readonly pageSize = 10;

  ngOnInit(): void {
    const qJob = Number(this.route.snapshot.queryParamMap.get('jobId'));
    const qResume = Number(this.route.snapshot.queryParamMap.get('resumeId'));
    const qLang = this.route.snapshot.queryParamMap.get('lang');
    if (qJob || qResume) {
      this.showGenerator.set(true);
      if (qJob) this.selectedJobId = qJob;
      if (qResume) this.selectedResumeId = qResume;
    }
    if (qLang) {
      this.targetLanguage = this.langService.normalize(qLang);
    }

    this.langService.loadLanguages().subscribe((list) => this.languages.set(list));
    this.templateService.list().subscribe((list) => {
      this.templates.set(list);
      if (list.length > 0 && !this.selectedTemplateId) this.selectedTemplateId = list[0].id;
    });
    this.jobService.list('', '', 0, 50).subscribe((page) => {
      this.savedJobs.set(page.items);
      if (!this.selectedJobId && page.items.length > 0) {
        this.selectedJobId = page.items[0].id;
      }
    });
    this.resumeService.list('', '', 0, 50).subscribe((page) => this.savedResumes.set(page.items));
    this.masterService.listVersions().subscribe((vers) => {
      this.masterVersions.set(vers);
      const active = vers.find((v) => v.current) || vers[0];
      if (active) this.selectedMasterVersionId = active.id;
    });

    this.load(0);
  }

  onJobSelected(jobId: number): void {
    const matchingResume = this.savedResumes().find((r) => r.jobDescriptionId === jobId);
    if (matchingResume && !this.selectedResumeId) {
      this.selectedResumeId = matchingResume.id;
    }
  }

  generate(): void {
    if (!this.selectedJobId) return;
    this.generating.set(true);
    this.coverLetterService
      .generate({
        jobDescriptionId: this.selectedJobId,
        generatedResumeId: this.selectedResumeId,
        masterResumeVersionId: this.selectedMasterVersionId,
        templateId: this.selectedTemplateId,
        targetLanguage: this.targetLanguage,
        tone: this.tone,
        recipientName: this.recipientName || undefined,
        recipientTitle: this.recipientTitle || undefined,
        companyAddress: this.companyAddress || undefined,
        additionalInstructions: this.additionalInstructions || undefined,
      })
      .subscribe({
        next: (created) => {
          this.generating.set(false);
          this.toast.success(`Cover letter generated (${this.langService.labelFor(created.languageCode)})!`);
          this.router.navigate(['/cover-letters', created.id]);
        },
        error: () => this.generating.set(false),
      });
  }

  load(page: number): void {
    this.loading.set(true);
    this.pageIndex.set(page);
    this.coverLetterService.list(this.query, this.statusFilter, this.languageFilter, page, this.pageSize).subscribe({
      next: (res) => {
        this.letters.set(res.items);
        this.totalElements.set(res.totalElements);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onPage(event: PageEvent): void {
    this.load(event.pageIndex);
  }

  translate(item: CoverLetterSummary): void {
    const ref = this.dialog.open(TranslateDialogComponent, {
      data: {
        documentType: 'cover-letter',
        title: item.title,
        currentLanguage: item.languageCode || 'en',
      },
    });
    ref.afterClosed().subscribe((req: TranslateDocumentRequest | undefined) => {
      if (!req) return;
      this.coverLetterService.translate(item.id, req).subscribe({
        next: (converted) => {
          this.toast.success(`Converted cover letter to ${this.langService.labelFor(converted.languageCode)}`);
          this.router.navigate(['/cover-letters', converted.id]);
        },
      });
    });
  }

  download(item: CoverLetterSummary, format: 'docx' | 'pdf'): void {
    this.coverLetterService.exportFile(item.id, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename('Candidate', item.companyName || item.jobTitle || item.title, format);
        const name = this.coverLetterService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${name}`);
        this.load(this.pageIndex());
      },
    });
  }

  duplicate(item: CoverLetterSummary): void {
    this.coverLetterService.duplicate(item.id).subscribe({
      next: (copy) => {
        this.toast.success(`Duplicated "${copy.title}"`);
        this.load(this.pageIndex());
      },
    });
  }

  remove(item: CoverLetterSummary): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Cover Letter?',
        message: `Are you sure you want to delete "${item.title}"?`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.coverLetterService.delete(item.id).subscribe({
          next: () => {
            this.toast.success('Cover letter deleted');
            this.load(this.pageIndex());
          },
        });
      }
    });
  }
}

