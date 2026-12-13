import { Component, EventEmitter, Input, Output, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ResumeTemplate, SupportedLanguage } from '../../core/models/api.models';
import { LaunchpadForm } from '../auto-apply.utils';

/** Step 1 & 2: job URL inspection and packet options. Edits `form` in place. */
@Component({
  selector: 'app-launchpad-form',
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
  templateUrl: './launchpad-form.component.html',
  styleUrl: './launchpad-form.component.scss',
  host: { style: 'display: contents' },
})
export class LaunchpadFormComponent {
  @Input({ required: true }) form!: LaunchpadForm;
  readonly screeningQuestions = model('');
  readonly templates = input<ResumeTemplate[]>([]);
  readonly languages = input<SupportedLanguage[]>([]);
  readonly detectedPlatform = input('');
  readonly scrapeStatus = input('');
  readonly scrapeMessage = input('');
  readonly coPilotSupportNote = input('');
  readonly inspecting = input(false);
  readonly preparing = input(false);

  @Output() readonly inspect = new EventEmitter<void>();
  @Output() readonly prepare = new EventEmitter<void>();
  @Output() readonly reset = new EventEmitter<void>();
}
