import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { JobService } from '../../core/services/job.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-job-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonToggleModule,
    MatProgressBarModule,
  ],
  template: `
    <div class="rp-page" style="max-width:920px;">
      <div class="rp-page-header">
        <div>
          <h1>{{ editId() ? 'Edit Job Application' : 'Create New Job Application' }}</h1>
          <p>Paste a job description or upload a TXT/PDF/DOCX posting to analyze fit and tailor a resume.</p>
        </div>
        <a mat-stroked-button routerLink="/jobs">
          <mat-icon>arrow_back</mat-icon> Back to Jobs
        </a>
      </div>

      @if (saving()) {
        <mat-progress-bar mode="indeterminate" style="margin-bottom:14px;"></mat-progress-bar>
      }

      <div class="rp-card">
        @if (!editId()) {
          <div style="margin-bottom:18px;">
            <mat-button-toggle-group [value]="inputMode()" (change)="inputMode.set($event.value)">
              <mat-button-toggle value="paste">Paste Job Description</mat-button-toggle>
              <mat-button-toggle value="file">Upload JD File (TXT / PDF / DOCX)</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit(false)" class="job-form">
          <div class="rp-grid-2">
            <mat-form-field appearance="outline">
              <mat-label>Company Name</mat-label>
              <input matInput formControlName="companyName" placeholder="e.g. Stripe">
              @if (form.controls.companyName.touched && form.controls.companyName.invalid) {
                <mat-error>Company name is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Job Title</mat-label>
              <input matInput formControlName="jobTitle" placeholder="e.g. Senior Java Angular Engineer">
              @if (form.controls.jobTitle.touched && form.controls.jobTitle.invalid) {
                <mat-error>Job title is required</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Job Location (Optional)</mat-label>
              <input matInput formControlName="jobLocation" placeholder="Remote / San Francisco, CA">
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Employment Type (Optional)</mat-label>
              <mat-select formControlName="employmentType">
                <mat-option value="">Not Specified</mat-option>
                <mat-option value="Full-Time">Full-Time</mat-option>
                <mat-option value="Contract">Contract</mat-option>
                <mat-option value="Part-Time">Part-Time</mat-option>
                <mat-option value="Internship">Internship</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Job Posting URL (Optional)</mat-label>
            <input matInput formControlName="jobUrl" placeholder="https://company.com/careers/role">
          </mat-form-field>

          @if (inputMode() === 'paste' || editId()) {
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Complete Job Description (Required, min 30 characters)</mat-label>
              <textarea matInput rows="10" formControlName="descriptionText" placeholder="Paste the full job responsibilities, required qualifications, and preferred skills here..."></textarea>
              @if (form.controls.descriptionText.touched && form.controls.descriptionText.invalid) {
                <mat-error>Provide a job description of at least 30 characters</mat-error>
              }
            </mat-form-field>
          } @else {
            <div class="upload-box">
              <input #jdFile type="file" hidden accept=".txt,.pdf,.docx" (change)="onFileSelected($event)">
              <button mat-stroked-button type="button" (click)="jdFile.click()">
                <mat-icon>attach_file</mat-icon> Select JD File (.txt, .pdf, .docx)
              </button>
              <span class="rp-muted" style="margin-left:12px;">
                {{ selectedFile()?.name || 'No file selected' }}
              </span>
            </div>
          }

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Additional Tailoring Instructions (Optional)</mat-label>
            <textarea matInput rows="3" formControlName="additionalInstructions" placeholder="e.g. Emphasize distributed systems and MySQL query tuning while keeping summary under 3 sentences."></textarea>
          </mat-form-field>

          <div class="rp-actions-row" style="justify-content:flex-end;margin-top:8px;">
            <button mat-stroked-button type="submit" [disabled]="saving()">
              Save Job Description
            </button>
            <button mat-flat-button color="primary" type="button" (click)="submit(true)" [disabled]="saving()">
              <mat-icon>analytics</mat-icon>
              <span>Save &amp; Run ATS Analysis</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .job-form {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .upload-box {
      padding: 20px;
      border: 1.5px dashed #cbd5e1;
      border-radius: 10px;
      background: #f8fafc;
      margin-bottom: 14px;
    }
  `],
})
export class JobFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly jobService = inject(JobService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly editId = signal<number | null>(null);
  readonly inputMode = signal<'paste' | 'file'>('paste');
  readonly selectedFile = signal<File | null>(null);
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    companyName: ['', Validators.required],
    jobTitle: ['', Validators.required],
    jobLocation: [''],
    jobUrl: [''],
    employmentType: [''],
    descriptionText: ['', [Validators.required, Validators.minLength(30)]],
    additionalInstructions: [''],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      if (!Number.isNaN(id)) {
        this.editId.set(id);
        this.jobService.getById(id).subscribe({
          next: (job) => {
            this.form.patchValue({
              companyName: job.companyName,
              jobTitle: job.jobTitle,
              jobLocation: job.jobLocation || '',
              jobUrl: job.jobUrl || '',
              employmentType: job.employmentType || '',
              descriptionText: job.descriptionText,
              additionalInstructions: job.additionalInstructions || '',
            });
          },
        });
      }
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] || null);
  }

  submit(goToAnalysis: boolean): void {
    if (this.inputMode() === 'file' && !this.editId()) {
      const file = this.selectedFile();
      if (!this.form.controls.companyName.valid || !this.form.controls.jobTitle.valid || !file) {
        this.form.controls.companyName.markAsTouched();
        this.form.controls.jobTitle.markAsTouched();
        this.toast.error('Company name, job title, and JD file are required.');
        return;
      }
      this.saving.set(true);
      const val = this.form.getRawValue();
      this.jobService
        .uploadFile(
          file,
          val.companyName,
          val.jobTitle,
          val.jobLocation || undefined,
          val.jobUrl || undefined,
          val.employmentType || undefined,
          val.additionalInstructions || undefined
        )
        .subscribe({
          next: (saved) => this.afterSave(saved.id, goToAnalysis),
          error: () => this.saving.set(false),
        });
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const payload = this.form.getRawValue();
    const obs$ = this.editId()
      ? this.jobService.update(this.editId()!, payload)
      : this.jobService.create(payload);

    obs$.subscribe({
      next: (saved) => this.afterSave(saved.id, goToAnalysis),
      error: () => this.saving.set(false),
    });
  }

  private afterSave(id: number, goToAnalysis: boolean): void {
    this.saving.set(false);
    this.toast.success('Job description saved!');
    if (goToAnalysis) {
      this.router.navigate(['/ats-analysis', id]);
    } else {
      this.router.navigate(['/jobs']);
    }
  }
}

