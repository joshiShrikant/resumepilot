import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { AiAction } from '../resume-editor.models';
import { ContentItem, asComma, asLines, parseCommaList, parseLines } from './section-content';

/** One project in a PROJECTS section. Edits the item in place. */
@Component({
  selector: 'app-project-item-editor',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatMenuModule],
  templateUrl: './project-item-editor.component.html',
  styleUrl: './project-item-editor.component.scss',
  host: { style: 'display: contents' },
})
export class ProjectItemEditorComponent {
  @Input({ required: true }) item!: ContentItem;
  readonly aiBusy = input(false);
  readonly actions = input<AiAction[]>([]);

  @Output() readonly changed = new EventEmitter<void>();
  @Output() readonly remove = new EventEmitter<void>();
  @Output() readonly aiAction = new EventEmitter<string>();

  readonly asComma = asComma;
  readonly asLines = asLines;

  recordMutation(): void {
    this.changed.emit();
  }

  setComma(key: string, raw: string): void {
    this.item[key] = parseCommaList(raw);
    this.recordMutation();
  }

  setLines(key: string, raw: string): void {
    this.item[key] = parseLines(raw);
    this.recordMutation();
  }
}
