import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { JobAnalysis } from '../../core/models/api.models';
import { AtsScoreBadgeComponent } from '../../shared/components/ats-score-badge/ats-score-badge.component';

@Component({
  selector: 'app-ats-analysis-panel',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, AtsScoreBadgeComponent],
  templateUrl: './ats-analysis-panel.component.html',
  styleUrl: './ats-analysis-panel.component.scss',
})
export class AtsAnalysisPanelComponent {
  @Input({ required: true }) analysis!: JobAnalysis;
  @Input() showAddButtons = false;

  @Output() addSkillsToMaster = new EventEmitter<string[]>();
  @Output() addSuggestionToMaster = new EventEmitter<string>();
}

