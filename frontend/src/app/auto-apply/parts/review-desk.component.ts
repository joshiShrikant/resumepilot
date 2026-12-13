import { Component, inject, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AutoApplyApplication, ScreeningQuestionAnswer } from '../../core/models/api.models';
import { ToastService } from '../../core/services/toast.service';
import { AtsScoreBadgeComponent } from '../../shared/components/ats-score-badge/ats-score-badge.component';
import { copyToClipboard, quickCopyEntries } from '../auto-apply.utils';

export interface DocumentDownload {
  id: number;
  format: 'pdf' | 'docx';
}

/**
 * Review & launch desk for the active packet: documents, quick-copy fields,
 * screening answers (edited in place) and notes. Shows onboarding when empty.
 */
@Component({
  selector: 'app-review-desk',
  standalone: true,
  imports: [
    FormsModule,
    RouterModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    AtsScoreBadgeComponent,
  ],
  templateUrl: './review-desk.component.html',
  styleUrl: './review-desk.component.scss',
  host: { style: 'display: contents' },
})
export class ReviewDeskComponent {
  private readonly toast = inject(ToastService);

  readonly app = input<AutoApplyApplication | null>(null);
  readonly answers = input<ScreeningQuestionAnswer[]>([]);
  readonly answering = input(false);
  readonly newQuestion = model('');
  readonly notes = model('');

  readonly openForm = output<void>();
  readonly setStatus = output<string>();
  readonly downloadResume = output<DocumentDownload>();
  readonly downloadCover = output<DocumentDownload>();
  readonly draftQuestion = output<void>();
  readonly saveQa = output<void>();
  readonly saveNotes = output<void>();

  readonly quickCopyEntries = quickCopyEntries;

  copyText(label: string, value: string): void {
    copyToClipboard(this.toast, label, value);
  }
}
