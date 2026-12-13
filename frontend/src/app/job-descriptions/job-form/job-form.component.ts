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
  templateUrl: './job-form.component.html',
  styleUrl: './job-form.component.scss',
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

