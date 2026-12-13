import { Component, input, output } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DocumentExportRecord, GeneratedResume } from '../../core/models/api.models';

/** Step 7: download buttons, cover-letter link and the export log. */
@Component({
  selector: 'app-resume-export-panel',
  standalone: true,
  imports: [RouterModule, MatButtonModule, MatIconModule],
  templateUrl: './resume-export-panel.component.html',
  styleUrl: './resume-export-panel.component.scss',
  host: { style: 'display: contents' },
})
export class ResumeExportPanelComponent {
  readonly resume = input.required<GeneratedResume>();
  readonly exports = input<DocumentExportRecord[]>([]);
  readonly fileName = input('');
  readonly busy = input(false);
  readonly export = output<'docx' | 'pdf'>();
}
