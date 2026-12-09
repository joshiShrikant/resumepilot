import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, Subscription, debounceTime } from 'rxjs';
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
import { UserService } from '../core/services/user.service';
import { ToastService } from '../core/services/toast.service';
import {
  CoverLetter,
  CoverLetterRefinementResult,
  CoverLetterTone,
  PersonalDetails,
  ResumeTemplate,
  TranslateDocumentRequest,
  buildDownloadFilename,
} from '../core/models/api.models';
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
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Cover Letter Editor</h1>
          @if (letter()) {
            <p>
              {{ letter()!.companyName }} &mdash; {{ letter()!.jobTitle }} &middot;
              v{{ letter()!.currentVersionNumber }} &middot;
              <span class="lang-badge">{{ langService.shortBadge(letter()!.languageCode) }}</span>
              {{ langService.labelFor(letter()!.languageCode) }}
            </p>
          }
        </div>
        <div class="rp-actions-row">
          <a mat-stroked-button routerLink="/cover-letters">
            <mat-icon>arrow_back</mat-icon> All Cover Letters
          </a>
          <button mat-stroked-button (click)="openTranslateDialog()" [disabled]="translating() || !letter()">
            <mat-icon>translate</mat-icon> {{ translating() ? 'Translating...' : 'Convert to German / EU' }}
          </button>
          <button mat-stroked-button (click)="exportDoc('docx')" [disabled]="!letter()">
            <mat-icon>description</mat-icon> DOCX
          </button>
          <button mat-flat-button color="primary" (click)="exportDoc('pdf')" [disabled]="!letter()">
            <mat-icon>picture_as_pdf</mat-icon> PDF
          </button>
        </div>
      </div>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (letter()) {
        <!-- Toolbar -->
        <div class="rp-card editor-toolbar" style="margin-bottom:16px;">
          <div class="rp-actions-row">
            <mat-form-field appearance="outline" class="compact-field" style="min-width:210px;">
              <mat-label>Title</mat-label>
              <input matInput [(ngModel)]="draft.title" (ngModelChange)="recordMutation()">
            </mat-form-field>

            <mat-form-field appearance="outline" class="compact-field" style="width:170px;">
              <mat-label>Template</mat-label>
              <mat-select [(ngModel)]="draft.templateId" (selectionChange)="recordMutation()">
                @for (tpl of templates(); track tpl.id) {
                  <mat-option [value]="tpl.id">{{ tpl.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline" class="compact-field" style="width:150px;">
              <mat-label>Tone</mat-label>
              <mat-select [(ngModel)]="draft.tone" (selectionChange)="recordMutation()">
                <mat-option value="PROFESSIONAL">Professional</mat-option>
                <mat-option value="FORMAL">Formal</mat-option>
                <mat-option value="CONCISE">Concise</mat-option>
                <mat-option value="ENTHUSIASTIC">Enthusiastic</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline" class="compact-field" style="width:130px;">
              <mat-label>Status</mat-label>
              <mat-select [(ngModel)]="draft.status" (selectionChange)="recordMutation()">
                <mat-option value="DRAFT">Draft</mat-option>
                <mat-option value="FINALIZED">Finalized</mat-option>
                <mat-option value="EXPORTED">Exported</mat-option>
              </mat-select>
            </mat-form-field>

            @if (letter()!.versions.length > 1) {
              <mat-form-field appearance="outline" class="compact-field" style="width:140px;">
                <mat-label>Version</mat-label>
                <mat-select [ngModel]="letter()!.activeVersionId" (selectionChange)="switchVersion($event.value)">
                  @for (v of letter()!.versions; track v.id) {
                    <mat-option [value]="v.id">
                      v{{ v.versionNumber }} [{{ v.languageCode.toUpperCase() }}]
                    </mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>

          <div class="rp-actions-row">
            <button mat-stroked-button [matMenuTriggerFor]="aiRefineMenu" [disabled]="aiBusy()">
              <mat-icon>auto_awesome</mat-icon> {{ aiBusy() ? 'Refining...' : 'AI Refine' }}
            </button>
            <mat-menu #aiRefineMenu="matMenu">
              @for (act of refineActions; track act.code) {
                <button mat-menu-item (click)="runAiRefine(act.code)">{{ act.label }}</button>
              }
            </mat-menu>

            <button mat-icon-button type="button" (click)="undo()" [disabled]="undoStack.length === 0" matTooltip="Undo">
              <mat-icon>undo</mat-icon>
            </button>
            <button mat-icon-button type="button" (click)="redo()" [disabled]="redoStack.length === 0" matTooltip="Redo">
              <mat-icon>redo</mat-icon>
            </button>

            <span class="save-status rp-muted">
              @if (saving()) {
                Saving...
              } @else if (dirty()) {
                Unsaved
              } @else if (lastSavedAt()) {
                Saved {{ lastSavedAt() | date:'shortTime' }}
              }
            </span>

            <button mat-stroked-button type="button" (click)="save(true)" [disabled]="saving()">
              Save New Version
            </button>
            <button mat-flat-button color="primary" type="button" (click)="save(false)" [disabled]="saving()">
              <mat-icon>save</mat-icon> Save
            </button>
          </div>
        </div>

        @if (pendingAi()) {
          <div class="rp-card ai-diff-card" style="margin-bottom:16px;">
            <div class="eval-head">
              <div>
                <strong>AI Cover Letter Suggestion &mdash; {{ pendingAi()!.actionType }} ({{ pendingAi()!.modelUsed }})</strong>
                <div class="rp-muted" style="font-size:0.84rem;">{{ pendingAi()!.rationale }}</div>
              </div>
              <div class="rp-actions-row">
                <button mat-stroked-button color="warn" (click)="pendingAi.set(null)">
                  <mat-icon>close</mat-icon> Reject
                </button>
                <button mat-flat-button color="primary" (click)="acceptAiRefinement()">
                  <mat-icon>check</mat-icon> Accept &amp; Apply
                </button>
              </div>
            </div>

            <div class="diff-pane suggested">
              <p><strong>Opening:</strong> {{ pendingAi()!.openingParagraph }}</p>
              @for (bp of pendingAi()!.bodyParagraphs; track $index) {
                <p>{{ bp }}</p>
              }
              <p><strong>Closing:</strong> {{ pendingAi()!.closingParagraph }}</p>
            </div>
          </div>
        }

        <div class="split-layout">
          <div class="editor-column">
            <section class="rp-card editor-block">
              <div class="block-head"><h3>Sender Contact Header</h3></div>
              <div class="rp-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>Full Name</mat-label>
                  <input matInput [(ngModel)]="draft.contactInfo.fullName" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Email</mat-label>
                  <input matInput [(ngModel)]="draft.contactInfo.email" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Phone</mat-label>
                  <input matInput [(ngModel)]="draft.contactInfo.phone" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Location</mat-label>
                  <input matInput [(ngModel)]="draft.contactInfo.location" (ngModelChange)="recordMutation()">
                </mat-form-field>
              </div>
            </section>

            <section class="rp-card editor-block">
              <div class="block-head"><h3>Recipient, Date &amp; Header</h3></div>
              <div class="rp-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>Date</mat-label>
                  <input matInput [(ngModel)]="draft.letterDate" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Recipient Name</mat-label>
                  <input matInput [(ngModel)]="draft.recipientName" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Recipient Title</mat-label>
                  <input matInput [(ngModel)]="draft.recipientTitle" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Subject Line</mat-label>
                  <input matInput [(ngModel)]="draft.subjectLine" (ngModelChange)="recordMutation()">
                </mat-form-field>
              </div>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Company Address</mat-label>
                <textarea matInput rows="2" [(ngModel)]="draft.companyAddress" (ngModelChange)="recordMutation()"></textarea>
              </mat-form-field>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Salutation</mat-label>
                <input matInput [(ngModel)]="draft.salutation" (ngModelChange)="recordMutation()">
              </mat-form-field>
            </section>

            <section class="rp-card editor-block">
              <div class="block-head">
                <h3>Letter Content</h3>
              </div>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Opening Paragraph</mat-label>
                <textarea matInput rows="3" [(ngModel)]="draft.openingParagraph" (ngModelChange)="recordMutation()"></textarea>
              </mat-form-field>

              <div class="diff-label">Body Paragraphs</div>
              @for (para of draft.bodyParagraphs; track $index; let idx = $index) {
                <div class="body-para-row">
                  <mat-form-field appearance="outline" style="flex:1;">
                    <mat-label>Body Paragraph {{ idx + 1 }}</mat-label>
                    <textarea
                      matInput
                      rows="4"
                      [ngModel]="para"
                      (ngModelChange)="updateBodyParagraph(idx, $event)"></textarea>
                  </mat-form-field>
                  <div class="para-controls">
                    <button mat-icon-button (click)="moveBodyParagraph(idx, -1)" [disabled]="idx === 0">
                      <mat-icon>arrow_upward</mat-icon>
                    </button>
                    <button mat-icon-button (click)="moveBodyParagraph(idx, 1)" [disabled]="idx === draft.bodyParagraphs.length - 1">
                      <mat-icon>arrow_downward</mat-icon>
                    </button>
                    <button mat-icon-button color="warn" (click)="removeBodyParagraph(idx)" [disabled]="draft.bodyParagraphs.length <= 1">
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  </div>
                </div>
              }
              <button mat-stroked-button type="button" (click)="addBodyParagraph()" style="margin-bottom:14px;">
                <mat-icon>add</mat-icon> Add Body Paragraph
              </button>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Closing Paragraph</mat-label>
                <textarea matInput rows="3" [(ngModel)]="draft.closingParagraph" (ngModelChange)="recordMutation()"></textarea>
              </mat-form-field>

              <div class="rp-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>Sign-off</mat-label>
                  <input matInput [(ngModel)]="draft.signOff" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Signature Name</mat-label>
                  <input matInput [(ngModel)]="draft.signatureName" (ngModelChange)="recordMutation()">
                </mat-form-field>
              </div>
            </section>

            @if (letter()!.keywordsHighlighted.length > 0 || letter()!.tailoringNotes) {
              <section class="rp-card editor-block">
                <div class="block-head"><h3>ATS Keyword &amp; Grounding Notes</h3></div>
                @if (letter()!.tailoringNotes) {
                  <p class="rp-muted" style="margin:0 0 10px;font-size:0.86rem;">{{ letter()!.tailoringNotes }}</p>
                }
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  @for (kw of letter()!.keywordsHighlighted; track kw) {
                    <span class="rp-chip chip-match">{{ kw }}</span>
                  }
                </div>
              </section>
            }
          </div>

          <div class="preview-column">
            <div class="preview-sticky">
              <div class="preview-bar">
                <span>Live Cover Letter Preview</span>
                <small class="rp-muted">{{ selectedTemplate()?.name }}</small>
              </div>
              <app-cover-letter-preview
                [contact]="draft.contactInfo"
                [companyName]="letter()!.companyName"
                [recipientName]="draft.recipientName"
                [recipientTitle]="draft.recipientTitle"
                [companyAddress]="draft.companyAddress"
                [letterDate]="draft.letterDate"
                [subjectLine]="draft.subjectLine"
                [salutation]="draft.salutation"
                [openingParagraph]="draft.openingParagraph"
                [bodyParagraphs]="draft.bodyParagraphs"
                [closingParagraph]="draft.closingParagraph"
                [signOff]="draft.signOff"
                [signatureName]="draft.signatureName"
                [template]="selectedTemplate()">
              </app-cover-letter-preview>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .lang-badge {
      display: inline-block;
      padding: 1px 7px;
      border-radius: 999px;
      background: #dbeafe;
      color: #1e3a8a;
      font-weight: 700;
      font-size: 0.78rem;
    }
    .editor-toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
    }
    .compact-field {
      margin-bottom: -18px;
    }
    .save-status { font-size: 0.82rem; }
    .ai-diff-card {
      background: #eff6ff;
      border-color: #93c5fd;
    }
    .eval-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }
    .diff-pane {
      background: #ffffff;
      border: 1px solid #3b82f6;
      border-radius: 8px;
      padding: 12px;
      font-size: 0.9rem;
      p { margin: 0 0 8px; &:last-child { margin-bottom: 0; } }
    }
    .diff-label {
      font-size: 0.76rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 6px;
    }
    .split-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 1120px) {
      .split-layout { grid-template-columns: 1fr; }
    }
    .editor-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .editor-block { padding: 18px; }
    .block-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      h3 { margin: 0; font-size: 1rem; }
    }
    .body-para-row {
      display: flex;
      gap: 6px;
      align-items: flex-start;
      margin-bottom: 8px;
    }
    .para-controls {
      display: flex;
      flex-direction: column;
    }
    .preview-sticky {
      position: sticky;
      top: 80px;
    }
    .preview-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-weight: 600;
      font-size: 0.9rem;
    }
  `],
})
export class CoverLetterEditorComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly coverLetterService = inject(CoverLetterService);
  private readonly templateService = inject(TemplateService);
  readonly langService = inject(LanguageService);
  private readonly userService = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly aiBusy = signal(false);
  readonly translating = signal(false);
  readonly dirty = signal(false);
  readonly lastSavedAt = signal<Date | null>(null);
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

  undoStack: string[] = [];
  redoStack: string[] = [];
  private baselineJson = '';
  private autosaveEnabled = true;
  private autosaveSec = 15;
  private readonly mutationSubject = new Subject<void>();
  private autosaveSub?: Subscription;
  private routeSub?: Subscription;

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
    this.userService.getAccount().subscribe({
      next: (acc) => {
        this.autosaveEnabled = acc.settings?.autosaveEnabled ?? true;
        this.autosaveSec = Math.max(5, acc.settings?.autosaveIntervalSec ?? 15);
        this.configureAutosave();
      },
      error: () => this.configureAutosave(),
    });

    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      const versionId = this.route.snapshot.queryParamMap.get('versionId');
      if (id) {
        this.loadLetter(id, versionId ? Number(versionId) : undefined);
      }
    });
  }

  ngOnDestroy(): void {
    this.autosaveSub?.unsubscribe();
    this.routeSub?.unsubscribe();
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
    if (this.baselineJson) {
      this.undoStack.push(this.baselineJson);
      if (this.undoStack.length > 35) this.undoStack.shift();
      this.redoStack = [];
    }
    this.baselineJson = JSON.stringify(this.draft);
    this.dirty.set(true);
    this.mutationSubject.next();
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.stringify(this.draft));
    this.draft = JSON.parse(prev) as LetterSnapshot;
    this.baselineJson = prev;
    this.dirty.set(true);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.stringify(this.draft));
    this.draft = JSON.parse(next) as LetterSnapshot;
    this.baselineJson = next;
    this.dirty.set(true);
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
          this.saving.set(false);
          this.dirty.set(false);
          this.lastSavedAt.set(new Date());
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
    this.coverLetterService.exportFile(current.id, format, current.activeVersionId).subscribe({
      next: (res) => {
        const rawName = this.draft.contactInfo?.fullName || current.contactInfo?.fullName;
        const target = current.companyName || current.jobTitle || current.title;
        const fallback = buildDownloadFilename(rawName, target, format);
        const name = this.coverLetterService.triggerBlobDownload(res, fallback);
        this.toast.success(`Exported ${name}`);
      },
    });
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
    this.baselineJson = JSON.stringify(this.draft);
    this.undoStack = [];
    this.redoStack = [];
    this.dirty.set(false);
  }
}

