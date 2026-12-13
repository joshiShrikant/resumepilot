import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PendingAiReview } from '../resume-editor.models';

/** Side-by-side current vs AI-suggested text with accept/reject. */
@Component({
  selector: 'app-ai-suggestion-review',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './ai-suggestion-review.component.html',
  styleUrl: './ai-suggestion-review.component.scss',
})
export class AiSuggestionReviewComponent {
  readonly review = input.required<PendingAiReview>();
  readonly accept = output<void>();
  readonly reject = output<void>();
}
