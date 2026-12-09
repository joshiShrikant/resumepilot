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
import { JobService } from '../../core/services/job.service';
import { ToastService } from '../../core/services/toast.service';
import { JobDescription } from '../../core/models/api.models';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-job-list',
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
    EmptyStateComponent,
  ],
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Job Applications &amp; Descriptions</h1>
          <p>Store job postings you apply to, run ATS gap analyses, and launch tailored resume generation.</p>
        </div>
      </div>

      <div class="rp-card filters-bar" style="margin-bottom:18px;">
        <mat-form-field appearance="outline" style="flex:1;min-width:220px;">
          <mat-label>Search company or job title</mat-label>
          <input matInput [(ngModel)]="query" (keyup.enter)="load(0)">
          <button mat-icon-button matSuffix type="button" (click)="load(0)">
            <mat-icon>search</mat-icon>
          </button>
        </mat-form-field>

        <mat-form-field appearance="outline" style="width:200px;">
          <mat-label>Status</mat-label>
          <mat-select [(ngModel)]="statusFilter" (selectionChange)="load(0)">
            <mat-option value="">All Statuses</mat-option>
            <mat-option value="SAVED">Saved</mat-option>
            <mat-option value="ANALYZED">Analyzed</mat-option>
            <mat-option value="RESUME_GENERATED">Resume Generated</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (jobs().length === 0) {
        <app-empty-state
          icon="work_outline"
          title="No job descriptions saved yet"
          description="Save a job description to extract required skills, compare against your Master Resume, and generate a tailored resume."
          actionLabel="Add First Job Description"
          (action)="goCreate()">
        </app-empty-state>
      } @else {
        <div class="cards-stack">
          @for (job of jobs(); track job.id) {
            <article class="rp-card job-row">
              <div class="job-main">
                <div class="job-top">
                  <h3>{{ job.jobTitle }}</h3>
                  <span class="rp-chip chip-accent">{{ job.status }}</span>
                </div>
                <div class="job-meta">
                  <strong>{{ job.companyName }}</strong>
                  @if (job.jobLocation) { &middot; {{ job.jobLocation }} }
                  @if (job.employmentType) { &middot; {{ job.employmentType }} }
                  &middot; Added {{ job.createdAt | date:'mediumDate' }}
                </div>
                <p class="job-snippet">{{ job.descriptionText | slice:0:210 }}{{ job.descriptionText.length > 210 ? '...' : '' }}</p>
              </div>
              <div class="rp-actions-row">
                <a mat-stroked-button [routerLink]="['/ats-analysis', job.id]">
                  <mat-icon>analytics</mat-icon> Analyze ATS
                </a>
                <a mat-stroked-button [routerLink]="['/cover-letters']" [queryParams]="{ jobId: job.id }">
                  <mat-icon>mail_outline</mat-icon> Cover Letter
                </a>
                <a mat-flat-button color="primary" [routerLink]="['/generate']" [queryParams]="{ jobId: job.id }">
                  <mat-icon>auto_awesome</mat-icon> Tailor Resume
                </a>
                <a mat-stroked-button color="primary" [routerLink]="['/auto-apply']" [queryParams]="{ jobId: job.id }">
                  <mat-icon>rocket_launch</mat-icon> Auto Apply
                </a>
                <a mat-icon-button [routerLink]="['/jobs/edit', job.id]">
                  <mat-icon>edit</mat-icon>
                </a>
                <button mat-icon-button color="warn" (click)="deleteJob(job)">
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
          <a mat-flat-button color="primary" routerLink="/jobs/new">
            <mat-icon>add</mat-icon>
            <span>Create New Job Application</span>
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
    .job-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .job-main {
      flex: 1;
      min-width: 260px;
    }
    .job-top {
      display: flex;
      align-items: center;
      gap: 10px;
      h3 {
        margin: 0;
        font-size: 1.08rem;
      }
    }
    .job-meta {
      margin: 4px 0 8px;
      font-size: 0.85rem;
      color: #64748b;
    }
    .job-snippet {
      margin: 0;
      font-size: 0.88rem;
      color: #334155;
    }
  `],
})
export class JobListComponent implements OnInit {
  private readonly jobService = inject(JobService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly jobs = signal<JobDescription[]>([]);
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);

  query = '';
  statusFilter = '';
  readonly pageSize = 10;

  ngOnInit(): void {
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.pageIndex.set(page);
    this.jobService.list(this.query, this.statusFilter, page, this.pageSize).subscribe({
      next: (res) => {
        this.jobs.set(res.items);
        this.totalElements.set(res.totalElements);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onPage(event: PageEvent): void {
    this.load(event.pageIndex);
  }

  goCreate(): void {
    this.router.navigate(['/jobs/new']);
  }

  deleteJob(job: JobDescription): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Job Application?',
        message: `Remove "${job.jobTitle}" at ${job.companyName}? Previously generated resumes will still remain in Resume History.`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.jobService.delete(job.id).subscribe({
          next: () => {
            this.toast.success('Job application deleted');
            this.load(this.pageIndex());
          },
        });
      }
    });
  }
}

