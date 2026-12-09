import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { TemplateService } from '../core/services/template.service';
import { ToastService } from '../core/services/toast.service';
import { PersonalDetails, ResumeSection, ResumeTemplate } from '../core/models/api.models';
import { ResumePreviewComponent } from '../shared/components/resume-preview/resume-preview.component';
import { CreateTemplateDialogComponent } from '../shared/components/create-template-dialog/create-template-dialog.component';

@Component({
  selector: 'app-templates',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatTooltipModule,
    ResumePreviewComponent,
  ],
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Professional ATS Resume Templates</h1>
          <p>Switch seamlessly between ATS-safe visual layouts or add your own custom template design.</p>
        </div>
        <div class="rp-actions-row">
          <button mat-flat-button color="primary" type="button" (click)="openCreateTemplateDialog()">
            <mat-icon>add</mat-icon>
            <span>Add Resume Template</span>
          </button>
          <button mat-stroked-button type="button" (click)="showCreator.set(!showCreator())">
            <mat-icon>{{ showCreator() ? 'close' : 'tune' }}</mat-icon>
            <span>{{ showCreator() ? 'Close Builder' : 'Inline Customizer' }}</span>
          </button>
          <a mat-flat-button color="primary" routerLink="/generate">
            <mat-icon>auto_awesome</mat-icon> Create Tailored Resume
          </a>
        </div>
      </div>

      @if (showCreator()) {
        <section class="rp-card" style="margin-bottom:24px;">
          <div class="tpl-head" style="margin-bottom:14px;">
            <h2 style="margin:0;">Create Custom Resume Template</h2>
            <span class="rp-chip chip-accent">Live Preview Below</span>
          </div>
          <form [formGroup]="createForm" (ngSubmit)="createTemplate()" class="creator-grid">
            <div class="rp-grid-3">
              <mat-form-field appearance="outline">
                <mat-label>Template Name</mat-label>
                <input matInput formControlName="name" placeholder="e.g. Executive Teal Studio">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Category</mat-label>
                <mat-select formControlName="category">
                  <mat-option value="CUSTOM">CUSTOM</mat-option>
                  <mat-option value="PROFESSIONAL">PROFESSIONAL</mat-option>
                  <mat-option value="TECHNICAL">TECHNICAL</mat-option>
                  <mat-option value="EXECUTIVE">EXECUTIVE</mat-option>
                  <mat-option value="EUROPEAN">EUROPEAN</mat-option>
                  <mat-option value="MINIMAL">MINIMAL</mat-option>
                </mat-select>
              </mat-form-field>
              <div style="display:flex;align-items:center;padding-bottom:14px;">
                <mat-checkbox formControlName="atsFriendly">ATS-Friendly Layout</mat-checkbox>
              </div>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Description</mat-label>
              <textarea matInput rows="2" formControlName="description" placeholder="Clean two-tone executive header optimized for ATS parsers."></textarea>
            </mat-form-field>

            <div class="rp-grid-3">
              <div class="color-field">
                <label>Accent Color</label>
                <div class="color-row">
                  <input type="color" formControlName="accentColor" aria-label="Accent color picker">
                  <code>{{ createForm.get('accentColor')?.value }}</code>
                </div>
              </div>
              <div class="color-field">
                <label>Secondary Color</label>
                <div class="color-row">
                  <input type="color" formControlName="secondaryColor" aria-label="Secondary color picker">
                  <code>{{ createForm.get('secondaryColor')?.value }}</code>
                </div>
              </div>
              <mat-form-field appearance="outline">
                <mat-label>Font Family</mat-label>
                <mat-select formControlName="fontFamily">
                  <mat-option value="Helvetica">Helvetica (Sans-Serif)</mat-option>
                  <mat-option value="Arial">Arial (Clean Sans)</mat-option>
                  <mat-option value="Times">Times (Classic Serif)</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Header Alignment</mat-label>
                <mat-select formControlName="headerAlignment">
                  <mat-option value="LEFT">Left Aligned</mat-option>
                  <mat-option value="CENTER">Centered</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Section Divider</mat-label>
                <mat-select formControlName="sectionDivider">
                  <mat-option value="LINE">Accent Line</mat-option>
                  <mat-option value="SOLID_DARK">Solid Dark Rule</mat-option>
                  <mat-option value="NONE">Minimal Spacing</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Page Margin (inches)</mat-label>
                <input matInput type="number" step="0.05" min="0.4" max="1.2" formControlName="marginInches">
              </mat-form-field>
            </div>

            <div class="rp-actions-row" style="justify-content:flex-end;">
              <button mat-stroked-button type="button" (click)="showCreator.set(false)">Cancel</button>
              <button mat-flat-button color="primary" type="submit" [disabled]="creating() || createForm.invalid">
                <mat-icon>save</mat-icon>
                <span>{{ creating() ? 'Saving Template...' : 'Save Template' }}</span>
              </button>
            </div>
          </form>

          <div style="margin-top:18px;border-top:1px solid #e2e8f0;padding-top:16px;">
            <h3 style="margin-top:0;">New Template Live Preview</h3>
            <app-resume-preview
              [contact]="sampleContact"
              [professionalSummary]="sampleSummary"
              [sections]="sampleSections"
              [template]="draftPreviewTemplate()">
            </app-resume-preview>
          </div>
        </section>
      }

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else {
        <div class="templates-split-container">
          <!-- Left Column: All Templates -->
          <div class="templates-sidebar">
            <div class="sidebar-header">
              <h3>Templates ({{ templates().length }})</h3>
              <span class="rp-muted" style="font-size:0.8rem;">Click to preview live</span>
            </div>
            <div class="templates-stack">
              @for (tpl of templates(); track tpl.id) {
                <div
                  class="rp-card tpl-card"
                  [class.selected]="selected()?.id === tpl.id"
                  (click)="selected.set(tpl)">
                  <div class="tpl-head">
                    <strong>{{ tpl.name }}</strong>
                    @if (tpl.atsFriendly) {
                      <span class="rp-chip chip-match">ATS Safe</span>
                    }
                  </div>
                  <p class="rp-muted tpl-card-desc">{{ tpl.description }}</p>
                  <div class="tpl-footer-row">
                    <span class="rp-chip chip-accent">{{ tpl.category }}</span>
                    <div class="tpl-badges">
                      <span class="color-dot" [style.background]="getAccentColor(tpl)" [matTooltip]="'Accent: ' + getAccentColor(tpl)"></span>
                      <span class="font-tag">{{ getFontFamily(tpl) }}</span>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Right Column: Live Resume Preview -->
          <div class="templates-preview-area">
            @if (selected()) {
              <div class="rp-card preview-card">
                <div class="preview-header">
                  <div>
                    <h2 style="margin:0;font-size:1.05rem;">Live Preview: {{ selected()!.name }}</h2>
                    <span class="rp-muted" style="font-size:0.82rem;">
                      {{ selected()!.category }} &middot; Font: {{ getFontFamily(selected()) }} &middot; Align: {{ getHeaderAlignment(selected()) }}
                    </span>
                  </div>
                  <a mat-flat-button color="primary" routerLink="/generate" style="height:34px;line-height:34px;font-size:0.82rem;">
                    <mat-icon style="font-size:16px;width:16px;height:16px;margin-right:4px;">auto_awesome</mat-icon>
                    <span>Use Template</span>
                  </a>
                </div>
                <div class="preview-scrollable-body">
                  <app-resume-preview
                    [contact]="sampleContact"
                    [professionalSummary]="sampleSummary"
                    [sections]="sampleSections"
                    [template]="selected()">
                  </app-resume-preview>
                </div>
              </div>
            } @else {
              <div class="rp-card preview-card empty-preview-box">
                <mat-icon style="font-size:48px;width:48px;height:48px;color:#94a3b8;">visibility</mat-icon>
                <p class="rp-muted">Select a template on the left to preview.</p>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .templates-split-container {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 16px;
      align-items: flex-start;
    }
    .templates-sidebar {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .sidebar-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 4px;
      h3 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
      }
    }
    .templates-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: calc(100vh - 160px);
      overflow-y: auto;
      padding-right: 4px;
    }
    .tpl-card {
      cursor: pointer;
      border: 2px solid #e2e8f0;
      transition: all 0.15s ease-in-out;
      padding: 12px 14px;
      &:hover {
        border-color: #93c5fd;
      }
      &.selected {
        border-color: #1e3a8a;
        background: #f0f7ff;
        box-shadow: 0 2px 8px rgba(30, 58, 138, 0.08);
      }
    }
    .tpl-card-desc {
      font-size: 0.82rem;
      margin: 6px 0 10px;
      line-height: 1.35;
    }
    .tpl-footer-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .tpl-badges {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .color-dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      display: inline-block;
      border: 1px solid rgba(0, 0, 0, 0.15);
    }
    .font-tag {
      font-size: 0.72rem;
      color: #64748b;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .templates-preview-area {
      position: sticky;
      top: 14px;
      max-height: calc(100vh - 140px);
      display: flex;
      flex-direction: column;
    }
    .preview-card {
      display: flex;
      flex-direction: column;
      max-height: calc(100vh - 140px);
      overflow: hidden;
      padding: 14px 18px;
    }
    .preview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid #e2e8f0;
      flex-shrink: 0;
    }
    .preview-scrollable-body {
      overflow-y: auto;
      flex: 1;
      padding-right: 4px;
    }
    .empty-preview-box {
      align-items: center;
      justify-content: center;
      min-height: 300px;
      text-align: center;
    }
    @media (max-width: 900px) {
      .templates-split-container {
        grid-template-columns: 1fr;
      }
      .templates-stack {
        max-height: 300px;
      }
      .templates-preview-area {
        position: static;
        max-height: none;
      }
    }
    .tpl-card {
      cursor: pointer;
      border: 2px solid #e2e8f0;
      transition: border-color 0.15s;
      &.selected {
        border-color: #1e3a8a;
        background: #f8fafc;
      }
      p {
        font-size: 0.88rem;
        margin: 8px 0 14px;
      }
    }
    .tpl-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      strong {
        font-size: 1.05rem;
      }
    }
    .creator-grid {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .full-width {
      width: 100%;
    }
    .color-field {
      border: 1px solid rgba(0, 0, 0, 0.23);
      border-radius: 4px;
      padding: 8px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: #fff;
      margin-bottom: 22px;
      label {
        font-size: 0.75rem;
        color: #64748b;
      }
    }
    .color-row {
      display: flex;
      align-items: center;
      gap: 10px;
      input[type='color'] {
        width: 36px;
        height: 28px;
        border: none;
        background: transparent;
        cursor: pointer;
        padding: 0;
      }
    }
  `],
})
export class TemplatesComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly showCreator = signal(false);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly selected = signal<ResumeTemplate | null>(null);

  getAccentColor(tpl?: ResumeTemplate | null): string {
    const color = tpl?.layoutConfig ? (tpl.layoutConfig as Record<string, string>)['accentColor'] : null;
    return color ? String(color) : '#1e3a8a';
  }

  getFontFamily(tpl?: ResumeTemplate | null): string {
    const font = tpl?.layoutConfig ? (tpl.layoutConfig as Record<string, string>)['fontFamily'] : null;
    return font ? String(font) : 'Helvetica';
  }

  getHeaderAlignment(tpl?: ResumeTemplate | null): string {
    const align = tpl?.layoutConfig ? (tpl.layoutConfig as Record<string, string>)['headerAlignment'] : null;
    return align ? String(align) : 'LEFT';
  }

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

  readonly sampleContact: PersonalDetails = {
    fullName: 'Priya Nair',
    email: 'priya.nair@example.com',
    phone: '+1-555-0199',
    location: 'Seattle, WA',
    linkedinUrl: 'https://linkedin.com/in/priyanair',
    githubUrl: 'https://github.com/priyanair',
  };

  readonly sampleSummary =
    'Senior Full-Stack Engineer specializing in Java 21, Spring Boot 3, Angular 20, and MySQL performance architecture.';

  readonly sampleSections: ResumeSection[] = [
    {
      sectionType: 'SKILLS',
      sectionTitle: 'Technical Skills',
      displayOrder: 0,
      visible: true,
      content: {
        groups: [
          { category: 'BACKEND', skills: ['Java 21', 'Spring Boot 3', 'Spring Security', 'MySQL', 'Liquibase'] },
          { category: 'FRONTEND', skills: ['Angular', 'TypeScript', 'RxJS', 'Angular Material'] },
        ],
      },
    },
    {
      sectionType: 'EXPERIENCE',
      sectionTitle: 'Professional Experience',
      displayOrder: 1,
      visible: true,
      content: {
        items: [
          {
            jobTitle: 'Senior Software Engineer',
            companyName: 'CloudScale Systems',
            location: 'Seattle, WA',
            startDate: 'Jan 2022',
            endDate: 'Present',
            current: true,
            bullets: [
              'Architected high-throughput Spring Boot REST services backed by indexed MySQL schemas.',
              'Built reactive Angular dashboard workflows with live split-pane previews and role isolation.',
            ],
            technologies: ['Java', 'Spring Boot', 'Angular', 'MySQL'],
          },
        ],
      },
    },
  ];

  ngOnInit(): void {
    this.templateService.list().subscribe({
      next: (list) => {
        this.templates.set(list);
        this.selected.set(list[0] || null);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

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
          this.templates.update((list) => [...list, created]);
          this.selected.set(created);
          this.showCreator.set(false);
          this.createForm.patchValue({ name: '' });
          this.toast.success(`Template "${created.name}" added`);
        },
        error: () => this.creating.set(false),
      });
  }

  openCreateTemplateDialog(): void {
    const ref = this.dialog.open(CreateTemplateDialogComponent, {
      width: '640px',
      maxWidth: '95vw',
    });
    ref.afterClosed().subscribe((newTpl: ResumeTemplate | null) => {
      if (newTpl) {
        this.templates.update((list) => [...list, newTpl]);
        this.selected.set(newTpl);
      }
    });
  }
}

