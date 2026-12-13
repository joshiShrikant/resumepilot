import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ResumeEvaluationResult } from '../../core/models/api.models';

/** Result card for "AI Factual & Quality Audit". */
@Component({
  selector: 'app-resume-evaluation-panel',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './evaluation-panel.component.html',
  styleUrl: './evaluation-panel.component.scss',
})
export class ResumeEvaluationPanelComponent {
  readonly evaluation = input.required<ResumeEvaluationResult>();
  readonly dismiss = output<void>();
}
