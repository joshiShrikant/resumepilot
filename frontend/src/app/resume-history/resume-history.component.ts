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
import { GeneratedResumeSummary, TranslateDocumentRequest, buildDownloadFilename } from '../core/models/api.models';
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
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Resume History &amp; Exports</h1>
          <p>Search past tailored resumes, compare versions, duplicate, edit, or export DOCX / PDF files anytime.</p>
        </div>
      </div>

      <div class="rp-card filters-bar" style="margin-bottom:18px;">
        <mat-form-field appearance="outline" style="flex:1;min-width:220px;">
          <mat-label>Search by title, company, or job role</mat-label>
          <input matInput [(ngModel)]="query" (keyup.enter)="load(0)">
          <button mat-icon-button matSuffix type="button" (click)="load(0)">
            <mat-icon>search</mat-icon>
          </button>
        </mat-form-field>

        <mat-form-field appearance="outline" style="width:190px;">
          <mat-label>Status</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load(0)">
            <mat-option value="">All Statuses</mat-option>
            <mat-option value="DRAFT">Draft</mat-option>
            <mat-option value="FINALIZED">Finalized</mat-option>
            <mat-option value="EXPORTED">Exported</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (resumes().length === 0) {
        <app-empty-state
          icon="history"
          title="No generated resumes in history"
          description="Use the 7-Step Tailoring Wizard to generate your first job-specific resume from your Master Resume."
          actionLabel="Launch Tailoring Wizard"
          (action)="goGenerate()">
        </app-empty-state>
      } @else {
        <div class="cards-stack">
          @for (item of resumes(); track item.id) {
            <article class="rp-card history-row">
              <div class="row-info">
                <div class="row-top">
                  <h3>{{ item.title }}</h3>
                  <span class="rp-chip lang-chip">{{ langService.shortBadge(item.languageCode) }}</span>
                  <span class="rp-chip">{{ item.status }}</span>
                  <span class="rp-chip chip-accent">v{{ item.currentVersionNumber }}</span>
                  @if (item.estimatedAtsScore != null) {
                    <app-ats-score-badge [score]="item.estimatedAtsScore"></app-ats-score-badge>
                  }
                </div>
                <div class="row-meta">
                  <strong>{{ item.companyName }}</strong> &mdash; {{ item.jobTitle }} &middot;
                  {{ langService.labelFor(item.languageCode) }} &middot;
                  Template: {{ item.templateName }} &middot;
                  Created {{ item.createdAt | date:'mediumDate' }}
                </div>
              </div>

              <div class="rp-actions-row">
                <a mat-stroked-button [routerLink]="['/editor', item.id]">
                  <mat-icon>edit</mat-icon> Edit
                </a>
                <button mat-stroked-button (click)="translate(item)" matTooltip="Convert to German or EU language">
                  <mat-icon>translate</mat-icon> DE / EU
                </button>
                <a
                  mat-stroked-button
                  [routerLink]="['/cover-letters']"
                  [queryParams]="{ jobId: item.jobDescriptionId, resumeId: item.id, lang: item.languageCode || 'en' }"
                  matTooltip="Create a cover letter for this application">
                  <mat-icon>mail_outline</mat-icon> Cover Letter
                </a>
                <button mat-stroked-button (click)="download(item, 'docx')" matTooltip="Download Word DOCX">
                  <mat-icon>description</mat-icon> DOCX
                </button>
                <button mat-flat-button color="primary" (click)="download(item, 'pdf')" matTooltip="Download PDF">
                  <mat-icon>picture_as_pdf</mat-icon> PDF
                </button>
                <button mat-icon-button (click)="duplicate(item)" matTooltip="Duplicate Resume">
                  <mat-icon>content_copy</mat-icon>
                </button>
                <button mat-icon-button color="warn" (click)="deleteResume(item)" matTooltip="Delete Resume">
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

        <div class="bottom-action-bar">
          <a mat-flat-button color="primary" routerLink="/generate">
            <mat-icon>auto_awesome</mat-icon>
            <span>Create New Tailored Resume</span>
          </a>
        </div>
      }
    </div>
  `,
  styles: [`
    .bottom-action-bar {
      display: flex;
      justify-content: flex-end;
      margin-top: 14px;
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
    .history-row {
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
      h3 {
        margin: 0;
        font-size: 1.05rem;
      }
    }
    .row-meta {
      margin-top: 6px;
      font-size: 0.85rem;
      color: #64748b;
    }
    .lang-chip {
      background: #dbeafe;
      color: #1e3a8a;
      font-weight: 700;
    }
  `],
})
export class ResumeHistoryComponent implements OnInit {
  private readonly resumeService = inject(ResumeService);
  readonly langService = inject(LanguageService);
  private readonly toast = inject(ToastService);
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
    this.resumeService.exportFile(item.id, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename('Candidate', item.companyName || item.jobTitle || item.title, format);
        const name = this.resumeService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${name}`);
        this.load(this.pageIndex());
      },
    });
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

