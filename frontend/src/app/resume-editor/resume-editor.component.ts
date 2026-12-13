import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, Subscription, debounceTime } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { ResumeService } from '../core/services/resume.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { AiService } from '../core/services/ai.service';
import { TemplateService } from '../core/services/template.service';
import { UserService } from '../core/services/user.service';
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

interface PendingAiReview {
  targetType: 'SUMMARY' | 'EXPERIENCE' | 'PROJECTS';
  sectionIndex: number;
  itemIndex: number | null;
  response: RegenerateSectionResponse;
  originalText: string;
  originalBullets: string[];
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
    MatCheckboxModule,
    MatMenuModule,
    MatProgressBarModule,
    MatTooltipModule,
    ResumePreviewComponent,
    AtsScoreBadgeComponent,
  ],
  templateUrl: './resume-editor.component.html',
  styleUrl: './resume-editor.component.scss',
})
export class ResumeEditorComponent implements OnInit, OnChanges, OnDestroy {
  @Input() resumeInput: GeneratedResume | null = null;
  @Input() embedded = false;
  @Output() resumeUpdated = new EventEmitter<GeneratedResume>();

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly resumeService = inject(ResumeService);
  private readonly masterService = inject(MasterResumeService);
  private readonly aiService = inject(AiService);
  private readonly templateService = inject(TemplateService);
  private readonly userService = inject(UserService);
  readonly langService = inject(LanguageService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly fileDownload = inject(FileDownloadService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly aiBusy = signal(false);
  readonly translating = signal(false);
  readonly evaluating = signal(false);
  readonly dirty = signal(false);
  readonly lastSavedAt = signal<Date | null>(null);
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

  undoStack: string[] = [];
  redoStack: string[] = [];
  private currentBaselineJson = '';
  private autosaveEnabled = true;
  private autosaveSec = 15;

  private readonly mutationSubject = new Subject<void>();
  private autosaveSub?: Subscription;
  private routeSub?: Subscription;

  readonly summaryActions = [
    { code: 'IMPROVE_WRITING', label: 'Improve writing' },
    { code: 'MAKE_CONCISE', label: 'Make more concise' },
    { code: 'MAKE_PROFESSIONAL', label: 'Make more professional' },
    { code: 'ALIGN_JD', label: 'Align better with JD' },
    { code: 'ADD_VERIFIED_KEYWORDS', label: 'Add relevant verified keywords' },
    { code: 'GENERATE_SUMMARY', label: 'Generate fresh professional summary' },
  ];

  readonly itemActions = [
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

    this.userService.getAccount().subscribe({
      next: (acc) => {
        this.autosaveEnabled = acc.settings?.autosaveEnabled ?? true;
        this.autosaveSec = Math.max(5, acc.settings?.autosaveIntervalSec ?? 15);
        this.configureAutosave();
      },
      error: () => this.configureAutosave(),
    });

    if (this.resumeInput) {
      this.hydrate(this.resumeInput);
      this.loading.set(false);
    } else if (!this.embedded) {
      this.routeSub = this.route.paramMap.subscribe((params) => {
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

  ngOnDestroy(): void {
    this.autosaveSub?.unsubscribe();
    this.routeSub?.unsubscribe();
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
    if (this.currentBaselineJson) {
      this.undoStack.push(this.currentBaselineJson);
      if (this.undoStack.length > 35) this.undoStack.shift();
      this.redoStack = [];
    }
    this.currentBaselineJson = JSON.stringify(this.captureSnapshot());
    this.dirty.set(true);
    this.mutationSubject.next();
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.stringify(this.captureSnapshot()));
    this.restoreSnapshot(JSON.parse(prev) as EditorSnapshot);
    this.currentBaselineJson = prev;
    this.dirty.set(true);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.stringify(this.captureSnapshot()));
    this.restoreSnapshot(JSON.parse(next) as EditorSnapshot);
    this.currentBaselineJson = next;
    this.dirty.set(true);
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
          this.saving.set(false);
          this.dirty.set(false);
          this.lastSavedAt.set(new Date());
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
    const item = this.asItems(this.draftSections[sIdx].content)[eIdx];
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
            originalBullets: this.asStrings(item['bullets']),
          });
        },
        error: () => this.aiBusy.set(false),
      });
  }

  regenerateProject(sIdx: number, pIdx: number, actionType: string): void {
    const current = this.resume();
    if (!current) return;
    const item = this.asItems(this.draftSections[sIdx].content)[pIdx];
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
            originalBullets: this.asStrings(item['bullets']),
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
      const items = this.asItems(this.draftSections[rev.sectionIndex].content);
      items[rev.itemIndex]['bullets'] = [...rev.response.suggestedBullets];
    } else if (rev.targetType === 'PROJECTS' && rev.itemIndex != null) {
      const items = this.asItems(this.draftSections[rev.sectionIndex].content);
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

  onEditorPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 2 * 1024 * 1024) {
        this.toast.error('Image must be under 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.draftContact.photoUrl = reader.result as string;
        this.draftContact.includePhoto = true;
        this.recordMutation();
        this.toast.success('Resume photo updated');
      };
      reader.readAsDataURL(file);
    }
  }

  removeEditorPhoto(): void {
    this.draftContact.photoUrl = undefined;
    this.draftContact.includePhoto = false;
    this.recordMutation();
    this.toast.info('Photo removed from this resume');
  }

  getResumeFileName(format: 'docx' | 'pdf'): string {
    const rawName = this.draftContact?.fullName || this.resume()?.contactInfo?.fullName;
    const target = this.resume()?.companyName || this.resume()?.jobTitle || this.resume()?.title;
    return buildDownloadFilename(rawName, target, format);
  }

  importAllExperiencesFromMaster(sec: ResumeSection): void {
    this.masterService.getCurrent().subscribe({
      next: (master) => {
        if (!master || !master.experiences || master.experiences.length === 0) {
          this.toast.error('No experiences found in Master Resume');
          return;
        }
        const existingItems = this.asItems(sec.content);
        const norm = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        let addedCount = 0;
        for (const exp of master.experiences) {
          const match = existingItems.some(
            (e) => norm(e['companyName'] as string) === norm(exp.companyName) && norm(e['jobTitle'] as string) === norm(exp.jobTitle)
          );
          if (!match) {
            const bullets = [
              ...(exp.achievements || []),
              ...(exp.responsibilities || []),
            ].filter((b) => !!b && b.trim().length > 0);
            existingItems.push({
              companyName: exp.companyName,
              jobTitle: exp.jobTitle,
              location: exp.location || '',
              startDate: exp.startDate || '',
              endDate: exp.endDate || '',
              current: !!exp.current,
              bullets: bullets.length > 0 ? bullets : ['Key responsibility and achievements.'],
              technologies: [...(exp.technologies || [])],
            });
            addedCount++;
          }
        }
        this.recordMutation();
        if (addedCount > 0) {
          this.toast.success(`Imported ${addedCount} experience(s) from Master Resume`);
        } else {
          this.toast.info('All Master Resume experiences are already present in this section');
        }
      },
      error: () => this.toast.error('Failed to load Master Resume experiences'),
    });
  }

  pullAllSkillsFromMasterAndJd(sec: ResumeSection): void {
    this.masterService.getCurrent().subscribe({
      next: (master) => {
        const groups = this.asGroups(sec.content);
        let addedCount = 0;
        const norm = (s: string) => (s || '').toLowerCase().trim();

        const existingSkills = new Set<string>();
        for (const grp of groups) {
          for (const sk of ((grp['skills'] as string[]) || [])) {
            existingSkills.add(norm(sk));
          }
        }

        const addSkillToGroup = (skillName: string, category?: string) => {
          if (!skillName || existingSkills.has(norm(skillName))) return;
          const cat = (category || 'OTHER').toUpperCase();
          let targetGroup = groups.find((g) => (g['category'] as string || '').toUpperCase() === cat);
          if (!targetGroup) {
            targetGroup = { category: cat, skills: [] };
            groups.push(targetGroup);
          }
          if (!targetGroup['skills']) {
            targetGroup['skills'] = [];
          }
          (targetGroup['skills'] as string[]).push(skillName);
          existingSkills.add(norm(skillName));
          addedCount++;
        };

        if (master && master.skills) {
          for (const s of master.skills) {
            addSkillToGroup(s.skillName, s.category);
          }
        }

        const jobId = this.resume()?.jobDescriptionId;
        if (jobId) {
          this.aiService.getLatestAnalysis(jobId).subscribe({
            next: (analysis) => {
              if (analysis && analysis.matchingSkills) {
                for (const ms of analysis.matchingSkills) {
                  addSkillToGroup(ms, 'BACKEND');
                }
              }
              this.recordMutation();
              if (addedCount > 0) {
                this.toast.success(`Pulled ${addedCount} skill(s) from Master Resume & JD`);
              } else {
                this.toast.info('All Master Resume & JD skills are already present');
              }
            },
            error: () => {
              this.recordMutation();
              if (addedCount > 0) {
                this.toast.success(`Pulled ${addedCount} skill(s) from Master Resume`);
              } else {
                this.toast.info('All Master Resume skills are already present');
              }
            },
          });
        } else {
          this.recordMutation();
          if (addedCount > 0) {
            this.toast.success(`Pulled ${addedCount} skill(s) from Master Resume`);
          } else {
            this.toast.info('All Master Resume skills are already present');
          }
        }
      },
      error: () => this.toast.error('Failed to load Master Resume skills'),
    });
  }

  moveSection(index: number, delta: number): void {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= this.draftSections.length) return;
    const item = this.draftSections.splice(index, 1)[0];
    this.draftSections.splice(nextIdx, 0, item);
    this.recordMutation();
  }

  removeSection(index: number): void {
    this.draftSections.splice(index, 1);
    this.recordMutation();
  }

  addCustomSection(): void {
    this.draftSections.push({
      sectionType: 'CUSTOM',
      sectionTitle: 'Custom Section',
      displayOrder: this.draftSections.length,
      visible: true,
      content: { items: ['Enter custom item here'] },
    });
    this.recordMutation();
  }

  asGroups(content: Record<string, unknown>): Record<string, unknown>[] {
    if (!Array.isArray(content['groups'])) content['groups'] = [];
    return content['groups'] as Record<string, unknown>[];
  }

  asItems(content: Record<string, unknown>): Record<string, unknown>[] {
    if (!Array.isArray(content['items'])) content['items'] = [];
    return content['items'] as Record<string, unknown>[];
  }

  asStrings(val: unknown): string[] {
    return Array.isArray(val) ? val.map((v) => String(v ?? '')) : [];
  }

  asComma(val: unknown): string {
    return this.asStrings(val).join(', ');
  }

  setComma(obj: Record<string, unknown>, key: string, raw: string): void {
    obj[key] = raw.split(',').map((s) => s.trim()).filter(Boolean);
    this.recordMutation();
  }

  asLines(val: unknown): string {
    return this.asStrings(val).join('\n');
  }

  setLines(obj: Record<string, unknown>, key: string, raw: string): void {
    obj[key] = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    this.recordMutation();
  }

  addSkillGroup(sec: ResumeSection): void {
    this.asGroups(sec.content).push({ category: 'OTHER', skills: [] });
    this.recordMutation();
  }

  removeSkillGroup(sec: ResumeSection, idx: number): void {
    this.asGroups(sec.content).splice(idx, 1);
    this.recordMutation();
  }

  addExperienceItem(sec: ResumeSection): void {
    this.asItems(sec.content).push({
      companyName: '',
      jobTitle: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      bullets: [''],
      technologies: [],
    });
    this.recordMutation();
  }

  addProjectItem(sec: ResumeSection): void {
    this.asItems(sec.content).push({
      projectName: '',
      role: '',
      description: '',
      bullets: [],
      technologies: [],
      projectUrl: '',
    });
    this.recordMutation();
  }

  moveArrayItem(sec: ResumeSection, idx: number, delta: number): void {
    const items = this.asItems(sec.content);
    const next = idx + delta;
    if (next < 0 || next >= items.length) return;
    const item = items.splice(idx, 1)[0];
    items.splice(next, 0, item);
    this.recordMutation();
  }

  removeArrayItem(sec: ResumeSection, idx: number): void {
    this.asItems(sec.content).splice(idx, 1);
    this.recordMutation();
  }

  updateBullet(item: Record<string, unknown>, idx: number, text: string): void {
    if (!Array.isArray(item['bullets'])) item['bullets'] = [];
    (item['bullets'] as string[])[idx] = text;
    this.recordMutation();
  }

  moveBullet(item: Record<string, unknown>, idx: number, delta: number): void {
    const bullets = item['bullets'] as string[];
    const next = idx + delta;
    if (!Array.isArray(bullets) || next < 0 || next >= bullets.length) return;
    const b = bullets.splice(idx, 1)[0];
    bullets.splice(next, 0, b);
    this.recordMutation();
  }

  removeBullet(item: Record<string, unknown>, idx: number): void {
    (item['bullets'] as string[]).splice(idx, 1);
    this.recordMutation();
  }

  addBullet(item: Record<string, unknown>): void {
    if (!Array.isArray(item['bullets'])) item['bullets'] = [];
    (item['bullets'] as string[]).push('');
    this.recordMutation();
  }

  private configureAutosave(): void {
    this.autosaveSub?.unsubscribe();
    if (!this.autosaveEnabled) return;
    this.autosaveSub = this.mutationSubject
      .pipe(debounceTime(this.autosaveSec * 1000))
      .subscribe(() => {
        if (this.dirty() && !this.saving()) {
          this.save(false, true);
        }
      });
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
    this.currentBaselineJson = JSON.stringify(clone);
    this.undoStack = [];
    this.redoStack = [];
    this.dirty.set(false);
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

