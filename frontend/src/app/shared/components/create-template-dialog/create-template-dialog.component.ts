import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { TemplateService } from '../../../core/services/template.service';
import { ToastService } from '../../../core/services/toast.service';
import { ResumeTemplate } from '../../../core/models/api.models';

interface ColorPreset {
  name: string;
  accent: string;
  secondary: string;
}

@Component({
  selector: 'app-create-template-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
  ],
  templateUrl: './create-template-dialog.component.html',
  styleUrl: './create-template-dialog.component.scss',
})
export class CreateTemplateDialogComponent {
  readonly dialogRef = inject(MatDialogRef<CreateTemplateDialogComponent>);
  private readonly fb = inject(FormBuilder);
  private readonly templateService = inject(TemplateService);
  private readonly toast = inject(ToastService);

  readonly saving = signal(false);

  readonly presets: ColorPreset[] = [
    { name: 'Executive Navy', accent: '#1e3a8a', secondary: '#475569' },
    { name: 'Modern Teal', accent: '#0f766e', secondary: '#334155' },
    { name: 'Ruby Bold', accent: '#9f1239', secondary: '#475569' },
    { name: 'Emerald Forest', accent: '#065f46', secondary: '#374151' },
    { name: 'Slate Minimal', accent: '#334155', secondary: '#64748b' },
    { name: 'Indigo Tech', accent: '#4338ca', secondary: '#475569' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    category: ['CUSTOM'],
    description: [''],
    atsFriendly: [true],
    accentColor: ['#1e3a8a'],
    secondaryColor: ['#475569'],
    fontFamily: ['Helvetica'],
    headerAlignment: ['LEFT'],
    sectionDivider: ['LINE'],
    headingSizePt: [11],
    bodySizePt: [10],
    marginInches: [0.65],
  });

  applyPreset(p: ColorPreset): void {
    this.form.patchValue({
      accentColor: p.accent,
      secondaryColor: p.secondary,
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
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
          this.saving.set(false);
          this.toast.success(`Template "${created.name}" created successfully`);
          this.dialogRef.close(created);
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message || 'Failed to create template');
        },
      });
  }
}
