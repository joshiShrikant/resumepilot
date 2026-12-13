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
  templateUrl: './templates.component.html',
  styleUrl: './templates.component.scss',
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

