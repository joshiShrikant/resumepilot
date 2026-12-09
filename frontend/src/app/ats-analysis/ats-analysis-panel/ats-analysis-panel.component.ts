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
  template: `
    <div class="analysis-wrap">
      <div class="rp-disclaimer">
        <mat-icon>warning_amber</mat-icon>
        <div>
          <strong>Estimated Compatibility Indicator:</strong>
          {{ analysis.scoreDisclaimer }} Missing skills shown below reflect genuine gaps relative to your Master Resume — never invent unverified technologies.
        </div>
      </div>

      <div class="rp-grid-3">
        <div class="rp-card score-card">
          <div class="metric-title">Estimated Compatibility Score</div>
          <div class="score-row">
            <span class="big-num">{{ analysis.estimatedAtsScore }}%</span>
            <app-ats-score-badge [score]="analysis.estimatedAtsScore" [showLabel]="true"></app-ats-score-badge>
          </div>
          <mat-progress-bar mode="determinate" [value]="analysis.estimatedAtsScore"></mat-progress-bar>
        </div>

        <div class="rp-card score-card">
          <div class="metric-title">Verified Keyword Coverage</div>
          <div class="score-row">
            <span class="big-num">{{ analysis.keywordCoveragePct }}%</span>
            <span class="rp-muted" style="font-size:0.84rem;">
              {{ analysis.matchingSkills.length }} matched &middot; {{ analysis.missingSkills.length }} missing
            </span>
          </div>
          <mat-progress-bar mode="determinate" color="accent" [value]="analysis.keywordCoveragePct"></mat-progress-bar>
        </div>

        <div class="rp-card score-card">
          <div class="metric-title">Experience Alignment</div>
          <p class="align-summary">{{ analysis.experienceAlignmentSummary || 'Aligned with master experience profile.' }}</p>
          <div class="rp-muted" style="font-size:0.75rem;">
            Model: {{ analysis.aiModel }} ({{ analysis.promptVersion }})
          </div>
        </div>
      </div>

      <div class="rp-grid-3">
        <section class="rp-card">
          <h3 class="group-title match">Matching Skills ({{ analysis.matchingSkills.length }})</h3>
          <div class="chip-wrap">
            @for (sk of analysis.matchingSkills; track sk) {
              <span class="rp-chip chip-match">{{ sk }}</span>
            }
            @if (analysis.matchingSkills.length === 0) {
              <span class="rp-muted">No exact matches identified.</span>
            }
          </div>
        </section>

        <section class="rp-card">
          <h3 class="group-title partial">Partial Matches ({{ analysis.partialMatchingSkills.length }})</h3>
          <div class="chip-wrap">
            @for (sk of analysis.partialMatchingSkills; track sk) {
              <span class="rp-chip chip-partial">{{ sk }}</span>
            }
            @if (analysis.partialMatchingSkills.length === 0) {
              <span class="rp-muted">None flagged.</span>
            }
          </div>
        </section>

        <section class="rp-card">
          <h3 class="group-title missing">Missing Skills / Gaps ({{ analysis.missingSkills.length }})</h3>
          <div class="chip-wrap">
            @for (sk of analysis.missingSkills; track sk) {
              <span class="rp-chip chip-missing">
                <span>{{ sk }}</span>
                @if (showAddButtons) {
                  <button mat-icon-button class="add-skill-btn" type="button"
                    [matTooltip]="'Add &quot;' + sk + '&quot; to Master Resume'"
                    (click)="addSkillsToMaster.emit([sk])">
                    <mat-icon>add_circle_outline</mat-icon>
                  </button>
                }
              </span>
            }
            @if (analysis.missingSkills.length === 0) {
              <span class="rp-muted">No critical missing skills identified!</span>
            }
          </div>
          @if (showAddButtons && analysis.missingSkills.length > 0) {
            <div style="margin-top:10px;">
              <button mat-stroked-button type="button" (click)="addSkillsToMaster.emit(analysis.missingSkills)">
                <mat-icon>playlist_add</mat-icon> Add All Missing Skills to Master Resume
              </button>
            </div>
          }
        </section>
      </div>

      <div class="rp-grid-2">
        <section class="rp-card">
          <h3>Important ATS Keywords</h3>
          <div class="chip-wrap" style="margin-bottom:14px;">
            @for (kw of analysis.importantAtsKeywords; track kw) {
              <span class="rp-chip chip-accent">{{ kw }}</span>
            }
          </div>

          <h3>Relevant Experiences &amp; Projects</h3>
          <ul>
            @for (item of analysis.relevantExperiences; track item) {
              <li>{{ item }}</li>
            }
            @for (proj of analysis.relevantProjects; track proj) {
              <li>Project: {{ proj }}</li>
            }
          </ul>
        </section>

        <section class="rp-card">
          <h3>Potential Gaps &amp; Truthful Suggestions</h3>
          @if (analysis.potentialGaps.length > 0) {
            <ul>
              @for (gap of analysis.potentialGaps; track gap) {
                <li class="gap-row">
                  <span>{{ gap }}</span>
                  @if (showAddButtons) {
                    <button mat-icon-button class="note-btn" type="button" matTooltip="Add to Master Resume Notes"
                      (click)="addSuggestionToMaster.emit(gap)">
                      <mat-icon>add_circle_outline</mat-icon>
                    </button>
                  }
                </li>
              }
            </ul>
          }
          <h4>Recommendations</h4>
          <ul>
            @for (sug of analysis.improvementSuggestions; track sug) {
              <li class="gap-row">
                <span>{{ sug }}</span>
                @if (showAddButtons) {
                  <button mat-icon-button class="note-btn" type="button" matTooltip="Add to Master Resume Notes"
                    (click)="addSuggestionToMaster.emit(sug)">
                    <mat-icon>add_circle_outline</mat-icon>
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .analysis-wrap {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .metric-title {
      font-size: 0.8rem;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .score-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 8px 0 10px;
    }
    .big-num {
      font-size: 1.75rem;
      font-weight: 700;
    }
    .align-summary {
      margin: 8px 0;
      font-size: 0.88rem;
      color: #334155;
    }
    h3, h4 {
      margin: 0 0 10px;
      font-size: 0.98rem;
      font-weight: 600;
    }
    .group-title.match { color: #166534; }
    .group-title.partial { color: #92400e; }
    .group-title.missing { color: #991b1b; }
    .chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    ul {
      margin: 0 0 12px;
      padding-left: 18px;
      font-size: 0.88rem;
      color: #334155;
      li {
        margin-bottom: 4px;
      }
    }
    .gap-row {
      display: flex;
      align-items: center;
      gap: 6px;
      list-style: disc;
    }
    .add-skill-btn {
      width: 18px;
      height: 18px;
      min-width: 18px;
      min-height: 18px;
      padding: 0;
      margin: 0 0 0 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      vertical-align: middle;
      transform: translateY(-2px);
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
        color: #991b1b;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      &:hover mat-icon {
        color: #1e3a8a;
      }
    }
    .note-btn {
      width: 20px;
      height: 20px;
      min-width: 20px;
      min-height: 20px;
      padding: 0;
      margin-left: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      vertical-align: middle;
      transform: translateY(-1px);
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
        color: #1e3a8a;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      &:hover mat-icon {
        color: #2563eb;
      }
    }
  `],
})
export class AtsAnalysisPanelComponent {
  @Input({ required: true }) analysis!: JobAnalysis;
  @Input() showAddButtons = false;

  @Output() addSkillsToMaster = new EventEmitter<string[]>();
  @Output() addSuggestionToMaster = new EventEmitter<string>();
}

