import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog } from '@angular/material/dialog';
import { JobService } from '../core/services/job.service';
import { AiService } from '../core/services/ai.service';
import { ResumeService } from '../core/services/resume.service';
import { TemplateService } from '../core/services/template.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { LanguageService } from '../core/services/language.service';
import { ToastService } from '../core/services/toast.service';
import {
  DocumentExportRecord,
  GeneratedResume,
  JobAnalysis,
  JobDescription,
  MasterResumeVersionSummary,
  ResumeTemplate,
  SupportedLanguage,
} from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { FileDownloadService } from '../core/services/file-download.service';
import { AtsAnalysisPanelComponent } from '../ats-analysis/ats-analysis-panel/ats-analysis-panel.component';
import { ResumeEditorComponent } from '../resume-editor/resume-editor.component';
import { ResumePreviewComponent } from '../shared/components/resume-preview/resume-preview.component';
import { CreateTemplateDialogComponent } from '../shared/components/create-template-dialog/create-template-dialog.component';

@Component({
  selector: 'app-resume-wizard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MatStepperModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    AtsAnalysisPanelComponent,
    ResumeEditorComponent,
    ResumePreviewComponent,
  ],
  templateUrl: './resume-wizard.component.html',
  styleUrl: './resume-wizard.component.scss',
})
export class ResumeWizardComponent implements OnInit {
  @ViewChild('stepper') stepper?: MatStepper;

  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly jobService = inject(JobService);
  private readonly aiService = inject(AiService);
  private readonly resumeService = inject(ResumeService);
  private readonly templateService = inject(TemplateService);
  private readonly masterService = inject(MasterResumeService);
  private readonly langService = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private readonly fileDownload = inject(FileDownloadService);
  private readonly dialog = inject(MatDialog);

  readonly busy = signal(false);
  readonly isFullscreen = signal(false);
  readonly savedJobs = signal<JobDescription[]>([]);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly languages = signal<SupportedLanguage[]>(this.langService.languages());
  readonly masterVersions = signal<MasterResumeVersionSummary[]>([]);
  readonly analysis = signal<JobAnalysis | null>(null);
  readonly generatedResume = signal<GeneratedResume | null>(null);
  readonly exports = signal<DocumentExportRecord[]>([]);

  selectedJobId: number | null = null;
  selectedMasterVersionId: number | null = null;
  selectedTemplateId: number | null = 1;
  targetLanguage = 'en';
  customTitle = '';
  generationInstructions = '';

  readonly jobForm = this.fb.nonNullable.group({
    companyName: ['', Validators.required],
    jobTitle: ['', Validators.required],
    jobLocation: [''],
    employmentType: [''],
    descriptionText: ['', [Validators.required, Validators.minLength(30)]],
    additionalInstructions: [''],
  });

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe((list) => this.languages.set(list));
    this.jobService.list('', '', 0, 50).subscribe({
      next: (page) => {
        this.savedJobs.set(page.items);
        const queryJobId = Number(this.route.snapshot.queryParamMap.get('jobId'));
        if (queryJobId) {
          this.selectedJobId = queryJobId;
          this.onSelectExistingJob(queryJobId);
        }
      },
    });

    this.templateService.list().subscribe({
      next: (list) => {
        this.templates.set(list);
        if (list.length > 0 && !this.selectedTemplateId) {
          this.selectedTemplateId = list[0].id;
        }
      },
    });

    this.masterService.listVersions().subscribe({
      next: (vers) => {
        this.masterVersions.set(vers);
        const active = vers.find((v) => v.current) || vers[0];
        if (active) this.selectedMasterVersionId = active.id;
      },
    });
  }

  onSelectExistingJob(jobId: number | null): void {
    if (!jobId) {
      this.selectedJobId = null;
      this.analysis.set(null);
      return;
    }
    const found = this.savedJobs().find((j) => j.id === jobId);
    if (found) {
      this.applyJobToForm(found);
    } else {
      this.jobService.getById(jobId).subscribe({ next: (j) => this.applyJobToForm(j) });
    }
  }

  saveJobAndAnalyze(stepper: MatStepper, skipToSkillMatch = false): void {
    if (this.jobForm.invalid) {
      this.jobForm.markAllAsTouched();
      this.toast.error('Enter Company, Job Title, and a complete Job Description (min 30 chars).');
      return;
    }

    const val = this.jobForm.getRawValue();
    this.busy.set(true);

    const save$ = this.selectedJobId
      ? this.jobService.update(this.selectedJobId, val)
      : this.jobService.create(val);

    save$.subscribe({
      next: (saved) => {
        this.selectedJobId = saved.id;
        this.generationInstructions = saved.additionalInstructions || '';
        this.aiService.matchResume(saved.id, this.selectedMasterVersionId ?? undefined).subscribe({
          next: (res) => {
            this.analysis.set(res);
            this.busy.set(false);
            this.toast.success('JD analyzed against Master Resume!');
            if (skipToSkillMatch) {
              stepper.selectedIndex = 2;
            } else {
              stepper.next();
            }
          },
          error: () => this.busy.set(false),
        });
      },
      error: () => this.busy.set(false),
    });
  }

  runAnalysisOnly(): void {
    if (!this.selectedJobId) return;
    this.busy.set(true);
    this.aiService.matchResume(this.selectedJobId, this.selectedMasterVersionId ?? undefined).subscribe({
      next: (res) => {
        this.analysis.set(res);
        this.busy.set(false);
        this.toast.success('ATS compatibility analysis complete');
      },
      error: () => this.busy.set(false),
    });
  }

  quickGenerateAndSkip(stepper: MatStepper): void {
    this.generateResume(stepper, 4);
  }

  skipToEditor(stepper: MatStepper): void {
    if (this.generatedResume()) {
      stepper.selectedIndex = 4;
    } else if (this.selectedJobId) {
      this.generateResume(stepper, 4);
    } else {
      stepper.selectedIndex = 4;
    }
  }

  generateResume(stepper: MatStepper, targetStepIndex?: number): void {
    if (!this.selectedJobId) return;
    this.busy.set(true);
    this.resumeService
      .generate({
        jobDescriptionId: this.selectedJobId,
        templateId: this.selectedTemplateId,
        masterResumeVersionId: this.selectedMasterVersionId,
        additionalInstructions: this.generationInstructions || undefined,
        title: this.customTitle || undefined,
        targetLanguage: this.targetLanguage,
      })
      .subscribe({
        next: (gen) => {
          this.generatedResume.set(gen);
          this.busy.set(false);
          this.toast.success('Tailored resume generated! Review & edit in Step 5.');
          if (typeof targetStepIndex === 'number') {
            stepper.selectedIndex = targetStepIndex;
          } else {
            stepper.next();
          }
        },
        error: () => this.busy.set(false),
      });
  }

  onAddSuggestionToMaster(text: string): void {
    if (!text || !text.trim()) return;
    const clean = text.trim();
    this.masterService.addNotes([clean]).subscribe({
      next: () => {
        this.toast.success('Note added directly to Master Resume!');
      },
      error: (err) => {
        this.toast.error('Failed to add note: ' + (err.error?.message || err.message || 'Error'));
      },
    });
  }

  onResumeUpdated(updated: GeneratedResume): void {
    this.generatedResume.set(updated);
  }

  switchTemplate(templateId: number): void {
    const current = this.generatedResume();
    if (!current || current.templateId === templateId) return;
    this.busy.set(true);
    this.resumeService
      .update(current.id, { templateId, createNewVersion: false })
      .subscribe({
        next: (saved) => {
          this.generatedResume.set(saved);
          this.busy.set(false);
          this.toast.success(`Switched template to ${saved.template.name}`);
        },
        error: () => this.busy.set(false),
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
        this.selectedTemplateId = newTpl.id;
        if (this.generatedResume()) {
          this.switchTemplate(newTpl.id);
        }
      }
    });
  }

  onAddSkillsToMaster(skills: string[]): void {
    if (!skills || skills.length === 0) return;
    this.masterService.addSkills(skills).subscribe({
      next: () => {
        this.toast.success(`${skills.length} skill(s) added directly to Master Resume!`);
        const curr = this.analysis();
        if (curr) {
          const addedSet = new Set(skills.map((s) => s.toLowerCase().trim()));
          const newMissing = curr.missingSkills.filter((s) => !addedSet.has(s.toLowerCase().trim()));
          const newlyMatched = skills.filter(
            (s) => !curr.matchingSkills.some((m) => m.toLowerCase().trim() === s.toLowerCase().trim())
          );
          const newMatching = [...curr.matchingSkills, ...newlyMatched];
          const totalKeywords =
            curr.importantAtsKeywords && curr.importantAtsKeywords.length > 0
              ? curr.importantAtsKeywords.length
              : newMatching.length + newMissing.length;
          const newCoverage =
            totalKeywords > 0
              ? Math.min(100, Math.round((newMatching.length / totalKeywords) * 100))
              : curr.keywordCoveragePct;

          this.analysis.set({
            ...curr,
            missingSkills: newMissing,
            matchingSkills: newMatching,
            keywordCoveragePct: newCoverage,
          });
        }
      },
      error: (err) => {
        this.toast.error('Failed to add skills to Master Resume: ' + (err.error?.message || err.message || 'Error'));
      },
    });
  }

  exportDoc(format: 'docx' | 'pdf'): void {
    const current = this.generatedResume();
    if (!current) return;
    this.busy.set(true);
    this.fileDownload
      .download(
        this.resumeService.exportFile(current.id, format, current.activeVersionId),
        this.getResumeFileName(format)
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.loadExports(current.id);
        },
        error: () => this.busy.set(false),
      });
  }

  getResumeFileName(format: 'docx' | 'pdf'): string {
    const current = this.generatedResume();
    const rawName = current?.contactInfo?.fullName;
    const target = current?.companyName || current?.jobTitle || current?.title;
    return buildDownloadFilename(rawName, target, format);
  }

  onStepChange(idx: number): void {
    if (idx === 6 && this.generatedResume()) {
      this.loadExports(this.generatedResume()!.id);
    }
  }

  private loadExports(resumeId: number): void {
    this.resumeService.listExports(resumeId).subscribe({
      next: (list) => this.exports.set(list),
    });
  }

  private applyJobToForm(job: JobDescription): void {
    this.jobForm.patchValue({
      companyName: job.companyName,
      jobTitle: job.jobTitle,
      jobLocation: job.jobLocation || '',
      employmentType: job.employmentType || '',
      descriptionText: job.descriptionText,
      additionalInstructions: job.additionalInstructions || '',
    });
    this.generationInstructions = job.additionalInstructions || '';
    this.aiService.getLatestAnalysis(job.id).subscribe({
      next: (res) => this.analysis.set(res),
      error: () => this.analysis.set(null),
    });
  }
}

