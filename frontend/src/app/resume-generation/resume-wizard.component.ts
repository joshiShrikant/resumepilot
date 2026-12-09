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
  buildDownloadFilename,
} from '../core/models/api.models';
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
  template: `
    <div class="rp-page wizard-page" [class.wizard-fullscreen]="isFullscreen()">
      <div class="rp-page-header" style="margin-bottom:12px;">
        <div>
          <h1>Tailored Resume Creation Wizard</h1>
          <p>Guided 7-step ATS workflow grounded strictly in your Master Resume.</p>
        </div>
        <div class="rp-actions-row">
          <button mat-stroked-button type="button" (click)="isFullscreen.set(!isFullscreen())">
            <mat-icon>{{ isFullscreen() ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon>
            <span>{{ isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen' }}</span>
          </button>
          @if (generatedResume()) {
            <a mat-stroked-button [routerLink]="['/editor', generatedResume()!.id]">
              <mat-icon>open_in_new</mat-icon> Open Fullscreen Editor
            </a>
          }
        </div>
      </div>

      @if (busy()) {
        <mat-progress-bar mode="indeterminate" style="margin-bottom:10px;flex-shrink:0;"></mat-progress-bar>
      }

      <div class="rp-card wizard-card">
        <mat-stepper #stepper [linear]="false" (selectionChange)="onStepChange($event.selectedIndex)">
          <!-- Job description -->
          <mat-step label="1. Job Details">
            <div class="step-shell">
              <div class="step-body">
                <div class="rp-grid-2" style="margin-bottom:14px;">
                  <mat-form-field appearance="outline">
                    <mat-label>Load Existing Job Application (Optional)</mat-label>
                    <mat-select [(ngModel)]="selectedJobId" [ngModelOptions]="{ standalone: true }" (selectionChange)="onSelectExistingJob($event.value)">
                      <mat-option [value]="null">-- Create New Job Application --</mat-option>
                      @for (j of savedJobs(); track j.id) {
                        <mat-option [value]="j.id">{{ j.companyName }} — {{ j.jobTitle }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>Master Resume Version</mat-label>
                    <mat-select [(ngModel)]="selectedMasterVersionId" [ngModelOptions]="{ standalone: true }">
                      @for (v of masterVersions(); track v.id) {
                        <mat-option [value]="v.id">
                          v{{ v.versionNumber }} — {{ v.versionLabel || 'Snapshot' }} @if (v.current) { (Active) }
                        </mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                </div>

                <form [formGroup]="jobForm" class="step-form">
                  <div class="rp-grid-2">
                    <mat-form-field appearance="outline">
                      <mat-label>Company Name</mat-label>
                      <input matInput formControlName="companyName">
                    </mat-form-field>
                    <mat-form-field appearance="outline">
                      <mat-label>Job Title</mat-label>
                      <input matInput formControlName="jobTitle">
                    </mat-form-field>
                    <mat-form-field appearance="outline">
                      <mat-label>Location (Optional)</mat-label>
                      <input matInput formControlName="jobLocation">
                    </mat-form-field>
                    <mat-form-field appearance="outline">
                      <mat-label>Employment Type (Optional)</mat-label>
                      <input matInput formControlName="employmentType" placeholder="Full-Time">
                    </mat-form-field>
                  </div>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Complete Job Description</mat-label>
                    <textarea matInput rows="7" formControlName="descriptionText"></textarea>
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Additional Tailoring Instructions (Optional)</mat-label>
                    <textarea matInput rows="2" formControlName="additionalInstructions"></textarea>
                  </mat-form-field>
                </form>
              </div>

              <div class="step-footer">
                <span></span>
                <div class="rp-actions-row">
                  <button mat-stroked-button (click)="saveJobAndAnalyze(stepper, false)" [disabled]="busy()">
                    Save &amp; Review Analysis <mat-icon>arrow_forward</mat-icon>
                  </button>
                  <button mat-flat-button color="primary" (click)="saveJobAndAnalyze(stepper, true)" [disabled]="busy()">
                    <mat-icon>fast_forward</mat-icon> Save &amp; Skip to Skill Match
                  </button>
                </div>
              </div>
            </div>
          </mat-step>

          <!-- Job analysis -->
          <mat-step label="2. Analyse JD" [optional]="true">
            <div class="step-shell">
              <div class="step-body">
                @if (analysis()) {
                  <div class="rp-grid-2">
                    <section class="rp-card">
                      <h3>Required Experience &amp; Education</h3>
                      <p>{{ analysis()!.requiredExperienceSummary || 'Not specified explicitly.' }}</p>
                      <p class="rp-muted">{{ analysis()!.preferredExperienceSummary }}</p>
                      <p><strong>Education:</strong> {{ analysis()!.educationRequirements || 'Not specified' }}</p>
                    </section>

                    <section class="rp-card">
                      <h3>Key Responsibilities &amp; Soft Skills</h3>
                      <ul>
                        @for (r of analysis()!.responsibilities; track r) { <li>{{ r }}</li> }
                      </ul>
                      <div class="chip-wrap">
                        @for (ss of analysis()!.softSkills; track ss) {
                          <span class="rp-chip">{{ ss }}</span>
                        }
                      </div>
                    </section>
                  </div>

                  <section class="rp-card" style="margin-top:16px;">
                    <h3>Extracted Important ATS Keywords</h3>
                    <div class="chip-wrap">
                      @for (kw of analysis()!.importantAtsKeywords; track kw) {
                        <span class="rp-chip chip-accent">{{ kw }}</span>
                      }
                    </div>
                  </section>
                } @else {
                  <div style="text-align:center;padding:30px;">
                    <p class="rp-muted">Run AI analysis on your selected job description first.</p>
                    <button mat-flat-button color="primary" (click)="runAnalysisOnly()" [disabled]="busy() || !selectedJobId">
                      Analyse Job Requirements
                    </button>
                  </div>
                }
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <div class="rp-actions-row">
                  <button mat-stroked-button (click)="runAnalysisOnly()" [disabled]="busy() || !selectedJobId">
                    Re-Analyse
                  </button>
                  <button mat-stroked-button (click)="stepper.selectedIndex = 2">
                    Skip Step <mat-icon>fast_forward</mat-icon>
                  </button>
                  <button mat-flat-button color="primary" matStepperNext [disabled]="!analysis()">
                    Review Skill Match <mat-icon>arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            </div>
          </mat-step>

          <!-- Matching and missing skills -->
          <mat-step label="3. Skill Match">
            <div class="step-shell">
              <div class="step-body">
                @if (analysis()) {
                  <app-ats-analysis-panel
                    [analysis]="analysis()!"
                    [showAddButtons]="true"
                    (addSkillsToMaster)="onAddSkillsToMaster($event)"
                    (addSuggestionToMaster)="onAddSuggestionToMaster($event)">
                  </app-ats-analysis-panel>
                } @else {
                  <p class="rp-muted">No analysis loaded yet. Complete Step 2 first.</p>
                }
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <div class="rp-actions-row">
                  <button mat-stroked-button matStepperNext [disabled]="!analysis()">
                    Next: Customize &amp; Generate <mat-icon>arrow_forward</mat-icon>
                  </button>
                  <button mat-flat-button color="primary" (click)="quickGenerateAndSkip(stepper)" [disabled]="busy() || !selectedJobId">
                    <mat-icon>auto_awesome</mat-icon> Generate &amp; Skip to Editor <mat-icon>fast_forward</mat-icon>
                  </button>
                </div>
              </div>
            </div>
          </mat-step>

          <!-- Generate tailored resume -->
          <mat-step label="4. Generate" [optional]="true">
            <div class="step-shell">
              <div class="step-body">
                <div class="rp-truth-banner" style="margin-bottom:16px;">
                  <mat-icon>shield</mat-icon>
                  <div>
                    ResumePilot AI will reorder roles, rewrite summary &amp; bullets for clarity, and weave verified keywords —
                    <strong>zero fabricated skills, dates, titles, or metrics</strong>.
                  </div>
                </div>

                <div class="rp-grid-3">
                  <div class="tpl-select-row-with-btn">
                    <mat-form-field appearance="outline" style="flex:1;">
                      <mat-label>Initial Template</mat-label>
                      <mat-select [(ngModel)]="selectedTemplateId" [ngModelOptions]="{ standalone: true }">
                        @for (tpl of templates(); track tpl.id) {
                          <mat-option [value]="tpl.id">{{ tpl.name }} ({{ tpl.category }})</mat-option>
                        }
                      </mat-select>
                    </mat-form-field>
                    <button
                      mat-icon-button
                      type="button"
                      (click)="openCreateTemplateDialog()"
                      matTooltip="Add a custom resume template"
                      style="margin-bottom:14px;color:#1e3a8a;">
                      <mat-icon>add_circle_outline</mat-icon>
                    </button>
                  </div>

                  <mat-form-field appearance="outline">
                    <mat-label>Target Language (English, German &amp; EU)</mat-label>
                    <mat-select [(ngModel)]="targetLanguage" [ngModelOptions]="{ standalone: true }">
                      @for (lang of languages(); track lang.code) {
                        <mat-option [value]="lang.code">
                          [{{ lang.code.toUpperCase() }}] {{ lang.englishName }} &mdash; {{ lang.nativeName }}
                        </mat-option>
                      }
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>Custom Resume Title (Optional)</mat-label>
                    <input matInput [(ngModel)]="customTitle" [ngModelOptions]="{ standalone: true }" placeholder="Leave blank for Company - Job Title">
                  </mat-form-field>
                </div>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Generation Prompt Overrides (Optional)</mat-label>
                  <textarea matInput rows="3" [(ngModel)]="generationInstructions" [ngModelOptions]="{ standalone: true }" placeholder="e.g. Highlight cloud scalability and keep to concise technical bullets."></textarea>
                </mat-form-field>

                <div style="display:flex;justify-content:center;padding:18px 0;">
                  <button mat-flat-button color="primary" (click)="generateResume(stepper)" [disabled]="busy() || !selectedJobId" style="height:46px;padding:0 24px;">
                    <mat-icon>auto_awesome</mat-icon>
                    <span>{{ generatedResume() ? 'Regenerate Tailored Resume' : 'Generate Tailored Resume Now' }}</span>
                  </button>
                </div>
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <div class="rp-actions-row">
                  <button mat-stroked-button (click)="skipToEditor(stepper)" [disabled]="busy() || !selectedJobId">
                    Skip Step <mat-icon>fast_forward</mat-icon>
                  </button>
                  <button mat-flat-button color="primary" matStepperNext [disabled]="!generatedResume()">
                    Continue to Editor <mat-icon>arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            </div>
          </mat-step>

          <!-- Manual editor -->
          <mat-step label="5. Edit Resume">
            <div class="step-shell">
              <div class="step-body">
                @if (generatedResume()) {
                  <app-resume-editor
                    [embedded]="true"
                    [resumeInput]="generatedResume()"
                    (resumeUpdated)="onResumeUpdated($event)">
                  </app-resume-editor>
                } @else {
                  <p class="rp-muted">Generate a resume in Step 4 to unlock the interactive editor.</p>
                }
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <button mat-flat-button color="primary" matStepperNext [disabled]="!generatedResume()">
                  Choose Template &amp; Preview <mat-icon>arrow_forward</mat-icon>
                </button>
              </div>
            </div>
          </mat-step>

          <!-- Template and live preview -->
          <mat-step label="6. Template Preview">
            <div class="step-shell">
              <div class="step-body">
                @if (generatedResume()) {
                  <div class="template-picker-row">
                    @for (tpl of templates(); track tpl.id) {
                      <button
                        type="button"
                        class="tpl-select-card"
                        [class.selected]="generatedResume()!.templateId === tpl.id"
                        (click)="switchTemplate(tpl.id)">
                        <div class="tpl-name">{{ tpl.name }}</div>
                        <div class="tpl-desc">{{ tpl.description }}</div>
                      </button>
                    }
                    <button
                      type="button"
                      class="tpl-select-card add-tpl-card"
                      (click)="openCreateTemplateDialog()"
                      matTooltip="Create a new custom template design">
                      <mat-icon style="font-size:26px;width:26px;height:26px;color:#1e3a8a;">add_circle</mat-icon>
                      <div class="tpl-name" style="margin-top:4px;">+ Add New Template</div>
                      <div class="tpl-desc">Custom colors, fonts &amp; layout</div>
                    </button>
                  </div>

                  <app-resume-preview
                    [contact]="generatedResume()!.contactInfo"
                    [fallbackTitle]="generatedResume()!.title"
                    [professionalSummary]="generatedResume()!.professionalSummary"
                    [sections]="generatedResume()!.sections"
                    [languageCode]="generatedResume()!.languageCode || 'en'"
                    [template]="generatedResume()!.template">
                  </app-resume-preview>
                } @else {
                  <p class="rp-muted">Generate a resume first to preview templates.</p>
                }
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <button mat-flat-button color="primary" matStepperNext [disabled]="!generatedResume()">
                  Proceed to Export <mat-icon>arrow_forward</mat-icon>
                </button>
              </div>
            </div>
          </mat-step>

          <!-- Export DOCX or PDF -->
          <mat-step label="7. Export">
            <div class="step-shell">
              <div class="step-body">
                @if (generatedResume()) {
                  <div class="export-hero">
                    <h2>Ready to Export: {{ generatedResume()!.title }}</h2>
                    <p class="rp-muted">
                      Downloads cleanly formatted Word DOCX and selectable PDF documents named
                      <code>{{ getResumeFileName('pdf') }}</code>.
                    </p>
                    <div class="rp-actions-row" style="justify-content:center;margin:20px 0;">
                      <button mat-stroked-button color="primary" (click)="exportDoc('docx')" [disabled]="busy()" style="height:46px;padding:0 22px;">
                        <mat-icon>description</mat-icon> Download Editable DOCX
                      </button>
                      <button mat-flat-button color="primary" (click)="exportDoc('pdf')" [disabled]="busy()" style="height:46px;padding:0 22px;">
                        <mat-icon>picture_as_pdf</mat-icon> Download Formatted PDF
                      </button>
                      <a
                        mat-stroked-button
                        [routerLink]="['/cover-letters']"
                        [queryParams]="{ jobId: generatedResume()!.jobDescriptionId, resumeId: generatedResume()!.id, lang: generatedResume()!.languageCode || 'en' }"
                        style="height:46px;padding:0 22px;display:inline-flex;align-items:center;">
                        <mat-icon>mail_outline</mat-icon> Generate Tailored Cover Letter
                      </a>
                    </div>
                  </div>

                  @if (exports().length > 0) {
                    <section class="rp-card" style="max-width:680px;margin:0 auto;">
                      <h3>Export Log for This Resume</h3>
                      @for (ex of exports(); track ex.id) {
                        <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9;">
                          <span>{{ ex.fileName }}</span>
                          <span class="rp-chip">{{ ex.exportFormat }}</span>
                        </div>
                      }
                    </section>
                  }
                }
              </div>

              <div class="step-footer">
                <button mat-stroked-button matStepperPrevious>Back</button>
                <a mat-flat-button color="primary" routerLink="/history">
                  View All Resumes in History <mat-icon>check</mat-icon>
                </a>
              </div>
            </div>
          </mat-step>
        </mat-stepper>
      </div>
    </div>
  `,
  styles: [`
    .wizard-page {
      display: flex;
      flex-direction: column;
      height: calc(100vh - 64px);
      overflow: hidden;
      padding: 18px 24px 16px !important;
      box-sizing: border-box;
    }
    .wizard-page.wizard-fullscreen {
      position: fixed;
      inset: 0;
      z-index: 1200;
      max-width: none !important;
      width: 100vw;
      height: 100vh;
      margin: 0;
      padding: 14px 20px !important;
      background: #f8fafc;
    }
    .wizard-card {
      padding: 0;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    mat-stepper {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }
    .step-shell {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }
    .step-body {
      flex: 1;
      overflow-y: auto;
      padding: 18px 20px;
      min-height: 0;
    }
    .step-footer {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #ffffff;
      z-index: 20;
      border-top: 1px solid #e2e8f0;
      padding: 12px 20px;
    }
    .chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .template-picker-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    @media (max-width: 780px) {
      .template-picker-row {
        grid-template-columns: 1fr;
      }
    }
    .tpl-select-row-with-btn {
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .tpl-select-card {
      text-align: left;
      padding: 14px;
      border-radius: 10px;
      border: 2px solid #e2e8f0;
      background: #ffffff;
      cursor: pointer;
      &.selected {
        border-color: #1e3a8a;
        background: #eff6ff;
      }
      &.add-tpl-card {
        border: 2px dashed #93c5fd;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        &:hover {
          background: #eff6ff;
          border-color: #1e3a8a;
        }
      }
      .tpl-name {
        font-weight: 700;
        font-size: 0.95rem;
        margin-bottom: 4px;
      }
      .tpl-desc {
        font-size: 0.8rem;
        color: #64748b;
      }
    }
    .export-hero {
      text-align: center;
      padding: 20px 12px;
      h2 { margin: 0 0 8px; }
    }
    :host ::ng-deep .mat-stepper-vertical,
    :host ::ng-deep .mat-horizontal-stepper-wrapper {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      overflow: hidden;
      min-height: 0;
    }
    :host ::ng-deep .mat-horizontal-stepper-header-container {
      flex-shrink: 0;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
    }
    :host ::ng-deep .mat-horizontal-content-container {
      flex: 1;
      overflow: hidden;
      min-height: 0;
      padding: 0 !important;
      display: flex;
      flex-direction: column;
    }
    :host ::ng-deep .mat-horizontal-stepper-content {
      min-height: 0;
      overflow: hidden;
    }
    :host ::ng-deep .mat-horizontal-stepper-content[aria-expanded="true"] {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      transform: none !important;
    }
    :host ::ng-deep .mat-horizontal-stepper-content[aria-expanded="false"] {
      height: 0 !important;
      overflow: hidden !important;
      visibility: hidden;
    }
    :host ::ng-deep .mat-step-content,
    :host ::ng-deep .mat-step-body {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-height: 0;
    }
  `],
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
    this.resumeService.exportFile(current.id, format, current.activeVersionId).subscribe({
      next: (res) => {
        this.busy.set(false);
        const fallback = this.getResumeFileName(format);
        const name = this.resumeService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${name}`);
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

