import { Component, input } from '@angular/core';
import { JobAnalysis } from '../../core/models/api.models';

/** Step 2: read-only summary of the analysed job description. */
@Component({
  selector: 'app-job-analysis-summary',
  standalone: true,
  templateUrl: './job-analysis-summary.component.html',
  styleUrl: './job-analysis-summary.component.scss',
  host: { style: 'display: contents' },
})
export class JobAnalysisSummaryComponent {
  readonly analysis = input.required<JobAnalysis>();
}
