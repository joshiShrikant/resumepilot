import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ResumeService } from '../core/services/resume.service';
import { LanguageService } from '../core/services/language.service';
import { ToastService } from '../core/services/toast.service';
import { GeneratedResumeSummary, TranslateDocumentRequest } from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { FileDownloadService } from '../core/services/file-download.service';
import { AtsScoreBadgeComponent } from '../shared/components/ats-score-badge/ats-score-badge.component';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';
import { TranslateDialogComponent } from '../shared/components/translate-dialog/translate-dialog.component';

@Component({
  selector: 'app-resume-history',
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
    AtsScoreBadgeComponent,
    EmptyStateComponent,
  ],
  templateUrl: './resume-history.component.html',
  styleUrl: './resume-history.component.scss',
})
export class ResumeHistoryComponent implements OnInit {
  private readonly resumeService = inject(ResumeService);
  readonly langService = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private readonly fileDownload = inject(FileDownloadService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly resumes = signal<GeneratedResumeSummary[]>([]);
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);

  query = '';
  statusFilter = '';
  readonly pageSize = 10;

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe();
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.pageIndex.set(page);
    this.resumeService.list(this.query, this.statusFilter, page, this.pageSize).subscribe({
      next: (res) => {
        this.resumes.set(res.items);
        this.totalElements.set(res.totalElements);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onPage(event: PageEvent): void {
    this.load(event.pageIndex);
  }

  download(item: GeneratedResumeSummary, format: 'docx' | 'pdf'): void {
    const fallback = buildDownloadFilename('Candidate', item.companyName || item.jobTitle || item.title, format);
    this.fileDownload
      .download(this.resumeService.exportFile(item.id, format), fallback)
      .subscribe(() => this.load(this.pageIndex()));
  }

  duplicate(item: GeneratedResumeSummary): void {
    this.resumeService.duplicate(item.id).subscribe({
      next: (copy) => {
        this.toast.success(`Created "${copy.title}"`);
        this.load(this.pageIndex());
      },
    });
  }

  translate(item: GeneratedResumeSummary): void {
    const ref = this.dialog.open(TranslateDialogComponent, {
      data: {
        documentType: 'resume',
        title: item.title,
        currentLanguage: item.languageCode || 'en',
      },
    });
    ref.afterClosed().subscribe((req: TranslateDocumentRequest | undefined) => {
      if (!req) return;
      this.resumeService.translate(item.id, req).subscribe({
        next: (converted) => {
          this.toast.success(
            `Converted resume to ${this.langService.labelFor(converted.languageCode)}`
          );
          this.router.navigate(['/editor', converted.id]);
        },
      });
    });
  }

  deleteResume(item: GeneratedResumeSummary): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Tailored Resume?',
        message: `Are you sure you want to delete "${item.title}"? Your Master Resume will remain intact.`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.resumeService.delete(item.id).subscribe({
          next: () => {
            this.toast.success('Resume deleted');
            this.load(this.pageIndex());
          },
        });
      }
    });
  }

  goGenerate(): void {
    this.router.navigate(['/generate']);
  }
}

