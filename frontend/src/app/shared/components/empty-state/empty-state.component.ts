import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="empty-box">
      <div class="empty-icon">
        <mat-icon>{{ icon }}</mat-icon>
      </div>
      <h3>{{ title }}</h3>
      <p>{{ description }}</p>
      @if (actionLabel) {
        <button mat-flat-button color="primary" (click)="action.emit()">
          {{ actionLabel }}
        </button>
      }
    </div>
  `,
  styles: [`
    .empty-box {
      text-align: center;
      padding: 48px 24px;
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
    }
    .empty-icon {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: #eff6ff;
      color: #1e3a8a;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    h3 {
      margin: 0 0 6px;
      font-size: 1.08rem;
      font-weight: 600;
    }
    p {
      margin: 0 auto 18px;
      max-width: 460px;
      color: #64748b;
      font-size: 0.92rem;
    }
  `],
})
export class EmptyStateComponent {
  @Input() icon = 'description';
  @Input() title = 'Nothing here yet';
  @Input() description = '';
  @Input() actionLabel = '';
  @Output() action = new EventEmitter<void>();
}

