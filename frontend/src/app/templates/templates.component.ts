import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { TemplateService } from '../core/services/template.service';
import { ResumeTemplate } from '../core/models/api.models';
import { ResumePreviewComponent } from '../shared/components/resume-preview/resume-preview.component';
import { CreateTemplateDialogComponent } from '../shared/components/create-template-dialog/create-template-dialog.component';
import { TemplateCreatorComponent } from './creator/template-creator.component';
import { SAMPLE_RESUME, accentColorOf, fontFamilyOf, headerAlignmentOf } from './template-layout';

@Component({
  selector: 'app-templates',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    ResumePreviewComponent,
    TemplateCreatorComponent,
  ],
  templateUrl: './templates.component.html',
  styleUrl: './templates.component.scss',
})
export class TemplatesComponent implements OnInit {
  private readonly templateService = inject(TemplateService);
  private readonly dialog = inject(MatDialog);

  readonly loading = signal(true);
  readonly showCreator = signal(false);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly selected = signal<ResumeTemplate | null>(null);

  readonly sample = SAMPLE_RESUME;
  readonly accentColorOf = accentColorOf;
  readonly fontFamilyOf = fontFamilyOf;
  readonly headerAlignmentOf = headerAlignmentOf;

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

  onCreated(created: ResumeTemplate): void {
    this.templates.update((list) => [...list, created]);
    this.selected.set(created);
    this.showCreator.set(false);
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

