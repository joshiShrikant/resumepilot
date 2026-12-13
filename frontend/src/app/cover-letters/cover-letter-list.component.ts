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
} from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { FileDownloadService } from '../core/services/file-download.service';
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
  templateUrl: './cover-letter-list.component.html',
  styleUrl: './cover-letter-list.component.scss',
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
  private readonly fileDownload = inject(FileDownloadService);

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
    const fallback = buildDownloadFilename('Candidate', item.companyName || item.jobTitle || item.title, format);
    this.fileDownload
      .download(this.coverLetterService.exportFile(item.id, format), fallback)
      .subscribe(() => this.load(this.pageIndex()));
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

