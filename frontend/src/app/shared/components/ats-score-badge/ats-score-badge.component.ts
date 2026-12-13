import { Component, Input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-ats-score-badge',
  standalone: true,
  imports: [MatTooltipModule],
  templateUrl: './ats-score-badge.component.html',
  styleUrl: './ats-score-badge.component.scss',
})
export class AtsScoreBadgeComponent {
  @Input() score = 0;
  @Input() showLabel = false;
  @Input() label = 'Est. Match';
}

