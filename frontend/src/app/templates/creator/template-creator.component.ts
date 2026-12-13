import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ResumeTemplate } from '../../core/models/api.models';
import { TemplateService } from '../../core/services/template.service';
import { ToastService } from '../../core/services/toast.service';
import { ResumePreviewComponent } from '../../shared/components/resume-preview/resume-preview.component';
import { SAMPLE_RESUME } from '../template-layout';

/** Inline template builder with a live preview; emits the saved template. */
@Component({
  selector: 'app-template-creator',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    ResumePreviewComponent,
  ],
  templateUrl: './template-creator.component.html',
  styleUrl: './template-creator.component.scss',
})
export class TemplateCreatorComponent {
  private readonly templateService = inject(TemplateService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly created = output<ResumeTemplate>();
  readonly cancel = output<void>();

  readonly creating = signal(false);
  readonly sample = SAMPLE_RESUME;

  readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    category: ['CUSTOM'],
    description: ['Clean custom ATS-safe resume layout tailored for modern hiring teams.'],
    atsFriendly: [true],
    accentColor: ['#0F766E'],
    secondaryColor: ['#334155'],
    fontFamily: ['Helvetica'],
    headerAlignment: ['LEFT'],
    sectionDivider: ['LINE'],
    headingSizePt: [11],
    bodySizePt: [10],
    marginInches: [0.65],
  });

  draftPreviewTemplate(): ResumeTemplate {
    const v = this.createForm.getRawValue();
    return {
      id: 0,
      templateKey: 'custom-preview',
      name: v.name || 'Custom Template Preview',
      description: v.description || '',
      category: v.category || 'CUSTOM',
      atsFriendly: v.atsFriendly,
      displayOrder: 99,
      layoutConfig: {
        accentColor: v.accentColor,
        secondaryColor: v.secondaryColor,
        fontFamily: v.fontFamily,
        headerAlignment: v.headerAlignment,
        sectionDivider: v.sectionDivider,
        headingSizePt: v.headingSizePt,
        bodySizePt: v.bodySizePt,
        marginInches: v.marginInches,
      },
    };
  }

  createTemplate(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    const v = this.createForm.getRawValue();
    this.creating.set(true);
    this.templateService
      .create({
        name: v.name.trim(),
        category: v.category,
        description: v.description.trim(),
        atsFriendly: v.atsFriendly,
        layoutConfig: {
          accentColor: v.accentColor,
          secondaryColor: v.secondaryColor,
          fontFamily: v.fontFamily,
          headerAlignment: v.headerAlignment,
          sectionDivider: v.sectionDivider,
          headingSizePt: Number(v.headingSizePt) || 11,
          bodySizePt: Number(v.bodySizePt) || 10,
          marginInches: Number(v.marginInches) || 0.65,
        },
      })
      .subscribe({
        next: (created) => {
          this.creating.set(false);
          this.createForm.patchValue({ name: '' });
          this.toast.success(`Template "${created.name}" added`);
          this.created.emit(created);
        },
        error: () => this.creating.set(false),
      });
  }
}
