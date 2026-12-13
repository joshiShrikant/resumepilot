import { Component, input, model, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AutoApplyApplication } from '../../core/models/api.models';
import { AtsScoreBadgeComponent } from '../../shared/components/ats-score-badge/ats-score-badge.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

/** Searchable, paged list of prepared packets. */
@Component({
  selector: 'app-application-tracker',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
    AtsScoreBadgeComponent,
    EmptyStateComponent,
  ],
  templateUrl: './application-tracker.component.html',
  styleUrl: './application-tracker.component.scss',
})
export class ApplicationTrackerComponent {
  readonly items = input<AutoApplyApplication[]>([]);
  readonly total = input(0);
  readonly pageIndex = input(0);
  readonly pageSize = input(10);
  readonly search = model('');
  readonly status = model('');

  readonly refresh = output<void>();
  readonly page = output<PageEvent>();
  readonly goToLaunchpad = output<void>();
  readonly review = output<AutoApplyApplication>();
  readonly openForm = output<AutoApplyApplication>();
  readonly markApplied = output<AutoApplyApplication>();
  readonly remove = output<AutoApplyApplication>();
}
