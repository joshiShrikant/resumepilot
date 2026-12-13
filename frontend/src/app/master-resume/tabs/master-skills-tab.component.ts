import { Component, inject, signal } from '@angular/core';
import { FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastService } from '../../core/services/toast.service';
import { MasterResumeFormService } from '../master-resume-form.service';
import { PARENT_FORM_VIEW_PROVIDERS } from './parent-form';

@Component({
  selector: 'app-master-skills-tab',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  viewProviders: PARENT_FORM_VIEW_PROVIDERS,
  templateUrl: './master-skills-tab.component.html',
  styleUrl: './master-skills-tab.component.scss',
})
export class MasterSkillsTabComponent {
  private readonly masterForm = inject(MasterResumeFormService);
  private readonly toast = inject(ToastService);

  readonly skillCategories = this.masterForm.skillCategories;
  readonly showAddCategory = signal(false);
  newSkillCategory = 'BACKEND';
  newSkillName = '';
  newSkillProficiency = 'ADVANCED';
  newCategoryName = '';

  get skillsArray() {
    return this.masterForm.skillsArray;
  }

  getSkillsForCategory(categoryValue: string): FormGroup[] {
    return this.masterForm.getSkillsForCategory(categoryValue);
  }

  /** Adds the comma-separated names in the quick-add box to the chosen category. */
  addQuickSkills(): void {
    const raw = this.newSkillName.trim();
    if (!raw) return;
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((name) => this.masterForm.addSkill(name, this.newSkillCategory, this.newSkillProficiency));
    this.newSkillName = '';
  }

  addCustomCategory(): void {
    const raw = this.newCategoryName.trim();
    if (!raw) return;
    const { category, existed } = this.masterForm.addCustomCategory(raw);
    this.newSkillCategory = category.value;
    if (existed) {
      this.toast.info(`Category "${category.label}" is already available and selected`);
    } else {
      this.toast.success(`Category "${raw}" added successfully`);
    }
    this.newCategoryName = '';
    this.showAddCategory.set(false);
  }

  removeSkill(ctrl: FormGroup): void {
    const name = this.masterForm.removeSkill(ctrl);
    if (name !== null) {
      this.toast.info(`Removed "${name}" from Technical Skills`);
    }
  }
}
