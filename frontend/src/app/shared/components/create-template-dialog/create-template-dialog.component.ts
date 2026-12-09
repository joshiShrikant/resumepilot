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
  template: `
    <h2 mat-dialog-title class="dialog-title">
      <mat-icon color="primary">style</mat-icon>
      <span>Create Custom Resume Template</span>
    </h2>

    <mat-dialog-content class="dialog-body">
      <form [formGroup]="form" (ngSubmit)="submit()" class="template-form">
        <!-- Row 1: Name, Category, ATS -->
        <div class="form-row-3">
          <mat-form-field appearance="outline">
            <mat-label>Template Name</mat-label>
            <input matInput formControlName="name" placeholder="e.g. Modern Teal Studio">
            @if (form.controls.name.invalid && form.controls.name.touched) {
              <mat-error>Name is required</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Category</mat-label>
            <mat-select formControlName="category">
              <mat-option value="CUSTOM">Custom</mat-option>
              <mat-option value="PROFESSIONAL">Professional</mat-option>
              <mat-option value="TECHNICAL">Technical</mat-option>
              <mat-option value="EXECUTIVE">Executive</mat-option>
              <mat-option value="EUROPEAN">European / DACH</mat-option>
              <mat-option value="MINIMAL">Minimalist</mat-option>
            </mat-select>
          </mat-form-field>

          <div class="ats-checkbox-col">
            <mat-checkbox formControlName="atsFriendly">ATS-Safe Layout</mat-checkbox>
          </div>
        </div>

        <!-- Description -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Description</mat-label>
          <input matInput formControlName="description" placeholder="Contemporary layout with bold header accent styling">
        </mat-form-field>

        <!-- Presets -->
        <div class="presets-section">
          <span class="preset-label">Color Presets:</span>
          <div class="preset-chips">
            @for (p of presets; track p.name) {
              <button
                type="button"
                class="preset-chip"
                (click)="applyPreset(p)"
                [title]="p.name">
                <span class="color-dot" [style.background]="p.accent"></span>
                <span>{{ p.name }}</span>
              </button>
            }
          </div>
        </div>

        <!-- Color & Typography Styling -->
        <div class="form-row-4">
          <div class="color-picker-item">
            <label>Accent Color</label>
            <div class="color-input-wrap">
              <input type="color" formControlName="accentColor" aria-label="Accent Color">
              <code>{{ form.get('accentColor')?.value }}</code>
            </div>
          </div>

          <div class="color-picker-item">
            <label>Secondary Color</label>
            <div class="color-input-wrap">
              <input type="color" formControlName="secondaryColor" aria-label="Secondary Color">
              <code>{{ form.get('secondaryColor')?.value }}</code>
            </div>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>Font Family</mat-label>
            <mat-select formControlName="fontFamily">
              <mat-option value="Helvetica">Helvetica (Clean Sans)</mat-option>
              <mat-option value="Arial">Arial (Standard)</mat-option>
              <mat-option value="Times">Times (Classic Serif)</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Header Align</mat-label>
            <mat-select formControlName="headerAlignment">
              <mat-option value="LEFT">Left</mat-option>
              <mat-option value="CENTER">Centered</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <!-- Margin & Section Divider -->
        <div class="form-row-3">
          <mat-form-field appearance="outline">
            <mat-label>Section Divider</mat-label>
            <mat-select formControlName="sectionDivider">
              <mat-option value="LINE">Accent Line</mat-option>
              <mat-option value="SOLID_DARK">Dark Rule</mat-option>
              <mat-option value="NONE">Minimal Spacing</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Heading Size (pt)</mat-label>
            <input matInput type="number" min="10" max="16" formControlName="headingSizePt">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Margin (inches)</mat-label>
            <input matInput type="number" step="0.05" min="0.4" max="1.2" formControlName="marginInches">
          </mat-form-field>
        </div>

        <!-- Live Visual Preview Box -->
        <div class="preview-box" [style.font-family]="form.get('fontFamily')?.value">
          <div
            class="pv-header"
            [class.pv-center]="form.get('headerAlignment')?.value === 'CENTER'">
            <div class="pv-name" [style.color]="form.get('accentColor')?.value">
              Alex Morgan
            </div>
            <div class="pv-contact" [style.color]="form.get('secondaryColor')?.value">
              alex&#64;example.com &bull; +1 (555) 019-2834 &bull; Seattle, WA
            </div>
          </div>

          <div class="pv-section">
            <div
              class="pv-sec-title"
              [style.color]="form.get('accentColor')?.value"
              [class.pv-divider-line]="form.get('sectionDivider')?.value === 'LINE'"
              [class.pv-divider-dark]="form.get('sectionDivider')?.value === 'SOLID_DARK'"
              [style.border-color]="form.get('accentColor')?.value">
              PROFESSIONAL EXPERIENCE
            </div>
            <div class="pv-entry">
              <div class="pv-entry-title">
                <strong>Staff Software Engineer</strong> &mdash; CloudScale Systems
              </div>
              <div class="pv-bullet">&bull; Led architecture of distributed backend microservices handling 10k+ req/sec.</div>
            </div>
          </div>
        </div>
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end" class="dialog-actions">
      <button mat-stroked-button type="button" (click)="dialogRef.close(null)">Cancel</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        (click)="submit()"
        [disabled]="saving() || form.invalid">
        <mat-icon>{{ saving() ? 'hourglass_empty' : 'check' }}</mat-icon>
        <span>{{ saving() ? 'Saving Template...' : 'Save &amp; Apply Template' }}</span>
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .dialog-title {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0;
      padding: 16px 24px;
      font-size: 1.25rem;
      border-bottom: 1px solid #e2e8f0;
    }
    .dialog-body {
      padding: 20px 24px;
      max-height: 80vh;
      overflow-y: auto;
    }
    .template-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .form-row-3 {
      display: grid;
      grid-template-columns: 2fr 1.5fr 1.2fr;
      gap: 14px;
      align-items: center;
    }
    .form-row-4 {
      display: grid;
      grid-template-columns: 1fr 1fr 1.4fr 1fr;
      gap: 14px;
      align-items: center;
    }
    .ats-checkbox-col {
      padding-bottom: 14px;
    }
    .presets-section {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .preset-label {
      font-size: 0.82rem;
      font-weight: 600;
      color: #64748b;
    }
    .preset-chips {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .preset-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 16px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.15s ease;
      &:hover {
        background: #f1f5f9;
        border-color: #94a3b8;
      }
    }
    .color-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      display: inline-block;
    }
    .color-picker-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 16px;
      label {
        font-size: 0.78rem;
        color: #475569;
        font-weight: 500;
      }
    }
    .color-input-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      input[type='color'] {
        width: 38px;
        height: 38px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 2px;
        cursor: pointer;
      }
      code {
        font-size: 0.82rem;
        color: #0f172a;
      }
    }
    .preview-box {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 16px 20px;
      background: #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
      margin-top: 6px;
    }
    .pv-header {
      margin-bottom: 12px;
      &.pv-center {
        text-align: center;
      }
    }
    .pv-name {
      font-size: 1.15rem;
      font-weight: 700;
      line-height: 1.2;
    }
    .pv-contact {
      font-size: 0.75rem;
      margin-top: 3px;
    }
    .pv-sec-title {
      font-size: 0.82rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      margin-bottom: 6px;
      padding-bottom: 2px;
      &.pv-divider-line {
        border-bottom: 1.5px solid;
      }
      &.pv-divider-dark {
        border-bottom: 2px solid #0f172a;
      }
    }
    .pv-entry {
      font-size: 0.78rem;
      color: #334155;
    }
    .pv-bullet {
      margin-top: 2px;
      padding-left: 8px;
      color: #475569;
    }
    .dialog-actions {
      padding: 12px 24px;
      border-top: 1px solid #e2e8f0;
    }
  `],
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
