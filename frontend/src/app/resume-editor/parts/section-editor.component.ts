import { Component, EventEmitter, Input, Output, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ResumeSection } from '../../core/models/api.models';
import { AiAction, SectionItemAiAction } from '../resume-editor.models';
import { ExperienceItemEditorComponent } from './experience-item-editor.component';
import { ProjectItemEditorComponent } from './project-item-editor.component';
import {
  ContentItem,
  asComma,
  asGroups,
  asItems,
  asLines,
  moveInArray,
  newExperienceItem,
  newProjectItem,
  parseCommaList,
  parseLines,
} from './section-content';

/**
 * Card for one resume section (title, visibility, order) with a body that
 * depends on its type. Edits the section in place and emits `changed`.
 */
@Component({
  selector: 'app-resume-section-editor',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    ExperienceItemEditorComponent,
    ProjectItemEditorComponent,
  ],
  templateUrl: './section-editor.component.html',
  styleUrl: './section-editor.component.scss',
})
export class ResumeSectionEditorComponent {
  @Input({ required: true }) sec!: ResumeSection;
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly aiBusy = input(false);
  readonly itemActions = input<AiAction[]>([]);

  @Output() readonly changed = new EventEmitter<void>();
  @Output() readonly move = new EventEmitter<number>();
  @Output() readonly remove = new EventEmitter<void>();
  @Output() readonly aiAction = new EventEmitter<SectionItemAiAction>();
  @Output() readonly importExperiences = new EventEmitter<void>();
  @Output() readonly pullSkills = new EventEmitter<void>();

  readonly asGroups = asGroups;
  readonly asItems = asItems;
  readonly asComma = asComma;
  readonly asLines = asLines;

  recordMutation(): void {
    this.changed.emit();
  }

  setComma(obj: ContentItem, key: string, raw: string): void {
    obj[key] = parseCommaList(raw);
    this.recordMutation();
  }

  setLines(obj: ContentItem, key: string, raw: string): void {
    obj[key] = parseLines(raw);
    this.recordMutation();
  }

  addSkillGroup(sec: ResumeSection): void {
    asGroups(sec.content).push({ category: 'OTHER', skills: [] });
    this.recordMutation();
  }

  removeSkillGroup(sec: ResumeSection, idx: number): void {
    asGroups(sec.content).splice(idx, 1);
    this.recordMutation();
  }

  addExperienceItem(sec: ResumeSection): void {
    asItems(sec.content).push(newExperienceItem());
    this.recordMutation();
  }

  addProjectItem(sec: ResumeSection): void {
    asItems(sec.content).push(newProjectItem());
    this.recordMutation();
  }

  moveArrayItem(sec: ResumeSection, idx: number, delta: number): void {
    if (moveInArray(asItems(sec.content), idx, delta)) this.recordMutation();
  }

  removeArrayItem(sec: ResumeSection, idx: number): void {
    asItems(sec.content).splice(idx, 1);
    this.recordMutation();
  }
}
