import { Component, Input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-ats-score-badge',
  standalone: true,
  imports: [MatTooltipModule],
  template: `
    <div
      class="score-pill"
      [class.high]="score >= 75"
      [class.medium]="score >= 50 && score < 75"
      [class.low]="score < 50"
      matTooltip="Estimated compatibility indicator based on verified master resume skills and job description keywords (not an external ATS score).">
      <span class="score-num">{{ score }}%</span>
      @if (showLabel) {
        <span class="score-text">{{ label }}</span>
      }
    </div>
  `,
  styles: [`
    .score-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-weight: 600;
      font-size: 0.82rem;
      border: 1px solid transparent;
    }
    .high {
      background: #dcfce7;
      color: #166534;
      border-color: #bbf7d0;
    }
    .medium {
      background: #fef3c7;
      color: #92400e;
      border-color: #fde68a;
    }
    .low {
      background: #fee2e2;
      color: #991b1b;
      border-color: #fecaca;
    }
    .score-text {
      font-weight: 500;
      font-size: 0.75rem;
      opacity: 0.9;
    }
  `],
})
export class AtsScoreBadgeComponent {
  @Input() score = 0;
  @Input() showLabel = false;
  @Input() label = 'Est. Match';
}

