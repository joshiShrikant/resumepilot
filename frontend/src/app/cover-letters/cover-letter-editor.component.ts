import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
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
import { CoverLetterService } from '../core/services/cover-letter.service';
import { TemplateService } from '../core/services/template.service';
import { LanguageService } from '../core/services/language.service';
import { createEditorSession } from '../core/editor/editor-session';
import { ToastService } from '../core/services/toast.service';
import {
  CoverLetter,
  CoverLetterRefinementResult,
  CoverLetterTone,
  PersonalDetails,
  ResumeTemplate,
  TranslateDocumentRequest,
} from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { FileDownloadService } from '../core/services/file-download.service';
import { CoverLetterPreviewComponent } from '../shared/components/cover-letter-preview/cover-letter-preview.component';
import { TranslateDialogComponent } from '../shared/components/translate-dialog/translate-dialog.component';

interface LetterSnapshot {
  title: string;
  status: string;
  tone: CoverLetterTone;
  templateId: number;
  contactInfo: PersonalDetails;
  recipientName: string;
  recipientTitle: string;
  companyAddress: string;
  letterDate: string;
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
  signatureName: string;
}

@Component({
  selector: 'app-cover-letter-editor',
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
    CoverLetterPreviewComponent,
  ],
  templateUrl: './cover-letter-editor.component.html',
  styleUrl: './cover-letter-editor.component.scss',
})
export class CoverLetterEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly coverLetterService = inject(CoverLetterService);
  private readonly templateService = inject(TemplateService);
  readonly langService = inject(LanguageService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly fileDownload = inject(FileDownloadService);
  private readonly destroyRef = inject(DestroyRef);

  readonly session = createEditorSession<LetterSnapshot>({
    capture: () => this.draft,
    restore: (snapshot) => (this.draft = snapshot),
    autosave: () => this.save(false, true),
  });
  readonly saving = this.session.saving;
  readonly dirty = this.session.dirty;
  readonly lastSavedAt = this.session.lastSavedAt;

  readonly loading = signal(true);
  readonly aiBusy = signal(false);
  readonly translating = signal(false);
  readonly letter = signal<CoverLetter | null>(null);
  readonly templates = signal<ResumeTemplate[]>([]);
  readonly pendingAi = signal<CoverLetterRefinementResult | null>(null);

  draft: LetterSnapshot = {
    title: '',
    status: 'DRAFT',
    tone: 'PROFESSIONAL',
    templateId: 1,
    contactInfo: { fullName: '', email: '' },
    recipientName: '',
    recipientTitle: '',
    companyAddress: '',
    letterDate: '',
    subjectLine: '',
    salutation: '',
    openingParagraph: '',
    bodyParagraphs: [],
    closingParagraph: '',
    signOff: '',
    signatureName: '',
  };

  readonly refineActions = [
    { code: 'IMPROVE_WRITING', label: 'Improve flow & impact' },
    { code: 'MAKE_CONCISE', label: 'Make concise (~3 paragraphs)' },
    { code: 'MORE_FORMAL', label: 'Make more formal' },
    { code: 'ALIGN_JD', label: 'Align closer with Job Description' },
    { code: 'REGENERATE_OPENING', label: 'Regenerate opening paragraph' },
    { code: 'REGENERATE_BODY', label: 'Regenerate body paragraphs' },
    { code: 'REGENERATE_CLOSING', label: 'Regenerate closing paragraph' },
    { code: 'REGENERATE_FULL', label: 'Regenerate full draft' },
  ];

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe();
    this.templateService.list().subscribe((list) => this.templates.set(list));
    this.session.startAutosave();

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      const versionId = this.route.snapshot.queryParamMap.get('versionId');
      if (id) {
        this.loadLetter(id, versionId ? Number(versionId) : undefined);
      }
    });
  }

  loadLetter(id: number, versionId?: number): void {
    this.loading.set(true);
    this.coverLetterService.getById(id, versionId).subscribe({
      next: (res) => {
        this.hydrate(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  switchVersion(versionId: number): void {
    const current = this.letter();
    if (!current) return;
    this.loadLetter(current.id, versionId);
  }

  selectedTemplate(): ResumeTemplate | null {
    return (
      this.templates().find((t) => t.id === this.draft.templateId) ||
      this.letter()?.template ||
      null
    );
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

  updateBodyParagraph(idx: number, val: string): void {
    this.draft.bodyParagraphs[idx] = val;
    this.recordMutation();
  }

  addBodyParagraph(): void {
    this.draft.bodyParagraphs.push('');
    this.recordMutation();
  }

  removeBodyParagraph(idx: number): void {
    if (this.draft.bodyParagraphs.length <= 1) return;
    this.draft.bodyParagraphs.splice(idx, 1);
    this.recordMutation();
  }

  moveBodyParagraph(idx: number, delta: number): void {
    const next = idx + delta;
    if (next < 0 || next >= this.draft.bodyParagraphs.length) return;
    const item = this.draft.bodyParagraphs.splice(idx, 1)[0];
    this.draft.bodyParagraphs.splice(next, 0, item);
    this.recordMutation();
  }

  save(createNewVersion = false, silent = false): void {
    const current = this.letter();
    if (!current) return;
    this.saving.set(true);
    this.coverLetterService
      .update(current.id, {
        title: this.draft.title,
        templateId: this.draft.templateId,
        status: this.draft.status,
        tone: this.draft.tone,
        contactInfo: this.draft.contactInfo,
        recipientName: this.draft.recipientName,
        recipientTitle: this.draft.recipientTitle,
        companyAddress: this.draft.companyAddress,
        letterDate: this.draft.letterDate,
        subjectLine: this.draft.subjectLine,
        salutation: this.draft.salutation,
        openingParagraph: this.draft.openingParagraph,
        bodyParagraphs: this.draft.bodyParagraphs,
        closingParagraph: this.draft.closingParagraph,
        signOff: this.draft.signOff,
        signatureName: this.draft.signatureName,
        createNewVersion,
        versionNote: createNewVersion ? `Saved snapshot v${current.currentVersionNumber + 1}` : 'Editor save',
      })
      .subscribe({
        next: (saved) => {
          this.session.markSaved();
          this.letter.set(saved);
          if (!silent) {
            this.toast.success(createNewVersion ? `Saved as v${saved.currentVersionNumber}` : 'Cover letter saved!');
          }
        },
        error: () => this.saving.set(false),
      });
  }

  runAiRefine(actionType: string): void {
    const current = this.letter();
    if (!current) return;
    this.aiBusy.set(true);
    this.coverLetterService
      .improve(current.id, { actionType, tone: this.draft.tone })
      .subscribe({
        next: (res) => {
          this.aiBusy.set(false);
          this.pendingAi.set(res);
        },
        error: () => this.aiBusy.set(false),
      });
  }

  acceptAiRefinement(): void {
    const res = this.pendingAi();
    if (!res) return;
    if (res.subjectLine) this.draft.subjectLine = res.subjectLine;
    if (res.salutation) this.draft.salutation = res.salutation;
    if (res.openingParagraph) this.draft.openingParagraph = res.openingParagraph;
    if (res.bodyParagraphs && res.bodyParagraphs.length > 0) this.draft.bodyParagraphs = [...res.bodyParagraphs];
    if (res.closingParagraph) this.draft.closingParagraph = res.closingParagraph;
    if (res.signOff) this.draft.signOff = res.signOff;
    this.pendingAi.set(null);
    this.recordMutation();
    this.toast.success('AI refinement applied — remember to save.');
  }

  openTranslateDialog(): void {
    const current = this.letter();
    if (!current) return;
    const ref = this.dialog.open(TranslateDialogComponent, {
      data: {
        documentType: 'cover-letter',
        title: this.draft.title || current.title,
        currentLanguage: current.languageCode || 'en',
      },
    });
    ref.afterClosed().subscribe((req: TranslateDocumentRequest | undefined) => {
      if (!req) return;
      this.translating.set(true);
      this.coverLetterService.translate(current.id, req).subscribe({
        next: (converted) => {
          this.translating.set(false);
          this.toast.success(`Converted to ${this.langService.labelFor(converted.languageCode)}!`);
          if (converted.id !== current.id) {
            this.router.navigate(['/cover-letters', converted.id]);
          } else {
            this.hydrate(converted);
          }
        },
        error: () => this.translating.set(false),
      });
    });
  }

  exportDoc(format: 'docx' | 'pdf'): void {
    const current = this.letter();
    if (!current) return;
    const rawName = this.draft.contactInfo?.fullName || current.contactInfo?.fullName;
    const target = current.companyName || current.jobTitle || current.title;
    this.fileDownload
      .download(
        this.coverLetterService.exportFile(current.id, format, current.activeVersionId),
        buildDownloadFilename(rawName, target, format),
        'Exported'
      )
      .subscribe();
  }

  private hydrate(data: CoverLetter): void {
    this.letter.set(data);
    this.draft = {
      title: data.title,
      status: data.status,
      tone: data.tone,
      templateId: data.templateId,
      contactInfo: { ...(data.contactInfo || { fullName: '', email: '' }) },
      recipientName: data.recipientName || '',
      recipientTitle: data.recipientTitle || '',
      companyAddress: data.companyAddress || '',
      letterDate: data.letterDate || '',
      subjectLine: data.subjectLine || '',
      salutation: data.salutation || '',
      openingParagraph: data.openingParagraph || '',
      bodyParagraphs: [...(data.bodyParagraphs || [])],
      closingParagraph: data.closingParagraph || '',
      signOff: data.signOff || '',
      signatureName: data.signatureName || '',
    };
    this.session.reset(this.draft);
  }
}

