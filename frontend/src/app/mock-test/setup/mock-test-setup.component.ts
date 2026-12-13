import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { JobDescription } from '../../core/models/api.models';
import { MockTestSetupForm } from './mock-test-setup-form';

/** "Configure New AI Mock Test" card. Edits the parent-owned form; emits start. */
@Component({
  selector: 'app-mock-test-setup',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './mock-test-setup.component.html',
  styleUrl: './mock-test-setup.component.scss',
  host: { style: 'display: contents' },
})
export class MockTestSetupComponent {
  @Input({ required: true }) form!: MockTestSetupForm;
  readonly savedJobs = input<JobDescription[]>([]);
  readonly generating = input(false);
  @Output() readonly start = new EventEmitter<void>();

  onSavedJobSelected(jobId: number | null): void {
    if (!jobId) return;
    this.form.applySavedJob(this.savedJobs().find((j) => j.id === jobId));
  }
}
