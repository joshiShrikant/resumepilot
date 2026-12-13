import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MockTestSummary } from '../../core/models/api.models';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

/** Paged list of past mock tests with status filter. */
@Component({
  selector: 'app-mock-test-history',
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
    EmptyStateComponent,
  ],
  templateUrl: './mock-test-history.component.html',
  styleUrl: './mock-test-history.component.scss',
  host: { style: 'display: contents' },
})
export class MockTestHistoryComponent {
  readonly items = input<MockTestSummary[]>([]);
  readonly total = input(0);
  readonly pageIndex = input(0);
  readonly pageSize = input(8);
  readonly statusFilter = input('');

  readonly statusFilterChange = output<string>();
  readonly open = output<number>();
  readonly remove = output<MockTestSummary>();
  readonly page = output<PageEvent>();
}
