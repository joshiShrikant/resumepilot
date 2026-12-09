import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { AutoApplyService } from '../core/services/auto-apply.service';
import { JobService } from '../core/services/job.service';
import { ResumeService } from '../core/services/resume.service';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { TemplateService } from '../core/services/template.service';
import { LanguageService } from '../core/services/language.service';
import { TokenStorageService } from '../core/services/token-storage.service';
import { ToastService } from '../core/services/toast.service';
import {
  AutoApplyApplication,
  AutoApplyProfile,
  AutoApplySummaryStats,
  ResumeTemplate,
  ScreeningQuestionAnswer,
  buildDownloadFilename,
} from '../core/models/api.models';
import { AtsScoreBadgeComponent } from '../shared/components/ats-score-badge/ats-score-badge.component';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-auto-apply',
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
    MatSlideToggleModule,
    MatTabsModule,
    MatProgressBarModule,
    MatPaginatorModule,
    MatTooltipModule,
    AtsScoreBadgeComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="rp-page auto-apply-page">
      <!-- Header & Pipeline Counters -->
      <div class="rp-page-header header-compact">
        <div>
          <h1>Auto-Apply Co-Pilot</h1>
          <p>Paste a job link to auto-scrape, tailor your CV &amp; cover letter, draft screening Q&amp;As, and auto-fill ATS forms before you click Submit.</p>
        </div>
        <div class="rp-actions-row">
          <button mat-stroked-button type="button" (click)="syncExtension()">
            <mat-icon>sync</mat-icon>
            <span>Sync Extension</span>
          </button>
          <button mat-flat-button color="primary" type="button" (click)="downloadExtension()">
            <mat-icon>extension</mat-icon>
            <span>Download Chrome Extension</span>
          </button>
        </div>
      </div>

      <div class="stats-strip">
        <div class="stat-pill">
          <span class="stat-num">{{ stats().total }}</span>
          <span class="stat-lbl">Total Packets</span>
        </div>
        <div class="stat-pill pill-ready">
          <span class="stat-num">{{ stats().readyToApply }}</span>
          <span class="stat-lbl">Ready to Apply</span>
        </div>
        <div class="stat-pill pill-review">
          <span class="stat-num">{{ stats().inReview }}</span>
          <span class="stat-lbl">In Browser Review</span>
        </div>
        <div class="stat-pill pill-applied">
          <span class="stat-num">{{ stats().applied }}</span>
          <span class="stat-lbl">Applied</span>
        </div>
        <div class="stat-pill pill-warn">
          <span class="stat-num">{{ stats().needsAction }}</span>
          <span class="stat-lbl">Needs Manual Action</span>
        </div>
      </div>

      <div class="rp-truth-banner" style="margin-bottom:14px;">
        <mat-icon>verified_user</mat-icon>
        <div>
          <strong>Co-Pilot Assisted Mode (~75–90% form auto-fill, 90%+ final completion):</strong>
          Runs inside your own Chrome browser across Greenhouse, Lever, Ashby, SmartRecruiters &amp; Workday. It attaches your tailored PDF, fills profile fields &amp; answers, and <strong>always pauses before Submit</strong> so you handle any CAPTCHA/OTP and verify every answer.
        </div>
      </div>

      @if (inspecting() || preparing() || loadingList()) {
        <mat-progress-bar mode="indeterminate" style="margin-bottom:12px;"></mat-progress-bar>
      }

      <mat-tab-group [selectedIndex]="activeTab()" (selectedIndexChange)="activeTab.set($event)" animationDuration="150ms">
        <!-- TAB 0: Launchpad + Active Review Desk -->
        <mat-tab label="Co-Pilot Launchpad">
          <div class="copilot-split">
            <!-- Left Pane: Step 1 & Step 2 -->
            <section class="rp-card launchpad-card">
              <div class="section-head">
                <h2>1. Job URL &amp; Packet Setup</h2>
                @if (detectedPlatform()) {
                  <span class="rp-chip chip-accent">{{ detectedPlatform() }}</span>
                }
              </div>

              <div class="url-row">
                <mat-form-field appearance="outline" style="flex:1;">
                  <mat-label>Job Posting URL or Direct Apply Link</mat-label>
                  <input
                    matInput
                    [(ngModel)]="formState.sourceUrl"
                    placeholder="https://boards.greenhouse.io/company/jobs/12345"
                    (keyup.enter)="inspectJobUrl()">
                </mat-form-field>
                <button
                  mat-flat-button
                  color="primary"
                  type="button"
                  (click)="inspectJobUrl()"
                  [disabled]="inspecting() || !formState.sourceUrl.trim()"
                  style="height:52px;">
                  <mat-icon>travel_explore</mat-icon>
                  <span>{{ inspecting() ? 'Inspecting...' : 'Inspect URL' }}</span>
                </button>
              </div>

              @if (scrapeStatus()) {
                <div
                  class="scrape-banner"
                  [class.blocked]="scrapeStatus() === 'BLOCKED' || scrapeStatus() === 'PARTIAL'"
                  [class.ok]="scrapeStatus() === 'SCRAPED' || scrapeStatus() === 'TAB_CAPTURED'">
                  <mat-icon>{{ scrapeStatus() === 'SCRAPED' || scrapeStatus() === 'TAB_CAPTURED' ? 'check_circle' : 'info' }}</mat-icon>
                  <div>
                    <strong>{{ scrapeStatus() }}</strong>: {{ scrapeMessage() }}
                    @if (coPilotSupportNote()) {
                      <div style="font-size:0.78rem;opacity:0.9;margin-top:2px;">{{ coPilotSupportNote() }}</div>
                    }
                  </div>
                </div>
              }

              <div class="rp-grid-2 compact-grid">
                <mat-form-field appearance="outline">
                  <mat-label>Company Name</mat-label>
                  <input matInput [(ngModel)]="formState.companyName" placeholder="e.g. Stripe">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Job Title</mat-label>
                  <input matInput [(ngModel)]="formState.jobTitle" placeholder="e.g. Senior Java Engineer">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Location</mat-label>
                  <input matInput [(ngModel)]="formState.jobLocation" placeholder="e.g. Berlin / Remote">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Apply Form URL</mat-label>
                  <input matInput [(ngModel)]="formState.applyUrl" placeholder="Auto-detected apply link">
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Job Description Text (auto-scraped when open, or paste manually)</mat-label>
                <textarea
                  matInput
                  rows="5"
                  [(ngModel)]="formState.descriptionText"
                  placeholder="Paste full JD text if the company career page blocks server fetch or requires login..."></textarea>
              </mat-form-field>

              <div class="rp-grid-2 compact-grid">
                <mat-form-field appearance="outline">
                  <mat-label>Resume Template</mat-label>
                  <mat-select [(ngModel)]="formState.templateId">
                    <mat-option [value]="null">Default Account Template</mat-option>
                    @for (tpl of templates(); track tpl.id) {
                      <mat-option [value]="tpl.id">{{ tpl.name }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Document Language</mat-label>
                  <mat-select [(ngModel)]="formState.targetLanguage">
                    @for (lang of langService.languages(); track lang.code) {
                      <mat-option [value]="lang.code">{{ lang.englishName }} ({{ lang.nativeName }})</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Known Screening Questions (optional, one per line)</mat-label>
                <textarea
                  matInput
                  rows="2"
                  [(ngModel)]="screeningQuestionsInput"
                  placeholder="Why do you want to work here?&#10;What is your notice period and visa status?"></textarea>
              </mat-form-field>

              <div class="toggles-bar">
                <mat-checkbox [(ngModel)]="formState.includeCoverLetter">Generate Cover Letter PDF</mat-checkbox>
                <mat-checkbox [(ngModel)]="formState.reuseExistingResume">Reuse existing tailored CV if present</mat-checkbox>
              </div>

              <div class="prepare-footer">
                <button mat-stroked-button type="button" (click)="resetForm()">Clear</button>
                <button
                  mat-flat-button
                  color="primary"
                  type="button"
                  (click)="preparePacket()"
                  [disabled]="preparing()">
                  <mat-icon>auto_awesome</mat-icon>
                  <span>{{ preparing() ? 'Tailoring & Preparing Packet...' : '2. Prepare Auto-Apply Packet' }}</span>
                </button>
              </div>
            </section>

            <!-- Right Pane: Co-Pilot Review & Launch Desk -->
            <section class="rp-card review-card">
              @if (!activeApp()) {
                <div class="onboarding-box">
                  <mat-icon class="hero-icon">rocket_launch</mat-icon>
                  <h2>Ready to Launch Auto-Apply Co-Pilot</h2>
                  <p class="rp-muted">
                    Inspect a job URL on the left (or open any saved job from <strong>Job Applications</strong>) and click <strong>Prepare Auto-Apply Packet</strong>.
                  </p>
                  <ol class="steps-list">
                    <li><strong>Auto-Scrape &amp; Detect ATS:</strong> Extracts JD &amp; apply URL from Greenhouse, Lever, Ashby, SmartRecruiters, Workday, or custom pages.</li>
                    <li><strong>Auto-Tailor Packet:</strong> Generates truthful tailored Resume PDF + Cover Letter PDF from your Master Resume.</li>
                    <li><strong>Fill in Your Real Browser:</strong> Click <strong>Open Apply Form</strong>, run the Chrome Co-Pilot extension to auto-fill &amp; attach PDFs, solve any CAPTCHA/OTP, and click <strong>Submit</strong>.</li>
                  </ol>
                </div>
              } @else {
                <div class="section-head">
                  <div>
                    <h2 style="margin:0;">{{ activeApp()!.companyName }} — {{ activeApp()!.jobTitle }}</h2>
                    <div class="rp-muted" style="font-size:0.8rem;margin-top:2px;">
                      ATS: <strong>{{ activeApp()!.atsPlatform }}</strong> &middot;
                      Status: <strong>{{ activeApp()!.status }}</strong>
                      @if (activeApp()!.fieldsDetectedCount > 0) {
                        &middot; Filled {{ activeApp()!.fieldsFilledCount }}/{{ activeApp()!.fieldsDetectedCount }} fields
                      }
                    </div>
                  </div>
                  @if (activeApp()!.estimatedAtsScore != null) {
                    <app-ats-score-badge [score]="activeApp()!.estimatedAtsScore!"></app-ats-score-badge>
                  }
                </div>

                <!-- Action Launch Strip -->
                <div class="launch-strip">
                  <button mat-flat-button color="primary" type="button" (click)="openApplyFormInBrowser(activeApp()!)">
                    <mat-icon>open_in_new</mat-icon>
                    <span>Open Apply Form &amp; Launch Co-Pilot</span>
                  </button>
                  <button
                    mat-flat-button
                    style="background:#16a34a;color:#fff;"
                    type="button"
                    (click)="setAppStatus(activeApp()!.id, 'APPLIED')">
                    <mat-icon>check_circle</mat-icon>
                    <span>Mark Applied</span>
                  </button>
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="setAppStatus(activeApp()!.id, 'NEEDS_MANUAL_ACTION')">
                    <mat-icon>flag</mat-icon>
                    <span>Needs Action</span>
                  </button>
                </div>

                <!-- Prepared Documents -->
                @if (activeApp()!.fillPayload?.documents; as docs) {
                  <div class="sub-panel">
                    <h3>Tailored Documents Ready for Upload</h3>
                    <div class="doc-row">
                      <div>
                        <strong>Resume:</strong> {{ docs.resumeFilename || 'Tailored Resume' }}
                      </div>
                      <div class="rp-actions-row">
                        @if (docs.resumeId) {
                          <a mat-button [routerLink]="['/editor', docs.resumeId]">Edit CV</a>
                          <button mat-stroked-button type="button" (click)="downloadResume(docs.resumeId!, 'pdf', activeApp()!)">
                            <mat-icon>picture_as_pdf</mat-icon> PDF
                          </button>
                          <button mat-stroked-button type="button" (click)="downloadResume(docs.resumeId!, 'docx', activeApp()!)">
                            <mat-icon>description</mat-icon> DOCX
                          </button>
                        }
                      </div>
                    </div>
                    @if (docs.coverLetterId) {
                      <div class="doc-row">
                        <div>
                          <strong>Cover Letter:</strong> {{ docs.coverLetterFilename || 'Cover Letter' }}
                        </div>
                        <div class="rp-actions-row">
                          <a mat-button [routerLink]="['/cover-letters', docs.coverLetterId]">Edit Letter</a>
                          <button mat-stroked-button type="button" (click)="downloadCover(docs.coverLetterId!, 'pdf', activeApp()!)">
                            <mat-icon>picture_as_pdf</mat-icon> PDF
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                }

                <!-- 1-Click Copy Quick Fill Matrix -->
                @if (activeApp()!.fillPayload?.candidate; as cand) {
                  <div class="sub-panel">
                    <div class="section-head" style="margin-bottom:6px;">
                      <h3 style="margin:0;">Quick-Fill Candidate Fields (1-Click Copy Fallback)</h3>
                    </div>
                    <div class="copy-grid">
                      @for (entry of quickCopyEntries(cand); track entry.label) {
                        @if (entry.value) {
                          <div class="copy-chip" (click)="copyText(entry.label, entry.value)" matTooltip="Click to copy">
                            <span class="copy-lbl">{{ entry.label }}:</span>
                            <span class="copy-val">{{ entry.value }}</span>
                            <mat-icon>content_copy</mat-icon>
                          </div>
                        }
                      }
                    </div>
                  </div>
                }

                <!-- AI Screening Questions Drafter -->
                <div class="sub-panel">
                  <h3>AI Screening Questions Assistant</h3>
                  <div class="url-row" style="margin-bottom:8px;">
                    <mat-form-field appearance="outline" style="flex:1;">
                      <mat-label>Paste an employer application question to draft an answer</mat-label>
                      <input
                        matInput
                        [(ngModel)]="newQuestionInput"
                        placeholder="e.g. Describe a distributed backend system you architected..."
                        (keyup.enter)="draftExtraQuestion()">
                    </mat-form-field>
                    <button
                      mat-stroked-button
                      color="primary"
                      type="button"
                      (click)="draftExtraQuestion()"
                      [disabled]="answering() || !newQuestionInput.trim()"
                      style="height:52px;">
                      <mat-icon>psychology</mat-icon>
                      <span>{{ answering() ? 'Drafting...' : 'Draft AI Answer' }}</span>
                    </button>
                  </div>

                  @if (editableQa().length > 0) {
                    <div class="qa-list">
                      @for (qa of editableQa(); track qa.question; let i = $index) {
                        <div class="qa-item">
                          <div class="qa-head">
                            <strong>{{ qa.question }}</strong>
                            <div class="rp-actions-row">
                              <span
                                class="rp-chip"
                                [class.chip-match]="qa.confidence === 'HIGH'"
                                [class.chip-partial]="qa.confidence !== 'HIGH'">
                                {{ qa.confidence }} &middot; {{ qa.sourceBasis }}
                              </span>
                              <button mat-icon-button type="button" (click)="copyText('Answer', qa.answer)" matTooltip="Copy answer">
                                <mat-icon>content_copy</mat-icon>
                              </button>
                            </div>
                          </div>
                          <textarea
                            class="qa-textarea"
                            rows="2"
                            [(ngModel)]="qa.answer"></textarea>
                        </div>
                      }
                    </div>
                    <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                      <button mat-stroked-button color="primary" type="button" (click)="saveEditedQa()" [disabled]="answering()">
                        <mat-icon>save</mat-icon> Save Reviewed Answers
                      </button>
                    </div>
                  }
                </div>

                <!-- Application Notes -->
                <div class="notes-bar">
                  <mat-form-field appearance="outline" style="flex:1;">
                    <mat-label>Co-Pilot Review / Submission Notes</mat-label>
                    <input matInput [(ngModel)]="notesInput" placeholder="e.g. Solved Workday login + uploaded CV manually">
                  </mat-form-field>
                  <button mat-stroked-button type="button" (click)="saveNotes()" style="height:52px;">Save Note</button>
                </div>
              }
            </section>
          </div>
        </mat-tab>

        <!-- TAB 1: Queue & Tracker -->
        <mat-tab [label]="'Application Tracker (' + totalElements() + ')'">
          <div class="rp-card" style="margin-top:14px;">
            <div class="filters-bar">
              <mat-form-field appearance="outline" style="flex:1;min-width:220px;">
                <mat-label>Search company, job title, or ATS platform</mat-label>
                <input matInput [(ngModel)]="searchQuery" (keyup.enter)="loadApplications(0)">
                <button mat-icon-button matSuffix type="button" (click)="loadApplications(0)">
                  <mat-icon>search</mat-icon>
                </button>
              </mat-form-field>

              <mat-form-field appearance="outline" style="width:220px;">
                <mat-label>Co-Pilot Status</mat-label>
                <mat-select [(ngModel)]="statusFilter" (selectionChange)="loadApplications(0)">
                  <mat-option value="">All Statuses</mat-option>
                  <mat-option value="READY_TO_APPLY">Ready to Apply</mat-option>
                  <mat-option value="IN_BROWSER_REVIEW">In Browser Review</mat-option>
                  <mat-option value="APPLIED">Applied</mat-option>
                  <mat-option value="NEEDS_MANUAL_ACTION">Needs Manual Action</mat-option>
                  <mat-option value="FAILED">Failed</mat-option>
                </mat-select>
              </mat-form-field>
            </div>

            @if (applications().length === 0) {
              <app-empty-state
                icon="rocket_launch"
                title="No Auto-Apply packets prepared yet"
                description="Paste a job URL on the Co-Pilot Launchpad tab to scrape the JD, tailor your CV + cover letter, and generate auto-fill data."
                actionLabel="Go to Launchpad"
                (action)="activeTab.set(0)">
              </app-empty-state>
            } @else {
              <div class="tracker-list">
                @for (item of applications(); track item.id) {
                  <article class="tracker-row">
                    <div class="tracker-info">
                      <div class="tracker-top">
                        <strong>{{ item.companyName }} — {{ item.jobTitle }}</strong>
                        <span class="rp-chip chip-accent">{{ item.atsPlatform }}</span>
                        <span
                          class="rp-chip"
                          [class.chip-match]="item.status === 'APPLIED'"
                          [class.chip-partial]="item.status === 'IN_BROWSER_REVIEW' || item.status === 'NEEDS_MANUAL_ACTION'">
                          {{ item.status }}
                        </span>
                        @if (item.estimatedAtsScore != null) {
                          <app-ats-score-badge [score]="item.estimatedAtsScore"></app-ats-score-badge>
                        }
                      </div>
                      <div class="rp-muted" style="font-size:0.82rem;margin-top:4px;">
                        @if (item.jobLocation) { {{ item.jobLocation }} &middot; }
                        Scrape: {{ item.scrapeStatus }} &middot;
                        @if (item.fieldsDetectedCount > 0) {
                          Auto-filled {{ item.fieldsFilledCount }}/{{ item.fieldsDetectedCount }} fields &middot;
                        }
                        @if (item.appliedAt) {
                          Applied {{ item.appliedAt | date:'medium' }}
                        } @else {
                          Updated {{ item.updatedAt | date:'medium' }}
                        }
                      </div>
                    </div>

                    <div class="rp-actions-row">
                      <button mat-stroked-button type="button" (click)="selectIntoLaunchpad(item)">
                        <mat-icon>tune</mat-icon> Review Packet
                      </button>
                      <button mat-stroked-button type="button" (click)="openApplyFormInBrowser(item)">
                        <mat-icon>open_in_new</mat-icon> Open Form
                      </button>
                      @if (item.status !== 'APPLIED') {
                        <button mat-flat-button color="primary" type="button" (click)="setAppStatus(item.id, 'APPLIED')">
                          <mat-icon>check</mat-icon> Applied
                        </button>
                      }
                      <button mat-icon-button color="warn" type="button" (click)="deleteApp(item)" matTooltip="Delete">
                        <mat-icon>delete_outline</mat-icon>
                      </button>
                    </div>
                  </article>
                }
              </div>

              <mat-paginator
                [length]="totalElements()"
                [pageSize]="pageSize"
                [pageIndex]="pageIndex()"
                (page)="onPage($event)">
              </mat-paginator>
            }
          </div>
        </mat-tab>

        <!-- TAB 2: Applicant Auto-Fill Defaults -->
        <mat-tab label="Applicant Auto-Fill Defaults">
          <section class="rp-card" style="margin-top:14px;">
            <div class="section-head">
              <div>
                <h2>Reusable Candidate Application Defaults</h2>
                <p class="rp-muted" style="margin:2px 0 0;font-size:0.85rem;">
                  Saved once here so Co-Pilot fills sponsorship, notice period, salary expectations, and location truthfully without guessing.
                </p>
              </div>
              <button mat-flat-button color="primary" type="button" (click)="saveProfileDefaults()" [disabled]="savingProfile()">
                <mat-icon>save</mat-icon>
                <span>{{ savingProfile() ? 'Saving...' : 'Save Defaults' }}</span>
              </button>
            </div>

            <div class="rp-grid-3 compact-grid">
              <mat-form-field appearance="outline">
                <mat-label>Work Authorization</mat-label>
                <input matInput [(ngModel)]="profileState.workAuthorization" placeholder="e.g. Authorized in EU / US Citizen">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Notice Period / Availability</mat-label>
                <input matInput [(ngModel)]="profileState.noticePeriod" placeholder="e.g. Immediate / 1 month / 2 weeks">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Salary Expectation</mat-label>
                <input matInput [(ngModel)]="profileState.salaryExpectation" placeholder="e.g. 95,000 EUR / Negotiable">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Years of Experience</mat-label>
                <input matInput [(ngModel)]="profileState.yearsExperience" placeholder="e.g. 6+">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Current Company</mat-label>
                <input matInput [(ngModel)]="profileState.currentCompany">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Current Job Title</mat-label>
                <input matInput [(ngModel)]="profileState.currentTitle">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>City</mat-label>
                <input matInput [(ngModel)]="profileState.city">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Country</mat-label>
                <input matInput [(ngModel)]="profileState.country">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Remote Preference</mat-label>
                <input matInput [(ngModel)]="profileState.remotePreference" placeholder="Remote / Hybrid / On-site">
              </mat-form-field>
            </div>

            <div class="toggles-bar" style="margin:6px 0 14px;">
              <mat-slide-toggle [(ngModel)]="profileState.requiresSponsorship">Requires Visa Sponsorship</mat-slide-toggle>
              <mat-slide-toggle [(ngModel)]="profileState.willingToRelocate">Willing to Relocate</mat-slide-toggle>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Default Note to Hiring Manager (Additional Information field fallback)</mat-label>
              <textarea matInput rows="2" [(ngModel)]="profileState.defaultCoverNote"></textarea>
            </mat-form-field>

            <div class="section-head" style="margin-top:12px;">
              <h3 style="margin:0;">Saved Custom Question Answers</h3>
              <button mat-stroked-button type="button" (click)="addProfileQaPair()">
                <mat-icon>add</mat-icon> Add Q&amp;A Rule
              </button>
            </div>

            @for (pair of profileState.customQaPairs; track $index; let i = $index) {
              <div class="qa-pair-row">
                <mat-form-field appearance="outline" style="flex:1;">
                  <mat-label>Question Keyword / Text</mat-label>
                  <input matInput [(ngModel)]="pair.question" placeholder="e.g. German proficiency level">
                </mat-form-field>
                <mat-form-field appearance="outline" style="flex:1;">
                  <mat-label>Prepared Answer</mat-label>
                  <input matInput [(ngModel)]="pair.answer" placeholder="e.g. B1 Intermediate, actively studying B2">
                </mat-form-field>
                <button mat-icon-button color="warn" type="button" (click)="profileState.customQaPairs.splice(i, 1)">
                  <mat-icon>delete</mat-icon>
                </button>
              </div>
            }
          </section>
        </mat-tab>

        <!-- TAB 3: Chrome Co-Pilot Extension Setup -->
        <mat-tab label="Chrome Co-Pilot Setup">
          <section class="rp-card" style="margin-top:14px;">
            <div class="section-head">
              <div>
                <h2>Install Browser Co-Pilot Extension (Chrome / Edge / Brave)</h2>
                <p class="rp-muted" style="margin:2px 0 0;font-size:0.86rem;">
                  Auto-filling forms and uploading PDF files on external websites (Greenhouse, Lever, Workday, Ashby) requires our lightweight Chrome Extension running in your own signed-in browser.
                </p>
              </div>
            </div>

            <div class="ext-steps-grid">
              <div class="ext-step-card">
                <div class="step-num">1</div>
                <h3>Download &amp; Unzip</h3>
                <p class="rp-muted">Download the packaged extension ZIP directly from ResumePilot and extract the folder on your computer.</p>
                <button mat-flat-button color="primary" type="button" (click)="downloadExtension()">
                  <mat-icon>download</mat-icon> Download Extension ZIP
                </button>
              </div>

              <div class="ext-step-card">
                <div class="step-num">2</div>
                <h3>Load in Chrome</h3>
                <p class="rp-muted">
                  Open <code>chrome://extensions</code> → enable <strong>Developer mode</strong> → click <strong>Load unpacked</strong> → select the extracted folder.
                </p>
              </div>

              <div class="ext-step-card">
                <div class="step-num">3</div>
                <h3>Sync Active Session</h3>
                <p class="rp-muted">Click below once after loading the extension so it securely authenticates with your ResumePilot backend.</p>
                <button mat-stroked-button color="primary" type="button" (click)="syncExtension()">
                  <mat-icon>sync</mat-icon> Sync Active Session
                </button>
              </div>
            </div>

            <div class="token-fallback-box">
              <div style="font-size:0.85rem;font-weight:600;margin-bottom:4px;">Manual Token Fallback (if auto-sync is blocked)</div>
              <div style="display:flex;gap:8px;align-items:center;">
                <input
                  type="password"
                  readonly
                  [value]="currentToken()"
                  class="token-readonly-input"
                  aria-label="Session token">
                <button mat-stroked-button type="button" (click)="copyText('Access Token', currentToken())">
                  <mat-icon>content_copy</mat-icon> Copy Token
                </button>
              </div>
            </div>
          </section>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .auto-apply-page {
      padding-top: 16px;
      padding-bottom: 24px;
    }
    .header-compact {
      margin-bottom: 14px;
    }
    .stats-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat-pill {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      .stat-num {
        font-size: 1.35rem;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.1;
      }
      .stat-lbl {
        font-size: 0.76rem;
        color: #64748b;
        margin-top: 2px;
      }
      &.pill-ready { border-left: 4px solid #1e3a8a; }
      &.pill-review { border-left: 4px solid #0284c7; }
      &.pill-applied { border-left: 4px solid #16a34a; }
      &.pill-warn { border-left: 4px solid #d97706; }
    }
    .copilot-split {
      display: grid;
      grid-template-columns: 1fr 1.08fr;
      gap: 16px;
      margin-top: 14px;
      align-items: start;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
      h2 {
        margin: 0;
        font-size: 1.05rem;
      }
    }
    .url-row {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .scrape-banner {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 0.84rem;
      margin-bottom: 12px;
      background: #f1f5f9;
      &.ok {
        background: #dcfce7;
        color: #166534;
        border: 1px solid #bbf7d0;
      }
      &.blocked {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fde68a;
      }
    }
    .compact-grid {
      gap: 10px;
    }
    .full-width {
      width: 100%;
    }
    .toggles-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      margin-bottom: 12px;
    }
    .prepare-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .onboarding-box {
      text-align: left;
      padding: 12px 4px;
      h2 {
        margin: 8px 0;
        font-size: 1.15rem;
      }
    }
    .hero-icon {
      font-size: 36px;
      width: 36px;
      height: 36px;
      color: #1e3a8a;
    }
    .steps-list {
      padding-left: 18px;
      margin: 12px 0 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 0.88rem;
      color: #334155;
    }
    .launch-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .sub-panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      h3 {
        margin: 0 0 8px;
        font-size: 0.92rem;
      }
    }
    .doc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 6px 0;
      border-top: 1px solid #e2e8f0;
      font-size: 0.85rem;
      &:first-of-type {
        border-top: none;
      }
    }
    .copy-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .copy-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      font-size: 0.8rem;
      cursor: pointer;
      max-width: 100%;
      &:hover {
        border-color: #1e3a8a;
        background: #eff6ff;
      }
      .copy-lbl {
        color: #64748b;
        font-weight: 600;
      }
      .copy-val {
        color: #0f172a;
        max-width: 180px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
        color: #475569;
      }
    }
    .qa-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .qa-item {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px;
    }
    .qa-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 0.86rem;
    }
    .qa-textarea {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px;
      font-family: inherit;
      font-size: 0.85rem;
      resize: vertical;
    }
    .notes-bar {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .filters-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin-bottom: 8px;
    }
    .tracker-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 12px;
    }
    .tracker-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 14px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: #f8fafc;
    }
    .tracker-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .qa-pair-row {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .ext-steps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 14px;
      margin: 14px 0;
    }
    .ext-step-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      h3 {
        margin: 8px 0 4px;
        font-size: 0.98rem;
      }
      p {
        font-size: 0.84rem;
        margin: 0 0 12px;
      }
    }
    .step-num {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #1e3a8a;
      color: #ffffff;
      font-weight: 700;
      font-size: 0.82rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .token-fallback-box {
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      margin-top: 10px;
    }
    .token-readonly-input {
      flex: 1;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      font-family: monospace;
      font-size: 0.82rem;
    }
    @media (max-width: 1024px) {
      .copilot-split {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class AutoApplyComponent implements OnInit {
  private readonly autoApplyService = inject(AutoApplyService);
  private readonly jobService = inject(JobService);
  private readonly resumeService = inject(ResumeService);
  private readonly coverLetterService = inject(CoverLetterService);
  private readonly templateService = inject(TemplateService);
  readonly langService = inject(LanguageService);
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);

  readonly activeTab = signal(0);
  readonly inspecting = signal(false);
  readonly preparing = signal(false);
  readonly answering = signal(false);
  readonly savingProfile = signal(false);
  readonly loadingList = signal(true);

  readonly templates = signal<ResumeTemplate[]>([]);
  readonly applications = signal<AutoApplyApplication[]>([]);
  readonly totalElements = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = 10;
  readonly stats = signal<AutoApplySummaryStats>({
    total: 0,
    readyToApply: 0,
    inReview: 0,
    applied: 0,
    needsAction: 0,
  });

  readonly activeApp = signal<AutoApplyApplication | null>(null);
  readonly editableQa = signal<ScreeningQuestionAnswer[]>([]);
  readonly detectedPlatform = signal('');
  readonly scrapeStatus = signal('');
  readonly scrapeMessage = signal('');
  readonly coPilotSupportNote = signal('');

  searchQuery = '';
  statusFilter = '';
  screeningQuestionsInput = '';
  newQuestionInput = '';
  notesInput = '';

  formState = {
    jobDescriptionId: null as number | null,
    sourceUrl: '',
    applyUrl: '',
    companyName: '',
    jobTitle: '',
    jobLocation: '',
    employmentType: '',
    descriptionText: '',
    templateId: null as number | null,
    targetLanguage: 'en',
    includeCoverLetter: true,
    reuseExistingResume: true,
  };

  profileState: AutoApplyProfile = {
    workAuthorization: '',
    requiresSponsorship: false,
    noticePeriod: '1 month',
    salaryExpectation: '',
    willingToRelocate: true,
    remotePreference: 'Hybrid / Remote',
    yearsExperience: '',
    currentCompany: '',
    currentTitle: '',
    city: '',
    country: '',
    defaultCoverNote: '',
    customQaPairs: [],
  };

  ngOnInit(): void {
    this.langService.loadLanguages().subscribe();
    this.templateService.list().subscribe({ next: (list) => this.templates.set(list) });
    this.autoApplyService.getProfile().subscribe({
      next: (p) => {
        this.profileState = {
          ...p,
          customQaPairs: Array.isArray(p.customQaPairs) ? [...p.customQaPairs] : [],
        };
      },
    });
    this.loadApplications(0);

    const jobIdParam = Number(this.route.snapshot.queryParamMap.get('jobId'));
    if (jobIdParam > 0) {
      this.jobService.getById(jobIdParam).subscribe({
        next: (job) => {
          this.formState.jobDescriptionId = job.id;
          this.formState.sourceUrl = job.jobUrl || `https://careers.example.com/jobs/${job.id}`;
          this.formState.applyUrl = job.jobUrl || '';
          this.formState.companyName = job.companyName;
          this.formState.jobTitle = job.jobTitle;
          this.formState.jobLocation = job.jobLocation || '';
          this.formState.employmentType = job.employmentType || '';
          this.formState.descriptionText = job.descriptionText || '';
          this.scrapeStatus.set('LOADED_FROM_JOB');
          this.scrapeMessage.set(`Loaded saved job "${job.jobTitle}" at ${job.companyName}.`);
        },
      });
    }
  }

  inspectJobUrl(): void {
    const url = this.formState.sourceUrl.trim();
    if (!url) return;
    this.inspecting.set(true);
    this.autoApplyService.inspectUrl(url).subscribe({
      next: (res) => {
        this.inspecting.set(false);
        this.detectedPlatform.set(res.atsPlatform);
        this.scrapeStatus.set(res.scrapeStatus);
        this.scrapeMessage.set(res.scrapeMessage);
        this.coPilotSupportNote.set(res.coPilotSupportNote);

        this.formState.jobDescriptionId = null;
        this.formState.sourceUrl = res.sourceUrl;
        this.formState.applyUrl = res.applyUrl || res.sourceUrl;
        if (res.companyName) this.formState.companyName = res.companyName;
        if (res.jobTitle) this.formState.jobTitle = res.jobTitle;
        if (res.jobLocation) this.formState.jobLocation = res.jobLocation;
        if (res.employmentType) this.formState.employmentType = res.employmentType;
        if (res.descriptionText) this.formState.descriptionText = res.descriptionText;
        if (res.detectedQuestions && res.detectedQuestions.length > 0) {
          this.screeningQuestionsInput = res.detectedQuestions.join('\n');
        }
        this.toast.info(`URL inspected (${res.atsPlatform})`);
      },
      error: () => this.inspecting.set(false),
    });
  }

  preparePacket(): void {
    if (!this.formState.sourceUrl.trim()) {
      this.toast.error('Please enter a Job Posting URL or Apply link.');
      return;
    }
    if (!this.formState.jobDescriptionId && (!this.formState.companyName.trim() || !this.formState.jobTitle.trim())) {
      this.toast.error('Company name and Job title are required (inspect URL or fill them manually).');
      return;
    }
    if (!this.formState.jobDescriptionId && this.formState.descriptionText.trim().length < 30) {
      this.toast.error('Please provide job description text (at least 30 characters).');
      return;
    }

    const questions = this.screeningQuestionsInput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    this.preparing.set(true);
    this.autoApplyService
      .prepare({
        jobDescriptionId: this.formState.jobDescriptionId,
        sourceUrl: this.formState.sourceUrl.trim(),
        applyUrl: (this.formState.applyUrl || this.formState.sourceUrl).trim(),
        companyName: this.formState.companyName.trim(),
        jobTitle: this.formState.jobTitle.trim(),
        jobLocation: this.formState.jobLocation.trim(),
        employmentType: this.formState.employmentType.trim(),
        descriptionText: this.formState.descriptionText.trim(),
        scrapeStatus: this.scrapeStatus() || 'MANUAL_PASTE',
        scrapeMessage: this.scrapeMessage(),
        templateId: this.formState.templateId,
        targetLanguage: this.formState.targetLanguage,
        includeCoverLetter: this.formState.includeCoverLetter,
        reuseExistingResume: this.formState.reuseExistingResume,
        screeningQuestions: questions,
      })
      .subscribe({
        next: (app) => {
          this.preparing.set(false);
          this.setActiveApplication(app);
          this.loadApplications(0);
          this.toast.success(`Co-Pilot packet ready for ${app.companyName}!`);
        },
        error: () => this.preparing.set(false),
      });
  }

  selectIntoLaunchpad(item: AutoApplyApplication): void {
    this.setActiveApplication(item);
    this.activeTab.set(0);
  }

  openApplyFormInBrowser(item: AutoApplyApplication): void {
    const targetUrl = item.applyUrl || item.sourceUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener');
    }
    if (item.status === 'READY_TO_APPLY') {
      this.setAppStatus(item.id, 'IN_BROWSER_REVIEW');
    }
  }

  draftExtraQuestion(): void {
    const app = this.activeApp();
    const q = this.newQuestionInput.trim();
    if (!app || !q) return;
    this.answering.set(true);
    this.autoApplyService.answerQuestions(app.id, [q], this.editableQa()).subscribe({
      next: (updated) => {
        this.answering.set(false);
        this.newQuestionInput = '';
        this.setActiveApplication(updated);
        this.toast.success('AI drafted answer grounded in your Master Resume');
      },
      error: () => this.answering.set(false),
    });
  }

  saveEditedQa(): void {
    const app = this.activeApp();
    if (!app) return;
    this.answering.set(true);
    this.autoApplyService.answerQuestions(app.id, [], this.editableQa()).subscribe({
      next: (updated) => {
        this.answering.set(false);
        this.setActiveApplication(updated);
        this.toast.success('Reviewed answers saved');
      },
      error: () => this.answering.set(false),
    });
  }

  setAppStatus(id: number, status: string): void {
    this.autoApplyService.updateStatus(id, status).subscribe({
      next: (updated) => {
        if (this.activeApp()?.id === updated.id) {
          this.setActiveApplication(updated);
        }
        this.loadApplications(this.pageIndex());
        this.toast.success(`Updated status to ${updated.status}`);
      },
    });
  }

  saveNotes(): void {
    const app = this.activeApp();
    if (!app) return;
    this.autoApplyService.updateStatus(app.id, app.status, { notes: this.notesInput }).subscribe({
      next: (updated) => {
        this.setActiveApplication(updated);
        this.toast.success('Notes saved');
      },
    });
  }

  deleteApp(item: AutoApplyApplication): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Auto-Apply Entry?',
        message: `Remove "${item.jobTitle}" at ${item.companyName} from Auto-Apply tracker? Your saved Master/Tailored resumes stay intact.`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.autoApplyService.delete(item.id).subscribe({
          next: () => {
            if (this.activeApp()?.id === item.id) {
              this.activeApp.set(null);
            }
            this.loadApplications(this.pageIndex());
            this.toast.success('Entry deleted');
          },
        });
      }
    });
  }

  saveProfileDefaults(): void {
    this.savingProfile.set(true);
    this.autoApplyService.updateProfile(this.profileState).subscribe({
      next: (saved) => {
        this.savingProfile.set(false);
        this.profileState = {
          ...saved,
          customQaPairs: Array.isArray(saved.customQaPairs) ? [...saved.customQaPairs] : [],
        };
        this.toast.success('Auto-Apply defaults saved');
      },
      error: () => this.savingProfile.set(false),
    });
  }

  addProfileQaPair(): void {
    this.profileState.customQaPairs.push({ question: '', answer: '' });
  }

  loadApplications(page: number): void {
    this.loadingList.set(true);
    this.pageIndex.set(page);
    this.autoApplyService.list(this.searchQuery, this.statusFilter, page, this.pageSize).subscribe({
      next: (res) => {
        this.applications.set(res.items);
        this.totalElements.set(res.totalElements);
        this.stats.set(res.stats);
        this.loadingList.set(false);
      },
      error: () => this.loadingList.set(false),
    });
  }

  onPage(event: PageEvent): void {
    this.loadApplications(event.pageIndex);
  }

  downloadResume(resumeId: number, format: 'pdf' | 'docx', app: AutoApplyApplication): void {
    this.resumeService.exportFile(resumeId, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename(app.fillPayload?.candidate?.fullName, app.companyName || app.jobTitle, format);
        const saved = this.resumeService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${saved}`);
      },
    });
  }

  downloadCover(coverLetterId: number, format: 'pdf' | 'docx', app: AutoApplyApplication): void {
    this.coverLetterService.exportFile(coverLetterId, format).subscribe({
      next: (res) => {
        const fallback = buildDownloadFilename(app.fillPayload?.candidate?.fullName, `${app.companyName}_cover`, format);
        const saved = this.coverLetterService.triggerBlobDownload(res, fallback);
        this.toast.success(`Downloaded ${saved}`);
      },
    });
  }

  downloadExtension(): void {
    this.autoApplyService.downloadExtensionZip().subscribe({
      next: (res) => {
        const saved = this.resumeService.triggerBlobDownload(res, 'ResumePilot-CoPilot-Extension.zip');
        this.toast.success(`Downloaded ${saved}`);
      },
    });
  }

  syncExtension(): void {
    const token = this.tokenStorage.getAccessToken();
    const user = this.tokenStorage.getUser();
    if (!token) {
      this.toast.error('Please log in first to sync session.');
      return;
    }
    window.postMessage(
      {
        type: 'RESUMEPILOT_EXTENSION_SYNC',
        apiBase: window.location.origin,
        accessToken: token,
        userEmail: user?.email || '',
      },
      window.location.origin
    );
    this.toast.success('Sent active session to Chrome Co-Pilot Extension (if installed).');
  }

  currentToken(): string {
    return this.tokenStorage.getAccessToken() || '';
  }

  copyText(label: string, value: string): void {
    if (!value) return;
    navigator.clipboard?.writeText(value).then(
      () => this.toast.success(`Copied ${label}`),
      () => this.toast.info(`Copy ${label}: ${value}`)
    );
  }

  quickCopyEntries(cand: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    linkedinUrl: string;
    githubUrl: string;
    portfolioUrl: string;
    location: string;
    workAuthorization: string;
    noticePeriod: string;
    salaryExpectation: string;
    currentCompany: string;
  }): { label: string; value: string }[] {
    return [
      { label: 'First Name', value: cand.firstName },
      { label: 'Last Name', value: cand.lastName },
      { label: 'Email', value: cand.email },
      { label: 'Phone', value: cand.phone },
      { label: 'Location', value: cand.location },
      { label: 'LinkedIn', value: cand.linkedinUrl },
      { label: 'GitHub', value: cand.githubUrl },
      { label: 'Portfolio', value: cand.portfolioUrl },
      { label: 'Current Company', value: cand.currentCompany },
      { label: 'Work Auth', value: cand.workAuthorization },
      { label: 'Notice Period', value: cand.noticePeriod },
      { label: 'Salary', value: cand.salaryExpectation },
    ];
  }

  resetForm(): void {
    this.formState = {
      jobDescriptionId: null,
      sourceUrl: '',
      applyUrl: '',
      companyName: '',
      jobTitle: '',
      jobLocation: '',
      employmentType: '',
      descriptionText: '',
      templateId: null,
      targetLanguage: 'en',
      includeCoverLetter: true,
      reuseExistingResume: true,
    };
    this.screeningQuestionsInput = '';
    this.detectedPlatform.set('');
    this.scrapeStatus.set('');
    this.scrapeMessage.set('');
    this.coPilotSupportNote.set('');
  }

  private setActiveApplication(app: AutoApplyApplication): void {
    this.activeApp.set(app);
    this.editableQa.set((app.screeningQa || []).map((q) => ({ ...q })));
    this.notesInput = app.notes || '';
  }
}
