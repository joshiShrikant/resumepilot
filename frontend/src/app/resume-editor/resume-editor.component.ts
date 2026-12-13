import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { ResumeService } from '../core/services/resume.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { AiService } from '../core/services/ai.service';
import { TemplateService } from '../core/services/template.service';
import { createEditorSession } from '../core/editor/editor-session';
import { LanguageService } from '../core/services/language.service';
import { ToastService } from '../core/services/toast.service';
import {
  GeneratedResume,
  PersonalDetails,
  RegenerateSectionResponse,
  ResumeEvaluationResult,
  ResumeSection,
  ResumeTemplate,
} from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { AiAction, PendingAiReview, SectionItemAiAction } from './resume-editor.models';
import { ResumeEvaluationPanelComponent } from './parts/evaluation-panel.component';
import { AiSuggestionReviewComponent } from './parts/ai-suggestion-review.component';
import { ResumeContactEditorComponent } from './parts/contact-editor.component';
import { ResumeSectionEditorComponent } from './parts/section-editor.component';
import { asItems, asStrings, mergeMasterExperiences, moveInArray, newCustomSection, skillAdder } from './parts/section-content';
import { FileDownloadService } from '../core/services/file-download.service';
import { ResumePreviewComponent } from '../shared/components/resume-preview/resume-preview.component';
import { AtsScoreBadgeComponent } from '../shared/components/ats-score-badge/ats-score-badge.component';
import { TranslateDialogComponent } from '../shared/components/translate-dialog/translate-dialog.component';
import { CreateTemplateDialogComponent } from '../shared/components/create-template-dialog/create-template-dialog.component';

interface EditorSnapshot {
  title: string;
  status: string;
  templateId: number;
  languageCode: string;
  contactInfo: PersonalDetails;
  professionalSummary: string;
  sections: ResumeSection[];
}


@Component({
  selector: 'app-resume-editor',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTooltipModule,
    ResumePreviewComponent,
    AtsScoreBadgeComponent,
    ResumeEvaluationPanelComponent,
    AiSuggestionReviewComponent,
    ResumeContactEditorComponent,
    ResumeSectionEditorComponent,
  ],
  templateUrl: './resume-editor.component.html',
  styleUrl: './resume-editor.component.scss',
})
export class ResumeEditorComponent implements OnInit, OnChanges {
  @Input() resumeInput: GeneratedResume | null = null;
  @Input() embedded = false;
  @Output() resumeUpdated = new EventEmitter<GeneratedResume>();

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly resumeService = inject(ResumeService);
  private readonly masterService = inject(MasterResumeService);
  private readonly aiService = inject(AiService);
  private readonly templateService = inject(TemplateService);
  readonly langService = inject(LanguageService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly fileDownload = inject(FileDownloadService);
  private readonly destroyRef = inject(DestroyRef);

  readonly session = createEditorSession<EditorSnapshot>({
    capture: () => this.captureSnapshot(),
    restore: (snapshot) => this.restoreSnapshot(snapshot),
    autosave: () => this.save(false, true),
  });
  readonly saving = this.session.saving;
  readonly dirty = this.session.dirty;
  readonly lastSavedAt = this.session.lastSavedAt;

  readonly loading = signal(true);
  readonly aiBusy = signal(false);
  readonly translating = signal(false);
  readonly evaluating = signal(false);
  readonly resume = signal<GeneratedResume | null>(null);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly evaluation = signal<ResumeEvaluationResult | null>(null);
  readonly pendingAiReview = signal<PendingAiReview | null>(null);

  draftTitle = '';
  draftStatus = 'DRAFT';
  draftTemplateId = 1;
  draftLanguageCode = 'en';
  draftSummary = '';
  draftContact: PersonalDetails = { fullName: '', email: '' };
  draftSections: ResumeSection[] = [];

  readonly summaryActions: AiAction[] = [
    { code: 'IMPROVE_WRITING', label: 'Improve writing' },
    { code: 'MAKE_CONCISE', label: 'Make more concise' },
    { code: 'MAKE_PROFESSIONAL', label: 'Make more professional' },
    { code: 'ALIGN_JD', label: 'Align better with JD' },
    { code: 'ADD_VERIFIED_KEYWORDS', label: 'Add relevant verified keywords' },
    { code: 'GENERATE_SUMMARY', label: 'Generate fresh professional summary' },
  ];

  readonly itemActions: AiAction[] = [
    { code: 'IMPROVE_WRITING', label: 'Improve writing' },
    { code: 'MAKE_CONCISE', label: 'Make more concise' },
    { code: 'MAKE_PROFESSIONAL', label: 'Make more professional' },
    { code: 'ALIGN_JD', label: 'Align better with JD' },
    { code: 'ADD_VERIFIED_KEYWORDS', label: 'Add relevant verified keywords' },
    { code: 'REWRITE_BULLETS', label: 'Rewrite bullet points' },
  ];

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe();
    this.templateService.list().subscribe({
      next: (list) => this.templates.set(list),
    });

    this.session.startAutosave();

    if (this.resumeInput) {
      this.hydrate(this.resumeInput);
      this.loading.set(false);
    } else if (!this.embedded) {
      this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
        const id = Number(params.get('id'));
        const versionId = this.route.snapshot.queryParamMap.get('versionId');
        if (id) {
          this.loadResume(id, versionId ? Number(versionId) : undefined);
        }
      });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['resumeInput'] && this.resumeInput) {
      this.hydrate(this.resumeInput);
      this.loading.set(false);
    }
  }

  loadResume(id: number, versionId?: number): void {
    this.loading.set(true);
    this.resumeService.getById(id, versionId).subscribe({
      next: (res) => {
        this.hydrate(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  switchVersion(versionId: number): void {
    const current = this.resume();
    if (!current) return;
    this.loadResume(current.id, versionId);
  }

  openTranslateDialog(): void {
    const current = this.resume();
    if (!current) return;
    const ref = this.dialog.open(TranslateDialogComponent, {
      data: {
        documentType: 'resume',
        title: current.title,
        currentLanguage: this.draftLanguageCode,
      },
    });
    ref.afterClosed().subscribe((req) => {
      if (!req) return;
      this.translating.set(true);
      this.resumeService.translate(current.id, req).subscribe({
        next: (translated) => {
          this.translating.set(false);
          this.toast.success(
            `Converted to ${this.langService.labelFor(translated.languageCode)}`
          );
          if (translated.id !== current.id && !this.embedded) {
            this.router.navigate(['/editor', translated.id]);
          } else {
            this.hydrate(translated);
            this.resumeUpdated.emit(translated);
          }
        },
        error: () => this.translating.set(false),
      });
    });
  }

  selectedTemplate(): ResumeTemplate | null {
    return (
      this.templates().find((t) => t.id === this.draftTemplateId) ||
      this.resume()?.template ||
      null
    );
  }

  onTemplateChange(_id: number): void {
    this.recordMutation();
  }

  onDraftMutated(): void {
    this.recordMutation();
  }

  recordMutation(): void {
    this.session.record();
  }

  undo(): void {
    this.session.undo();
  }

  redo(): void {
    this.session.redo();
  }

  save(createNewVersion = false, silent = false): void {
    const current = this.resume();
    if (!current) return;
    this.saving.set(true);
    const orderedSections = this.draftSections.map((sec, idx) => ({
      ...sec,
      displayOrder: idx,
    }));

    this.resumeService
      .update(current.id, {
        title: this.draftTitle,
        templateId: this.draftTemplateId,
        status: this.draftStatus,
        languageCode: this.draftLanguageCode,
        contactInfo: this.draftContact,
        professionalSummary: this.draftSummary,
        sections: orderedSections,
        createNewVersion,
        versionNote: createNewVersion ? `Saved snapshot v${current.currentVersionNumber + 1}` : 'Editor save',
      })
      .subscribe({
        next: (saved) => {
          this.session.markSaved();
          this.resume.set(saved);
          this.resumeUpdated.emit(saved);
          if (!silent) {
            this.toast.success(
              createNewVersion
                ? `Saved as v${saved.currentVersionNumber}`
                : 'Resume changes saved!'
            );
          }
        },
        error: () => this.saving.set(false),
      });
  }

  regenerateSummary(actionType: string): void {
    const current = this.resume();
    if (!current) return;
    this.aiBusy.set(true);
    this.resumeService
      .regenerateSection(current.id, {
        sectionType: 'SUMMARY',
        actionType,
        currentText: this.draftSummary,
      })
      .subscribe({
        next: (res) => {
          this.aiBusy.set(false);
          this.pendingAiReview.set({
            targetType: 'SUMMARY',
            sectionIndex: -1,
            itemIndex: null,
            response: res,
            originalText: this.draftSummary,
            originalBullets: [],
          });
        },
        error: () => this.aiBusy.set(false),
      });
  }

  regenerateExperience(sIdx: number, eIdx: number, actionType: string): void {
    const current = this.resume();
    if (!current) return;
    const item = asItems(this.draftSections[sIdx].content)[eIdx];
    this.aiBusy.set(true);
    this.resumeService
      .regenerateSection(current.id, {
        sectionType: 'EXPERIENCE',
        itemIndex: eIdx,
        actionType,
        currentItem: item,
      })
      .subscribe({
        next: (res) => {
          this.aiBusy.set(false);
          this.pendingAiReview.set({
            targetType: 'EXPERIENCE',
            sectionIndex: sIdx,
            itemIndex: eIdx,
            response: res,
            originalText: '',
            originalBullets: asStrings(item['bullets']),
          });
        },
        error: () => this.aiBusy.set(false),
      });
  }

  regenerateProject(sIdx: number, pIdx: number, actionType: string): void {
    const current = this.resume();
    if (!current) return;
    const item = asItems(this.draftSections[sIdx].content)[pIdx];
    this.aiBusy.set(true);
    this.resumeService
      .regenerateSection(current.id, {
        sectionType: 'PROJECTS',
        itemIndex: pIdx,
        actionType,
        currentItem: item,
      })
      .subscribe({
        next: (res) => {
          this.aiBusy.set(false);
          this.pendingAiReview.set({
            targetType: 'PROJECTS',
            sectionIndex: sIdx,
            itemIndex: pIdx,
            response: res,
            originalText: String(item['description'] || ''),
            originalBullets: asStrings(item['bullets']),
          });
        },
        error: () => this.aiBusy.set(false),
      });
  }

  acceptAiSuggestion(): void {
    const rev = this.pendingAiReview();
    if (!rev) return;
    if (rev.targetType === 'SUMMARY') {
      this.draftSummary = rev.response.suggestedText;
    } else if (rev.targetType === 'EXPERIENCE' && rev.itemIndex != null) {
      const items = asItems(this.draftSections[rev.sectionIndex].content);
      items[rev.itemIndex]['bullets'] = [...rev.response.suggestedBullets];
    } else if (rev.targetType === 'PROJECTS' && rev.itemIndex != null) {
      const items = asItems(this.draftSections[rev.sectionIndex].content);
      if (rev.response.suggestedText) items[rev.itemIndex]['description'] = rev.response.suggestedText;
      if (rev.response.suggestedBullets.length > 0) items[rev.itemIndex]['bullets'] = [...rev.response.suggestedBullets];
    }
    this.pendingAiReview.set(null);
    this.recordMutation();
    this.toast.success('AI suggestion applied — remember to save or autosave.');
  }

  rejectAiSuggestion(): void {
    this.pendingAiReview.set(null);
    this.toast.info('AI suggestion discarded; original text kept.');
  }

  evaluate(): void {
    const current = this.resume();
    if (!current) return;
    this.evaluating.set(true);
    this.resumeService.evaluate(current.id).subscribe({
      next: (res) => {
        this.evaluating.set(false);
        this.evaluation.set(res);
      },
      error: () => this.evaluating.set(false),
    });
  }

  exportDoc(format: 'docx' | 'pdf'): void {
    const current = this.resume();
    if (!current) return;
    this.fileDownload
      .download(
        this.resumeService.exportFile(current.id, format, current.activeVersionId),
        this.getResumeFileName(format),
        'Exported'
      )
      .subscribe();
  }

  openCreateTemplateDialog(): void {
    const ref = this.dialog.open(CreateTemplateDialogComponent, {
      width: '640px',
      maxWidth: '95vw',
    });
    ref.afterClosed().subscribe((newTpl: ResumeTemplate | null) => {
      if (newTpl) {
        this.templates.update((list) => [...list, newTpl]);
        this.draftTemplateId = newTpl.id;
        this.onTemplateChange(newTpl.id);
      }
    });
  }

  getResumeFileName(format: 'docx' | 'pdf'): string {
    const rawName = this.draftContact?.fullName || this.resume()?.contactInfo?.fullName;
    const target = this.resume()?.companyName || this.resume()?.jobTitle || this.resume()?.title;
    return buildDownloadFilename(rawName, target, format);
  }

importAllExperiencesFromMaster(sec: ResumeSection): void {
    this.masterService.getCurrent().subscribe({
      next: (master) => {
        if (!master?.experiences?.length) {
          this.toast.error('No experiences found in Master Resume');
          return;
        }
        const added = mergeMasterExperiences(sec, master.experiences);
        this.recordMutation();
        if (added > 0) {
          this.toast.success(`Imported ${added} experience(s) from Master Resume`);
        } else {
          this.toast.info('All Master Resume experiences are already present in this section');
        }
      },
      error: () => this.toast.error('Failed to load Master Resume experiences'),
    });
  }

  /** Adds missing Master Resume skills, then (if linked to a job) the JD's matching skills. */
  pullAllSkillsFromMasterAndJd(sec: ResumeSection): void {
    this.masterService.getCurrent().subscribe({
      next: (master) => {
        const add = skillAdder(sec);
        let addedCount = 0;
        for (const s of master?.skills || []) {
          if (add(s.skillName, s.category)) addedCount++;
        }

        const finish = (source: string) => {
          this.recordMutation();
          if (addedCount > 0) {
            this.toast.success(`Pulled ${addedCount} skill(s) from ${source}`);
          } else {
            this.toast.info(`All ${source} skills are already present`);
          }
        };

        const jobId = this.resume()?.jobDescriptionId;
        if (!jobId) {
          finish('Master Resume');
          return;
        }
        this.aiService.getLatestAnalysis(jobId).subscribe({
          next: (analysis) => {
            for (const ms of analysis?.matchingSkills || []) {
              if (add(ms, 'BACKEND')) addedCount++;
            }
            finish('Master Resume & JD');
          },
          error: () => finish('Master Resume'),
        });
      },
      error: () => this.toast.error('Failed to load Master Resume skills'),
    });
  }

  moveSection(index: number, delta: number): void {
    if (moveInArray(this.draftSections, index, delta)) this.recordMutation();
  }

    removeSection(index: number): void {
    this.draftSections.splice(index, 1);
    this.recordMutation();
  }

addCustomSection(): void {
    this.draftSections.push(newCustomSection(this.draftSections.length));
    this.recordMutation();
  }

  onSectionAiAction(sectionIndex: number, action: SectionItemAiAction): void {
    if (action.itemType === 'EXPERIENCE') {
      this.regenerateExperience(sectionIndex, action.itemIndex, action.actionType);
    } else {
      this.regenerateProject(sectionIndex, action.itemIndex, action.actionType);
    }
  }

    private hydrate(data: GeneratedResume): void {
    this.resume.set(data);
    const clone = JSON.parse(
      JSON.stringify({
        title: data.title,
        status: data.status,
        templateId: data.templateId,
        languageCode: data.languageCode || 'en',
        contactInfo: data.contactInfo || { fullName: '', email: '' },
        professionalSummary: data.professionalSummary || '',
        sections: data.sections || [],
      })
    ) as EditorSnapshot;
    this.restoreSnapshot(clone);
    this.session.reset(clone);
  }

  private captureSnapshot(): EditorSnapshot {
    return {
      title: this.draftTitle,
      status: this.draftStatus,
      templateId: this.draftTemplateId,
      languageCode: this.draftLanguageCode,
      contactInfo: { ...this.draftContact },
      professionalSummary: this.draftSummary,
      sections: JSON.parse(JSON.stringify(this.draftSections)) as ResumeSection[],
    };
  }

  private restoreSnapshot(snap: EditorSnapshot): void {
    this.draftTitle = snap.title;
    this.draftStatus = snap.status;
    this.draftTemplateId = snap.templateId;
    this.draftLanguageCode = snap.languageCode || 'en';
    this.draftContact = { ...snap.contactInfo };
    this.draftSummary = snap.professionalSummary;
    this.draftSections = JSON.parse(JSON.stringify(snap.sections)) as ResumeSection[];
  }
}

