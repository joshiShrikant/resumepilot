import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { AiAction } from '../resume-editor.models';
import { ContentItem, asComma, asStrings, moveInArray, parseCommaList } from './section-content';

/** One role in an EXPERIENCE section, with an editable bullet list. Edits the item in place. */
@Component({
  selector: 'app-experience-item-editor',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatMenuModule],
  templateUrl: './experience-item-editor.component.html',
  styleUrl: './experience-item-editor.component.scss',
  host: { style: 'display: contents' },
})
export class ExperienceItemEditorComponent {
  @Input({ required: true }) item!: ContentItem;
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly aiBusy = input(false);
  readonly actions = input<AiAction[]>([]);

  @Output() readonly changed = new EventEmitter<void>();
  @Output() readonly move = new EventEmitter<number>();
  @Output() readonly remove = new EventEmitter<void>();
  @Output() readonly aiAction = new EventEmitter<string>();

  readonly asStrings = asStrings;
  readonly asComma = asComma;

  recordMutation(): void {
    this.changed.emit();
  }

  setComma(key: string, raw: string): void {
    this.item[key] = parseCommaList(raw);
    this.recordMutation();
  }

  private get bullets(): string[] {
    if (!Array.isArray(this.item['bullets'])) this.item['bullets'] = [];
    return this.item['bullets'] as string[];
  }

  updateBullet(idx: number, text: string): void {
    this.bullets[idx] = text;
    this.recordMutation();
  }

  moveBullet(idx: number, delta: number): void {
    if (!Array.isArray(this.item['bullets'])) return;
    if (moveInArray(this.bullets, idx, delta)) this.recordMutation();
  }

  removeBullet(idx: number): void {
    this.bullets.splice(idx, 1);
    this.recordMutation();
  }

  addBullet(): void {
    this.bullets.push('');
    this.recordMutation();
  }
}
