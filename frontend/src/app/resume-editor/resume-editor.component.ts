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
  buildDownloadFilename,
} from '../core/models/api.models';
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
  template: `
    <div [class.rp-page]="!embedded">
      @if (!embedded) {
        <div class="rp-page-header">
          <div>
            <h1>Resume Editor</h1>
            @if (resume()) {
              <p>
                {{ resume()!.companyName }} &mdash; {{ resume()!.jobTitle }} &middot;
                <span class="lang-badge">{{ langService.shortBadge(draftLanguageCode) }}</span>
                &middot; v{{ resume()!.currentVersionNumber }}
              </p>
            }
          </div>
          <div class="rp-actions-row">
            <a mat-stroked-button routerLink="/history">
              <mat-icon>arrow_back</mat-icon> History
            </a>
            @if (resume()) {
              <a
                mat-stroked-button
                [routerLink]="['/cover-letters']"
                [queryParams]="{ jobId: resume()!.jobDescriptionId, resumeId: resume()!.id, lang: draftLanguageCode }">
                <mat-icon>mail_outline</mat-icon> Cover Letter
              </a>
            }
            <button mat-stroked-button (click)="openTranslateDialog()" [disabled]="translating() || !resume()">
              <mat-icon>translate</mat-icon> {{ translating() ? 'Translating...' : 'German / EU' }}
            </button>
            <button mat-stroked-button (click)="evaluate()" [disabled]="evaluating() || !resume()">
              <mat-icon>fact_check</mat-icon> {{ evaluating() ? 'Evaluating...' : 'AI Factual Check' }}
            </button>
            <button mat-stroked-button (click)="exportDoc('docx')" [disabled]="!resume()">
              <mat-icon>description</mat-icon> DOCX
            </button>
            <button mat-flat-button color="primary" (click)="exportDoc('pdf')" [disabled]="!resume()">
              <mat-icon>picture_as_pdf</mat-icon> PDF
            </button>
          </div>
        </div>
      }

      @if (loading()) {
        <mat-progress-bar mode="indeterminate"></mat-progress-bar>
      } @else if (resume()) {
        <!-- Editor Top Action Bar -->
        <div class="rp-card editor-toolbar" style="margin-bottom:16px;">
          <div class="rp-actions-row">
            <mat-form-field appearance="outline" class="compact-field" style="min-width:220px;">
              <mat-label>Resume Title</mat-label>
              <input matInput [(ngModel)]="draftTitle" (ngModelChange)="onDraftMutated()">
            </mat-form-field>

            <div class="template-select-wrap">
              <mat-form-field appearance="outline" class="compact-field" style="width:190px;">
                <mat-label>Template</mat-label>
                <mat-select [(ngModel)]="draftTemplateId" (selectionChange)="onTemplateChange($event.value)">
                  @for (tpl of templates(); track tpl.id) {
                    <mat-option [value]="tpl.id">{{ tpl.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <button
                mat-icon-button
                type="button"
                (click)="openCreateTemplateDialog()"
                matTooltip="Add new custom resume template"
                style="margin-bottom:14px;color:#1e3a8a;">
                <mat-icon>add_circle_outline</mat-icon>
              </button>
            </div>

            <mat-form-field appearance="outline" class="compact-field" style="width:150px;">
              <mat-label>Status</mat-label>
              <mat-select [(ngModel)]="draftStatus" (selectionChange)="onDraftMutated()">
                <mat-option value="DRAFT">Draft</mat-option>
                <mat-option value="FINALIZED">Finalized</mat-option>
                <mat-option value="EXPORTED">Exported</mat-option>
              </mat-select>
            </mat-form-field>

            @if (resume()!.versions.length > 1) {
              <mat-form-field appearance="outline" class="compact-field" style="width:185px;">
                <mat-label>Version</mat-label>
                <mat-select [ngModel]="resume()!.activeVersionId" (selectionChange)="switchVersion($event.value)">
                  @for (v of resume()!.versions; track v.id) {
                    <mat-option [value]="v.id">
                      v{{ v.versionNumber }} [{{ langService.shortBadge(v.languageCode) }}] {{ v.versionNote ? '- ' + v.versionNote : '' }}
                    </mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>

          <div class="rp-actions-row">
            @if (resume()!.estimatedAtsScore != null) {
              <app-ats-score-badge [score]="resume()!.estimatedAtsScore!" [showLabel]="true"></app-ats-score-badge>
            }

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
                Unsaved changes
              } @else if (lastSavedAt()) {
                Saved {{ lastSavedAt() | date:'shortTime' }}
              }
            </span>

            <button mat-stroked-button type="button" (click)="save(true)" [disabled]="saving()">
              Save as New Version
            </button>
            <button mat-flat-button color="primary" type="button" (click)="save(false)" [disabled]="saving()">
              <mat-icon>save</mat-icon> Save
            </button>
          </div>
        </div>

        @if (evaluation()) {
          <div class="rp-card eval-card" style="margin-bottom:16px;">
            <div class="eval-head">
              <strong>AI Factual &amp; Quality Audit ({{ evaluation()!.modelUsed }})</strong>
              <div class="rp-actions-row">
                <span class="rp-chip chip-match">Factual Alignment: {{ evaluation()!.factualAlignmentScore }}%</span>
                <span class="rp-chip chip-accent">Est. ATS Fit: {{ evaluation()!.estimatedAtsScore }}%</span>
                <button mat-icon-button (click)="evaluation.set(null)"><mat-icon>close</mat-icon></button>
              </div>
            </div>
            <div class="rp-grid-2">
              <div>
                <strong>Strengths</strong>
                <ul>
                  @for (s of evaluation()!.strengths; track s) { <li>{{ s }}</li> }
                </ul>
              </div>
              <div>
                <strong>Warnings &amp; Suggestions</strong>
                <ul>
                  @for (w of evaluation()!.warnings; track w) { <li>{{ w }}</li> }
                  @for (sg of evaluation()!.suggestions; track sg) { <li>{{ sg }}</li> }
                </ul>
              </div>
            </div>
          </div>
        }

        @if (pendingAiReview()) {
          <div class="rp-card ai-diff-card" style="margin-bottom:16px;">
            <div class="eval-head">
              <div>
                <strong>AI Suggestion Review — {{ pendingAiReview()!.response.sectionType }} ({{ pendingAiReview()!.response.actionType }})</strong>
                <div class="rp-muted" style="font-size:0.84rem;">{{ pendingAiReview()!.response.rationale }}</div>
              </div>
              <div class="rp-actions-row">
                <button mat-stroked-button color="warn" (click)="rejectAiSuggestion()">
                  <mat-icon>close</mat-icon> Reject
                </button>
                <button mat-flat-button color="primary" (click)="acceptAiSuggestion()">
                  <mat-icon>check</mat-icon> Accept &amp; Apply
                </button>
              </div>
            </div>
            <div class="rp-grid-2">
              <div class="diff-pane">
                <div class="diff-label">Current Version</div>
                @if (pendingAiReview()!.originalText) {
                  <p>{{ pendingAiReview()!.originalText }}</p>
                }
                @if (pendingAiReview()!.originalBullets.length > 0) {
                  <ul>
                    @for (b of pendingAiReview()!.originalBullets; track b) { <li>{{ b }}</li> }
                  </ul>
                }
              </div>
              <div class="diff-pane suggested">
                <div class="diff-label">AI Suggestion ({{ pendingAiReview()!.response.modelUsed }})</div>
                @if (pendingAiReview()!.response.suggestedText) {
                  <p>{{ pendingAiReview()!.response.suggestedText }}</p>
                }
                @if (pendingAiReview()!.response.suggestedBullets.length > 0) {
                  <ul>
                    @for (b of pendingAiReview()!.response.suggestedBullets; track b) { <li>{{ b }}</li> }
                  </ul>
                }
                @if (pendingAiReview()!.response.keywordsAligned.length > 0) {
                  <div class="rp-actions-row" style="margin-top:8px;">
                    @for (kw of pendingAiReview()!.response.keywordsAligned; track kw) {
                      <span class="rp-chip chip-match">{{ kw }}</span>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- Split Workspace: Manual Editor Left + Live Template Preview Right -->
        <div class="split-layout">
          <div class="editor-column">
            <!-- Contact Details -->
            <section class="rp-card editor-block">
              <div class="block-head">
                <h3>Contact Information &amp; Photo</h3>
              </div>

              <div class="photo-editor-row">
                <div class="avatar-preview-box-sm">
                  @if (draftContact.photoUrl) {
                    <img [src]="draftContact.photoUrl" class="avatar-img-sm" alt="Profile photo">
                  } @else {
                    <mat-icon style="font-size:36px;width:36px;height:36px;color:#94a3b8;">account_circle</mat-icon>
                  }
                </div>
                <div class="photo-editor-actions">
                  <div class="rp-actions-row">
                    <input type="file" #editorPhotoUpload accept="image/png,image/jpeg,image/webp" style="display:none" (change)="onEditorPhotoSelected($event)">
                    <button mat-stroked-button type="button" (click)="editorPhotoUpload.click()">
                      <mat-icon>upload</mat-icon> {{ draftContact.photoUrl ? 'Change Photo' : 'Add Photo' }}
                    </button>
                    @if (draftContact.photoUrl) {
                      <button mat-button color="warn" type="button" (click)="removeEditorPhoto()">
                        <mat-icon>delete</mat-icon> Remove
                      </button>
                    }
                    <mat-checkbox
                      [ngModel]="draftContact.includePhoto"
                      (ngModelChange)="draftContact.includePhoto = $event; recordMutation()">
                      Include photo on this resume
                    </mat-checkbox>
                  </div>
                </div>
              </div>

              <div class="rp-grid-2" style="margin-top:10px;">
                <mat-form-field appearance="outline">
                  <mat-label>Full Name</mat-label>
                  <input matInput [(ngModel)]="draftContact.fullName" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Email</mat-label>
                  <input matInput [(ngModel)]="draftContact.email" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Phone</mat-label>
                  <input matInput [(ngModel)]="draftContact.phone" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Location</mat-label>
                  <input matInput [(ngModel)]="draftContact.location" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>LinkedIn</mat-label>
                  <input matInput [(ngModel)]="draftContact.linkedinUrl" (ngModelChange)="recordMutation()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>GitHub / Portfolio</mat-label>
                  <input matInput [(ngModel)]="draftContact.githubUrl" (ngModelChange)="recordMutation()">
                </mat-form-field>
              </div>
            </section>

            <!-- Summary + Section-Level AI Action Menu -->
            <section class="rp-card editor-block">
              <div class="block-head">
                <h3>Professional Summary</h3>
                <button mat-stroked-button [matMenuTriggerFor]="summaryAiMenu" [disabled]="aiBusy()">
                  <mat-icon>auto_awesome</mat-icon> {{ aiBusy() ? 'Generating...' : 'AI Regenerate' }}
                </button>
                <mat-menu #summaryAiMenu="matMenu">
                  @for (act of summaryActions; track act.code) {
                    <button mat-menu-item (click)="regenerateSummary(act.code)">{{ act.label }}</button>
                  }
                </mat-menu>
              </div>
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Summary</mat-label>
                <textarea matInput rows="4" [(ngModel)]="draftSummary" (ngModelChange)="recordMutation()"></textarea>
              </mat-form-field>
            </section>

            <!-- Dynamic Reorderable Sections -->
            @for (sec of draftSections; track $index; let sIdx = $index) {
              <section class="rp-card editor-block">
                <div class="block-head">
                  <div class="rp-actions-row" style="flex:1;">
                    <input
                      class="section-title-input"
                      [(ngModel)]="sec.sectionTitle"
                      (ngModelChange)="recordMutation()"
                      aria-label="Section Title">
                    <span class="rp-chip">{{ sec.sectionType }}</span>
                  </div>
                  <div class="rp-actions-row">
                    <mat-checkbox [(ngModel)]="sec.visible" (change)="recordMutation()">Visible</mat-checkbox>
                    <button mat-icon-button (click)="moveSection(sIdx, -1)" [disabled]="sIdx === 0" matTooltip="Move Section Up">
                      <mat-icon>arrow_upward</mat-icon>
                    </button>
                    <button mat-icon-button (click)="moveSection(sIdx, 1)" [disabled]="sIdx === draftSections.length - 1" matTooltip="Move Section Down">
                      <mat-icon>arrow_downward</mat-icon>
                    </button>
                    <button mat-icon-button color="warn" (click)="removeSection(sIdx)" matTooltip="Remove Section">
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  </div>
                </div>

                <!-- SKILLS SECTION -->
                @if (sec.sectionType === 'SKILLS') {
                  @for (grp of asGroups(sec.content); track $index; let gIdx = $index) {
                    <div class="nested-item">
                      <div class="rp-actions-row" style="margin-bottom:6px;">
                        <input
                          class="sub-input"
                          [ngModel]="grp['category']"
                          (ngModelChange)="grp['category'] = $event; recordMutation()"
                          placeholder="Category (e.g. BACKEND)">
                        <button mat-icon-button color="warn" (click)="removeSkillGroup(sec, gIdx)">
                          <mat-icon>close</mat-icon>
                        </button>
                      </div>
                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Skills (comma-separated verified skills)</mat-label>
                        <input
                          matInput
                          [ngModel]="asComma(grp['skills'])"
                          (ngModelChange)="setComma(grp, 'skills', $event)">
                      </mat-form-field>
                    </div>
                  }
                  <div class="rp-actions-row" style="margin-top:8px;">
                    <button mat-stroked-button type="button" (click)="addSkillGroup(sec)">
                      <mat-icon>add</mat-icon> Add Skill Category
                    </button>
                    <button mat-stroked-button color="primary" type="button" (click)="pullAllSkillsFromMasterAndJd(sec)">
                      <mat-icon>sync</mat-icon> Pull All Skills from Master &amp; JD
                    </button>
                  </div>
                }

                <!-- EXPERIENCE SECTION -->
                @if (sec.sectionType === 'EXPERIENCE') {
                  @for (exp of asItems(sec.content); track $index; let eIdx = $index) {
                    <div class="nested-item">
                      <div class="block-head">
                        <strong>{{ exp['jobTitle'] || 'Role' }} — {{ exp['companyName'] }}</strong>
                        <div class="rp-actions-row">
                          <button mat-stroked-button [matMenuTriggerFor]="expAiMenu" [disabled]="aiBusy()">
                            <mat-icon>auto_awesome</mat-icon> AI Action
                          </button>
                          <mat-menu #expAiMenu="matMenu">
                            @for (act of itemActions; track act.code) {
                              <button mat-menu-item (click)="regenerateExperience(sIdx, eIdx, act.code)">{{ act.label }}</button>
                            }
                          </mat-menu>
                          <button mat-icon-button (click)="moveArrayItem(sec, eIdx, -1)" [disabled]="eIdx === 0">
                            <mat-icon>arrow_upward</mat-icon>
                          </button>
                          <button mat-icon-button (click)="moveArrayItem(sec, eIdx, 1)" [disabled]="eIdx === asItems(sec.content).length - 1">
                            <mat-icon>arrow_downward</mat-icon>
                          </button>
                          <button mat-icon-button color="warn" (click)="removeArrayItem(sec, eIdx)">
                            <mat-icon>delete</mat-icon>
                          </button>
                        </div>
                      </div>
                      <div class="rp-grid-2">
                        <mat-form-field appearance="outline">
                          <mat-label>Job Title</mat-label>
                          <input matInput [ngModel]="exp['jobTitle']" (ngModelChange)="exp['jobTitle'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Company</mat-label>
                          <input matInput [ngModel]="exp['companyName']" (ngModelChange)="exp['companyName'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Start Date</mat-label>
                          <input matInput [ngModel]="exp['startDate']" (ngModelChange)="exp['startDate'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>End Date</mat-label>
                          <input matInput [ngModel]="exp['endDate']" (ngModelChange)="exp['endDate'] = $event; recordMutation()">
                        </mat-form-field>
                      </div>

                      <div class="bullets-editor">
                        <div class="diff-label">Bullet Points</div>
                        @for (b of asStrings(exp['bullets']); track $index; let bIdx = $index) {
                          <div class="bullet-row">
                            <input
                              class="bullet-input"
                              [ngModel]="b"
                              (ngModelChange)="updateBullet(exp, bIdx, $event)">
                            <button mat-icon-button (click)="moveBullet(exp, bIdx, -1)" [disabled]="bIdx === 0">
                              <mat-icon>arrow_upward</mat-icon>
                            </button>
                            <button mat-icon-button (click)="moveBullet(exp, bIdx, 1)" [disabled]="bIdx === asStrings(exp['bullets']).length - 1">
                              <mat-icon>arrow_downward</mat-icon>
                            </button>
                            <button mat-icon-button color="warn" (click)="removeBullet(exp, bIdx)">
                              <mat-icon>close</mat-icon>
                            </button>
                          </div>
                        }
                        <button mat-button type="button" (click)="addBullet(exp)">
                          <mat-icon>add</mat-icon> Add Bullet
                        </button>
                      </div>

                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Technologies (comma-separated)</mat-label>
                        <input matInput [ngModel]="asComma(exp['technologies'])" (ngModelChange)="setComma(exp, 'technologies', $event)">
                      </mat-form-field>
                    </div>
                  }
                  <div class="rp-actions-row" style="margin-top:8px;">
                    <button mat-stroked-button type="button" (click)="addExperienceItem(sec)">
                      <mat-icon>add</mat-icon> Add Experience Role
                    </button>
                    <button mat-stroked-button color="primary" type="button" (click)="importAllExperiencesFromMaster(sec)">
                      <mat-icon>cloud_download</mat-icon> Import All from Master Resume
                    </button>
                  </div>
                }

                <!-- PROJECTS SECTION -->
                @if (sec.sectionType === 'PROJECTS') {
                  @for (proj of asItems(sec.content); track $index; let pIdx = $index) {
                    <div class="nested-item">
                      <div class="block-head">
                        <strong>{{ proj['projectName'] || 'Project' }}</strong>
                        <div class="rp-actions-row">
                          <button mat-stroked-button [matMenuTriggerFor]="projAiMenu" [disabled]="aiBusy()">
                            <mat-icon>auto_awesome</mat-icon> AI Action
                          </button>
                          <mat-menu #projAiMenu="matMenu">
                            @for (act of itemActions; track act.code) {
                              <button mat-menu-item (click)="regenerateProject(sIdx, pIdx, act.code)">{{ act.label }}</button>
                            }
                          </mat-menu>
                          <button mat-icon-button color="warn" (click)="removeArrayItem(sec, pIdx)">
                            <mat-icon>delete</mat-icon>
                          </button>
                        </div>
                      </div>
                      <div class="rp-grid-2">
                        <mat-form-field appearance="outline">
                          <mat-label>Project Name</mat-label>
                          <input matInput [ngModel]="proj['projectName']" (ngModelChange)="proj['projectName'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Role</mat-label>
                          <input matInput [ngModel]="proj['role']" (ngModelChange)="proj['role'] = $event; recordMutation()">
                        </mat-form-field>
                      </div>
                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Description</mat-label>
                        <textarea matInput rows="2" [ngModel]="proj['description']" (ngModelChange)="proj['description'] = $event; recordMutation()"></textarea>
                      </mat-form-field>
                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Bullets (one per line)</mat-label>
                        <textarea matInput rows="3" [ngModel]="asLines(proj['bullets'])" (ngModelChange)="setLines(proj, 'bullets', $event)"></textarea>
                      </mat-form-field>
                      <mat-form-field appearance="outline" class="full-width">
                        <mat-label>Technologies (comma-separated)</mat-label>
                        <input matInput [ngModel]="asComma(proj['technologies'])" (ngModelChange)="setComma(proj, 'technologies', $event)">
                      </mat-form-field>
                    </div>
                  }
                  <button mat-stroked-button type="button" (click)="addProjectItem(sec)">
                    <mat-icon>add</mat-icon> Add Project
                  </button>
                }

                <!-- EDUCATION SECTION -->
                @if (sec.sectionType === 'EDUCATION') {
                  @for (ed of asItems(sec.content); track $index; let edIdx = $index) {
                    <div class="nested-item">
                      <div class="rp-grid-3">
                        <mat-form-field appearance="outline">
                          <mat-label>Degree</mat-label>
                          <input matInput [ngModel]="ed['degree']" (ngModelChange)="ed['degree'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Field</mat-label>
                          <input matInput [ngModel]="ed['fieldOfStudy']" (ngModelChange)="ed['fieldOfStudy'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Institution</mat-label>
                          <input matInput [ngModel]="ed['institution']" (ngModelChange)="ed['institution'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Start Date</mat-label>
                          <input matInput [ngModel]="ed['startDate']" (ngModelChange)="ed['startDate'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>End Date</mat-label>
                          <input matInput [ngModel]="ed['endDate']" (ngModelChange)="ed['endDate'] = $event; recordMutation()">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>GPA / Honors</mat-label>
                          <input matInput [ngModel]="ed['gpa']" (ngModelChange)="ed['gpa'] = $event; recordMutation()">
                        </mat-form-field>
                      </div>
                    </div>
                  }
                }

                <!-- CERTIFICATIONS SECTION -->
                @if (sec.sectionType === 'CERTIFICATIONS') {
                  @for (cert of asItems(sec.content); track $index; let cIdx = $index) {
                    <div class="nested-item rp-grid-3">
                      <mat-form-field appearance="outline">
                        <mat-label>Certification</mat-label>
                        <input matInput [ngModel]="cert['name']" (ngModelChange)="cert['name'] = $event; recordMutation()">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Organization</mat-label>
                        <input matInput [ngModel]="cert['issuingOrganization']" (ngModelChange)="cert['issuingOrganization'] = $event; recordMutation()">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Issue Date</mat-label>
                        <input matInput [ngModel]="cert['issueDate']" (ngModelChange)="cert['issueDate'] = $event; recordMutation()">
                      </mat-form-field>
                    </div>
                  }
                }

                <!-- AWARDS / OTHER / CUSTOM TEXT SECTION -->
                @if (sec.sectionType !== 'SKILLS' && sec.sectionType !== 'EXPERIENCE' && sec.sectionType !== 'PROJECTS' && sec.sectionType !== 'EDUCATION' && sec.sectionType !== 'CERTIFICATIONS') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Items (one per line)</mat-label>
                    <textarea matInput rows="4" [ngModel]="asLines(sec.content['items'])" (ngModelChange)="setLines(sec.content, 'items', $event)"></textarea>
                  </mat-form-field>
                }
              </section>
            }

            <div class="rp-actions-row">
              <button mat-stroked-button type="button" (click)="addCustomSection()">
                <mat-icon>add_circle_outline</mat-icon> Add Custom Section
              </button>
            </div>
          </div>

          <!-- Live Split-Pane Template Preview -->
          <div class="preview-column">
            <div class="preview-sticky">
              <div class="preview-bar">
                <span>Live Document Preview</span>
                <small class="rp-muted">{{ selectedTemplate()?.name }} &middot; {{ langService.labelFor(draftLanguageCode) }}</small>
              </div>
              <app-resume-preview
                [contact]="draftContact"
                [fallbackTitle]="draftTitle"
                [professionalSummary]="draftSummary"
                [sections]="draftSections"
                [languageCode]="draftLanguageCode"
                [template]="selectedTemplate()">
              </app-resume-preview>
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
    .save-status {
      font-size: 0.82rem;
    }
    .eval-card {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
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
      margin-bottom: 12px;
    }
    .diff-pane {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
      font-size: 0.88rem;
      &.suggested {
        border-color: #3b82f6;
      }
    }
    .diff-label {
      font-size: 0.75rem;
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
      .split-layout {
        grid-template-columns: 1fr;
      }
    }
    .editor-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .editor-block {
      padding: 18px;
    }
    .template-select-wrap {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    .photo-editor-row {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 10px 14px;
      margin-bottom: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .avatar-preview-box-sm {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border: 1.5px solid #cbd5e1;
      flex-shrink: 0;
    }
    .avatar-img-sm {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .photo-editor-actions {
      flex: 1;
    }
    .block-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
      h3 {
        margin: 0;
        font-size: 1rem;
      }
    }
    .section-title-input {
      font-size: 1rem;
      font-weight: 700;
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 4px 8px;
      color: #0f172a;
      background: #f8fafc;
      min-width: 180px;
      &:focus {
        outline: none;
        border-color: #1e3a8a;
        background: #ffffff;
      }
    }
    .nested-item {
      padding: 12px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      margin-bottom: 12px;
    }
    .sub-input {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 10px;
      font-weight: 600;
      font-size: 0.86rem;
    }
    .bullets-editor {
      margin-bottom: 10px;
    }
    .bullet-row {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-bottom: 4px;
    }
    .bullet-input {
      flex: 1;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.88rem;
      background: #ffffff;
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
    this.resumeService.exportFile(current.id, format, current.activeVersionId).subscribe({
      next: (res) => {
        const fallback = this.getResumeFileName(format);
        const name = this.resumeService.triggerBlobDownload(res, fallback);
        this.toast.success(`Exported ${name}`);
      },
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

