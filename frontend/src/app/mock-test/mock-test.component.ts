import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MockTestService } from '../core/services/mock-test.service';
import { JobService } from '../core/services/job.service';
import { ToastService } from '../core/services/toast.service';
import {
  JobDescription,
  MockTestDetail,
  MockTestQuestion,
  MockTestSummary,
} from '../core/models/api.models';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../shared/components/empty-state/empty-state.component';

const POPULAR_SKILLS = [
  'Java',
  'Spring Boot',
  'Angular',
  'React',
  'SQL',
  'AWS',
  'TypeScript',
  'JavaScript',
  'Python',
  'Node.js',
  'Docker',
  'Kubernetes',
  'PostgreSQL',
  'Microservices',
  'System Design',
  'REST API',
];

@Component({
  selector: 'app-mock-test',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatProgressBarModule,
    MatPaginatorModule,
    MatTooltipModule,
    EmptyStateComponent,
  ],
  template: `
    <div class="rp-page mock-test-page">
      <!-- Setup and history -->
      @if (!activeTest()) {
        <div class="rp-page-header header-compact">
          <div>
            <h1>AI Technical Mock Test Studio</h1>
            <p>Generate fresh AI-powered assessments (10–50 questions + live coding tasks) tailored to your target job position, skills, and difficulty level.</p>
          </div>
        </div>

        <!-- Lifetime Stats Strip -->
        <div class="stats-strip">
          <div class="stat-pill">
            <span class="stat-num">{{ totalTestsStat() }}</span>
            <span class="stat-lbl">Mock Tests Created</span>
          </div>
          <div class="stat-pill pill-done">
            <span class="stat-num">{{ completedTestsStat() }}</span>
            <span class="stat-lbl">Completed</span>
          </div>
          <div class="stat-pill pill-avg">
            <span class="stat-num">{{ averageScoreStat() }}%</span>
            <span class="stat-lbl">Average Score</span>
          </div>
          <div class="stat-pill pill-best">
            <span class="stat-num">{{ bestScoreStat() }}%</span>
            <span class="stat-lbl">Best Score</span>
          </div>
        </div>

        @if (generating() || loadingHistory()) {
          <mat-progress-bar mode="indeterminate" style="margin-bottom:14px;"></mat-progress-bar>
        }

        <div class="setup-history-grid">
          <!-- Left Card: Create Mock Test -->
          <section class="rp-card setup-card">
            <div class="card-head">
              <h2>Configure New AI Mock Test</h2>
              <span class="rp-chip chip-accent">Always Freshly Generated</span>
            </div>

            <!-- Saved Job Link -->
            @if (savedJobs().length > 0) {
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Optional: Pre-fill from Saved Job Application</mat-label>
                <mat-select [(ngModel)]="selectedJobId" (selectionChange)="onSavedJobSelected($event.value)">
                  <mat-option [value]="null">-- Custom Position / Skills --</mat-option>
                  @for (job of savedJobs(); track job.id) {
                    <mat-option [value]="job.id">{{ job.jobTitle }} — {{ job.companyName }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }

            <!-- Job Position -->
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Target Job Position</mat-label>
              <input
                matInput
                [(ngModel)]="jobPositionInput"
                placeholder="e.g. Senior Java &amp; Angular Full-Stack Developer">
            </mat-form-field>

            <!-- Skills Multi-Select + Custom Skill -->
            <div class="config-block">
              <div class="block-label">
                <span>Select Skills &amp; Technologies ({{ selectedSkills().length }} selected)</span>
                <span class="rp-muted" style="font-size:0.78rem;">Questions &amp; coding tasks adapt to your chosen stack</span>
              </div>
              <div class="skills-picker">
                @for (skill of presetSkills(); track skill) {
                  <button
                    type="button"
                    class="skill-toggle-chip"
                    [class.selected]="isSkillSelected(skill)"
                    (click)="toggleSkill(skill)">
                    @if (isSkillSelected(skill)) {
                      <mat-icon>check</mat-icon>
                    }
                    <span>{{ skill }}</span>
                  </button>
                }
              </div>

              <div class="custom-skill-row">
                <mat-form-field appearance="outline" style="flex:1;">
                  <mat-label>Add Any Other Developer Skill (e.g. Go, Kafka, Terraform, GraphQL, Next.js)</mat-label>
                  <input
                    matInput
                    [(ngModel)]="customSkillInput"
                    placeholder="Type skill &amp; press Enter or click Add"
                    (keyup.enter)="addCustomSkill()">
                </mat-form-field>
                <button
                  mat-stroked-button
                  color="primary"
                  type="button"
                  (click)="addCustomSkill()"
                  [disabled]="!customSkillInput.trim()"
                  style="height:52px;">
                  <mat-icon>add</mat-icon> Add Skill
                </button>
              </div>
            </div>

            <!-- Difficulty Selector -->
            <div class="config-block">
              <div class="block-label">Difficulty Level</div>
              <div class="choice-grid-4">
                @for (diff of difficultyOptions; track diff.value) {
                  <button
                    type="button"
                    class="choice-card"
                    [class.active]="selectedDifficulty === diff.value"
                    (click)="selectedDifficulty = diff.value">
                    <strong>{{ diff.label }}</strong>
                    <span>{{ diff.sub }}</span>
                  </button>
                }
              </div>
            </div>

            <!-- Question Count & Timer Selector -->
            <div class="config-block">
              <div class="block-label">Total Questions &amp; Countdown Timer</div>
              <div class="choice-grid-4">
                @for (opt of questionCountOptions; track opt.count) {
                  <button
                    type="button"
                    class="choice-card"
                    [class.active]="selectedQuestionCount === opt.count"
                    (click)="selectQuestionCount(opt.count, opt.defaultCoding)">
                    <strong>{{ opt.count }} Questions</strong>
                    <span>{{ opt.minutes }} min &middot; {{ opt.defaultCoding }} Coding</span>
                  </button>
                }
              </div>
            </div>

            <!-- Coding Question Count (2 to 4) & Feedback Mode -->
            <div class="options-footer-row">
              <mat-form-field appearance="outline" style="width:230px;">
                <mat-label>Coding Challenges (2 to 4)</mat-label>
                <mat-select [(ngModel)]="selectedCodingCount">
                  <mat-option [value]="2">2 Coding Questions</mat-option>
                  <mat-option [value]="3">3 Coding Questions</mat-option>
                  <mat-option [value]="4">4 Coding Questions</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-checkbox [(ngModel)]="instantFeedback">
                Instant Correct/Wrong Check (show answer feedback immediately on click)
              </mat-checkbox>
            </div>

            <div class="setup-cta-bar">
              <div class="rp-muted" style="font-size:0.84rem;">
                Mix: <strong>{{ selectedQuestionCount - selectedCodingCount }} MCQs</strong> +
                <strong>{{ selectedCodingCount }} Coding Tasks</strong> &middot;
                Timer: <strong>{{ minutesForCount(selectedQuestionCount) }} minutes</strong>
              </div>
              <button
                mat-flat-button
                color="primary"
                type="button"
                (click)="startMockTest()"
                [disabled]="generating()">
                <mat-icon>play_arrow</mat-icon>
                <span>{{ generating() ? 'Generating AI Questions...' : 'Generate AI Mock Test & Start' }}</span>
              </button>
            </div>
          </section>

          <!-- Right Card: Past Mock Tests History -->
          <section class="rp-card history-card">
            <div class="card-head">
              <h2>Mock Test History ({{ totalHistoryElements() }})</h2>
              <mat-form-field appearance="outline" style="width:160px;">
                <mat-label>Filter</mat-label>
                <mat-select [(ngModel)]="historyStatusFilter" (selectionChange)="loadHistory(0)">
                  <mat-option value="">All</mat-option>
                  <mat-option value="COMPLETED">Completed</mat-option>
                  <mat-option value="IN_PROGRESS">In Progress</mat-option>
                  <mat-option value="EXPIRED">Expired</mat-option>
                </mat-select>
              </mat-form-field>
            </div>

            @if (historyItems().length === 0) {
              <app-empty-state
                icon="quiz"
                title="No mock tests taken yet"
                description="Select your skills, difficulty, and question count (10–50) on the left to start your first timed AI assessment.">
              </app-empty-state>
            } @else {
              <div class="history-list">
                @for (item of historyItems(); track item.id) {
                  <article class="history-row">
                    <div class="history-info">
                      <div class="history-title">
                        <strong>{{ item.jobPosition }}</strong>
                        <span
                          class="rp-chip"
                          [class.chip-match]="item.status === 'COMPLETED' && item.scorePercentage >= 70"
                          [class.chip-partial]="item.status === 'IN_PROGRESS' || (item.status !== 'IN_PROGRESS' && item.scorePercentage < 70)">
                          {{ item.status === 'IN_PROGRESS' ? 'In Progress' : (item.scorePercentage + '%') }}
                        </span>
                      </div>
                      <div class="rp-muted" style="font-size:0.8rem;margin-top:3px;">
                        {{ item.difficulty }} &middot; {{ item.totalQuestions }}Q ({{ item.codingQuestionsCount }} Coding) &middot;
                        {{ item.skills.slice(0, 4).join(', ') }}{{ item.skills.length > 4 ? '...' : '' }}
                      </div>
                    </div>
                    <div class="rp-actions-row">
                      <button mat-stroked-button type="button" (click)="openTest(item.id)">
                        <mat-icon>{{ item.status === 'IN_PROGRESS' ? 'play_arrow' : 'analytics' }}</mat-icon>
                        <span>{{ item.status === 'IN_PROGRESS' ? 'Resume' : 'Review' }}</span>
                      </button>
                      <button mat-icon-button color="warn" type="button" (click)="deleteTest(item)" matTooltip="Delete test">
                        <mat-icon>delete_outline</mat-icon>
                      </button>
                    </div>
                  </article>
                }
              </div>

              <mat-paginator
                [length]="totalHistoryElements()"
                [pageSize]="historyPageSize"
                [pageIndex]="historyPageIndex()"
                (page)="onHistoryPage($event)">
              </mat-paginator>
            }
          </section>
        </div>
      }

      <!-- Active exam -->
      @else if (activeTest()!.test.status === 'IN_PROGRESS') {
        <div class="exam-topbar rp-card">
          <div>
            <div class="exam-title-line">
              <h2>{{ activeTest()!.test.jobPosition }}</h2>
              <span class="rp-chip chip-accent">{{ activeTest()!.test.difficulty }}</span>
              <span class="rp-chip">{{ activeTest()!.test.skills.join(', ') }}</span>
            </div>
            <div class="rp-muted" style="font-size:0.82rem;margin-top:3px;">
              Answered: <strong>{{ answeredCount() }} / {{ activeTest()!.questions.length }}</strong>
              @if (activeTest()!.test.instantFeedback) {
                &middot; <span style="color:#166534;font-weight:600;">Correct: {{ liveCorrectCount() }}</span>
                &middot; <span style="color:#991b1b;font-weight:600;">Wrong: {{ liveWrongCount() }}</span>
              }
            </div>
          </div>

          <div class="exam-right-controls">
            <div
              class="timer-badge"
              [class.timer-warning]="remainingSeconds() <= 300 && remainingSeconds() > 120"
              [class.timer-danger]="remainingSeconds() <= 120">
              <mat-icon>timer</mat-icon>
              <span>{{ formattedRemainingTime() }}</span>
            </div>

            <button mat-stroked-button type="button" (click)="exitToSetup()">Pause &amp; Back</button>
            <button
              mat-flat-button
              color="primary"
              type="button"
              (click)="confirmAndSubmitTest()"
              [disabled]="submittingTest()">
              <mat-icon>done_all</mat-icon>
              <span>{{ submittingTest() ? 'Evaluating...' : 'Submit & Finish Test' }}</span>
            </button>
          </div>
        </div>

        @if (submittingTest() || evaluatingCode()) {
          <mat-progress-bar mode="indeterminate" style="margin:10px 0;"></mat-progress-bar>
        }

        <div class="exam-workspace">
          <!-- Left Question Palette -->
          <aside class="rp-card palette-panel">
            <div class="palette-head">
              <strong>Questions ({{ activeTest()!.questions.length }})</strong>
              <div class="palette-filters">
                <button type="button" class="mini-pill" [class.active]="paletteFilter() === 'ALL'" (click)="paletteFilter.set('ALL')">All</button>
                <button type="button" class="mini-pill" [class.active]="paletteFilter() === 'MCQ'" (click)="paletteFilter.set('MCQ')">MCQ</button>
                <button type="button" class="mini-pill" [class.active]="paletteFilter() === 'CODING'" (click)="paletteFilter.set('CODING')">Code</button>
                <button type="button" class="mini-pill" [class.active]="paletteFilter() === 'UNANSWERED'" (click)="paletteFilter.set('UNANSWERED')">Todo</button>
              </div>
            </div>

            <div class="palette-grid">
              @for (q of filteredPaletteQuestions(); track q.id) {
                <button
                  type="button"
                  class="palette-num"
                  [class.current]="currentQuestion()?.id === q.id"
                  [class.coding-tile]="q.questionType === 'CODING'"
                  [class.q-correct]="q.isCorrect === true"
                  [class.q-wrong]="q.isCorrect === false"
                  [class.q-answered]="q.answered && q.isCorrect == null"
                  (click)="selectQuestionById(q.id)"
                  [matTooltip]="q.questionType + ': ' + q.topicSkill">
                  <span>{{ q.questionOrder }}</span>
                  @if (q.questionType === 'CODING') {
                    <small>CODE</small>
                  }
                </button>
              }
            </div>

            <div class="palette-legend">
              @if (activeTest()!.test.instantFeedback) {
                <span><i class="dot dot-ok"></i> Correct</span>
                <span><i class="dot dot-bad"></i> Wrong</span>
              } @else {
                <span><i class="dot dot-ans"></i> Answered</span>
              }
              <span><i class="dot dot-todo"></i> Pending</span>
            </div>
          </aside>

          <!-- Main Active Question Stage -->
          @if (currentQuestion(); as q) {
            <section class="rp-card question-stage">
              <div class="question-meta-bar">
                <div class="rp-actions-row">
                  <span class="q-badge">Question {{ q.questionOrder }} of {{ activeTest()!.questions.length }}</span>
                  <span class="rp-chip chip-accent">{{ q.questionType }}</span>
                  <span class="rp-chip">{{ q.topicSkill }}</span>
                  <span class="rp-chip">{{ q.difficulty }}</span>
                </div>
                @if (q.isCorrect === true) {
                  <span class="rp-chip chip-match"><mat-icon style="font-size:16px;width:16px;height:16px;">check_circle</mat-icon> Correct</span>
                } @else if (q.isCorrect === false) {
                  <span class="rp-chip chip-missing"><mat-icon style="font-size:16px;width:16px;height:16px;">cancel</mat-icon> Incorrect</span>
                }
              </div>

              <div class="question-prompt">{{ q.questionText }}</div>

              <!-- MCQ Interactive Options -->
              @if (q.questionType === 'MCQ') {
                <div class="mcq-options">
                  @for (opt of q.options; track $index; let i = $index) {
                    <button
                      type="button"
                      class="mcq-option-btn"
                      [disabled]="savingAnswer()"
                      [class.selected]="q.userSelectedOption === i"
                      [class.opt-correct]="isOptionCorrectHighlight(q, i)"
                      [class.opt-wrong]="isOptionWrongHighlight(q, i)"
                      (click)="chooseMcqOption(q, i)">
                      <span class="opt-letter">{{ optionLabel(i) }}</span>
                      <span class="opt-text">{{ opt }}</span>
                      @if (isOptionCorrectHighlight(q, i)) {
                        <mat-icon class="opt-status-icon ok">check_circle</mat-icon>
                      } @else if (isOptionWrongHighlight(q, i)) {
                        <mat-icon class="opt-status-icon bad">cancel</mat-icon>
                      }
                    </button>
                  }
                </div>

                @if (q.explanation) {
                  <div class="feedback-box" [class.fb-ok]="q.isCorrect === true" [class.fb-bad]="q.isCorrect === false">
                    <strong>{{ q.isCorrect ? 'Correct!' : 'Incorrect — Correct Answer: Option ' + optionLabel(q.correctOptionIndex ?? 0) }}</strong>
                    <p>{{ q.explanation }}</p>
                  </div>
                }
              }

              <!-- CODING Editor Stage -->
              @if (q.questionType === 'CODING') {
                <div class="coding-stage">
                  <div class="coding-io-row">
                    @if (q.sampleInput) {
                      <div class="io-card">
                        <div class="io-label">Sample Input</div>
                        <pre>{{ q.sampleInput }}</pre>
                      </div>
                    }
                    @if (q.expectedOutput) {
                      <div class="io-card">
                        <div class="io-label">Expected Output</div>
                        <pre>{{ q.expectedOutput }}</pre>
                      </div>
                    }
                  </div>

                  <div class="editor-toolbar">
                    <span class="rp-chip">Language: {{ q.programmingLanguage || 'code' }}</span>
                    <div class="rp-actions-row">
                      <button mat-button type="button" (click)="resetStarterCode(q)">
                        <mat-icon>restart_alt</mat-icon> Reset Starter
                      </button>
                      <button mat-stroked-button type="button" (click)="saveCodingDraft(q)" [disabled]="evaluatingCode()">
                        <mat-icon>save</mat-icon> Save Draft
                      </button>
                      <button mat-flat-button color="primary" type="button" (click)="checkCodeWithAi(q)" [disabled]="evaluatingCode()">
                        <mat-icon>play_circle</mat-icon>
                        <span>{{ evaluatingCode() ? 'Checking Code...' : 'Check Code with AI' }}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    class="code-editor-area"
                    rows="14"
                    spellcheck="false"
                    [ngModel]="getCodeBuffer(q)"
                    (ngModelChange)="setCodeBuffer(q.id, $event)"
                    (keydown)="handleCodeTab($event, q.id)"></textarea>

                  @if (q.aiFeedback) {
                    <div class="feedback-box" [class.fb-ok]="q.isCorrect === true" [class.fb-bad]="q.isCorrect !== true">
                      <strong>
                        {{ q.isCorrect ? 'Passed' : 'Needs Work' }}
                        @if (q.codingScore != null) { (Score: {{ q.codingScore }}/100) }
                      </strong>
                      <p>{{ q.aiFeedback }}</p>
                    </div>
                  }
                </div>
              }

              <!-- Prev / Next Bar -->
              <div class="question-nav-footer">
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="currentQuestionIndex() <= 0"
                  (click)="stepQuestion(-1)">
                  <mat-icon>arrow_back</mat-icon> Previous
                </button>
                <div class="rp-actions-row">
                  @if (currentQuestionIndex() < activeTest()!.questions.length - 1) {
                    <button mat-flat-button color="primary" type="button" (click)="stepQuestion(1)">
                      Next Question <mat-icon>arrow_forward</mat-icon>
                    </button>
                  } @else {
                    <button mat-flat-button color="primary" type="button" (click)="confirmAndSubmitTest()">
                      Finish &amp; View Results <mat-icon>done_all</mat-icon>
                    </button>
                  }
                </div>
              </div>
            </section>
          }
        </div>
      }

      <!-- Completed results and improvement report -->
      @else {
        <div class="rp-page-header header-compact">
          <div>
            <h1>Mock Test Results: {{ activeTest()!.test.jobPosition }}</h1>
            <p>
              {{ activeTest()!.test.difficulty }} &middot;
              {{ activeTest()!.test.totalQuestions }} Questions ({{ activeTest()!.test.codingQuestionsCount }} Coding) &middot;
              Status: {{ activeTest()!.test.status }} &middot;
              Time Taken: {{ formatSeconds(activeTest()!.test.timeSpentSeconds) }}
            </p>
          </div>
          <div class="rp-actions-row">
            @if (activeTest()!.improvementReport?.weakTopics?.length) {
              <button mat-stroked-button color="primary" type="button" (click)="practiceWeakTopics()">
                <mat-icon>fitness_center</mat-icon> Retake on Weak Skills
              </button>
            }
            <button mat-flat-button color="primary" type="button" (click)="exitToSetup()">
              <mat-icon>add</mat-icon> New Mock Test
            </button>
          </div>
        </div>

        <!-- Result Score Summary Grid -->
        <div class="stats-strip">
          <div class="stat-pill" [class.pill-best]="activeTest()!.test.scorePercentage >= 70" [class.pill-warn]="activeTest()!.test.scorePercentage < 70">
            <span class="stat-num">{{ activeTest()!.test.scorePercentage }}%</span>
            <span class="stat-lbl">Final Score</span>
          </div>
          <div class="stat-pill pill-best">
            <span class="stat-num">{{ activeTest()!.test.correctCount }}</span>
            <span class="stat-lbl">Correct Answers</span>
          </div>
          <div class="stat-pill pill-bad">
            <span class="stat-num">{{ activeTest()!.test.wrongCount }}</span>
            <span class="stat-lbl">Wrong Answers</span>
          </div>
          <div class="stat-pill">
            <span class="stat-num">{{ activeTest()!.test.unansweredCount }}</span>
            <span class="stat-lbl">Unanswered</span>
          </div>
          <div class="stat-pill pill-avg">
            <span class="stat-num">{{ activeTest()!.test.codingScoreAvg }}%</span>
            <span class="stat-lbl">Coding Avg Score</span>
          </div>
        </div>

        <!-- Where You Need to Improve Section -->
        @if (activeTest()!.improvementReport; as report) {
          <div class="results-report-grid">
            <section class="rp-card">
              <div class="card-head">
                <h2>Where You Need to Improve — Skill Accuracy</h2>
              </div>
              <div class="verdict-banner">{{ report.overallVerdict }}</div>
              <div class="breakdown-list">
                @for (sk of report.skillBreakdown; track sk.topicSkill) {
                  <div class="breakdown-row">
                    <div class="breakdown-head">
                      <strong>{{ sk.topicSkill }}</strong>
                      <span>
                        {{ sk.correctCount }}/{{ sk.totalCount }} correct (<strong>{{ sk.accuracyPct }}%</strong>)
                      </span>
                    </div>
                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        [class.bar-strong]="sk.status === 'STRONG'"
                        [class.bar-avg]="sk.status === 'AVERAGE'"
                        [class.bar-weak]="sk.status === 'NEEDS_IMPROVEMENT'"
                        [style.width.%]="sk.accuracyPct">
                      </div>
                    </div>
                  </div>
                }
              </div>
            </section>

            <section class="rp-card">
              <div class="card-head">
                <h2>AI Improvement Plan &amp; Feedback</h2>
              </div>

              @if (report.weakTopics.length > 0) {
                <div class="report-list-block weak-block">
                  <h3>Focus Areas / Gaps</h3>
                  <ul>
                    @for (w of report.weakTopics; track w) { <li>{{ w }}</li> }
                  </ul>
                </div>
              }

              @if (report.strengths.length > 0) {
                <div class="report-list-block strong-block">
                  <h3>Strengths Demonstrated</h3>
                  <ul>
                    @for (s of report.strengths; track s) { <li>{{ s }}</li> }
                  </ul>
                </div>
              }

              @if (report.improvementSuggestions.length > 0 || report.recommendedPracticePlan.length > 0) {
                <div class="report-list-block plan-block">
                  <h3>Action Steps</h3>
                  <ul>
                    @for (tip of report.improvementSuggestions; track tip) { <li>{{ tip }}</li> }
                    @for (step of report.recommendedPracticePlan; track step) { <li>{{ step }}</li> }
                  </ul>
                </div>
              }
            </section>
          </div>
        }

        <!-- Full Question-by-Question Review -->
        <section class="rp-card" style="margin-top:16px;">
          <div class="card-head">
            <h2>Complete Question Review ({{ reviewQuestions().length }})</h2>
            <div class="palette-filters">
              <button type="button" class="mini-pill" [class.active]="reviewFilter() === 'ALL'" (click)="reviewFilter.set('ALL')">All ({{ activeTest()!.questions.length }})</button>
              <button type="button" class="mini-pill" [class.active]="reviewFilter() === 'WRONG'" (click)="reviewFilter.set('WRONG')">Wrong / Missed</button>
              <button type="button" class="mini-pill" [class.active]="reviewFilter() === 'CORRECT'" (click)="reviewFilter.set('CORRECT')">Correct Only</button>
              <button type="button" class="mini-pill" [class.active]="reviewFilter() === 'CODING'" (click)="reviewFilter.set('CODING')">Coding Only</button>
            </div>
          </div>

          <div class="review-list">
            @for (q of reviewQuestions(); track q.id) {
              <article class="review-item" [class.rev-ok]="q.isCorrect === true" [class.rev-bad]="q.isCorrect !== true">
                <div class="question-meta-bar">
                  <div class="rp-actions-row">
                    <strong>Q{{ q.questionOrder }}</strong>
                    <span class="rp-chip chip-accent">{{ q.questionType }}</span>
                    <span class="rp-chip">{{ q.topicSkill }}</span>
                  </div>
                  @if (q.isCorrect === true) {
                    <span class="rp-chip chip-match">Correct ✓</span>
                  } @else if (q.answered) {
                    <span class="rp-chip chip-missing">Wrong ✗</span>
                  } @else {
                    <span class="rp-chip chip-partial">Unanswered</span>
                  }
                </div>

                <div class="review-question-text">{{ q.questionText }}</div>

                @if (q.questionType === 'MCQ') {
                  <div class="review-options">
                    @for (opt of q.options; track $index; let i = $index) {
                      <div
                        class="review-opt"
                        [class.rev-opt-correct]="q.correctOptionIndex === i"
                        [class.rev-opt-wrong]="q.userSelectedOption === i && q.correctOptionIndex !== i">
                        <strong>{{ optionLabel(i) }}.</strong> {{ opt }}
                        @if (q.correctOptionIndex === i) { <span class="tag-ok">(Correct Answer)</span> }
                        @if (q.userSelectedOption === i && q.correctOptionIndex !== i) { <span class="tag-bad">(Your Selection)</span> }
                      </div>
                    }
                  </div>
                  @if (q.explanation) {
                    <p class="review-explanation"><strong>Explanation:</strong> {{ q.explanation }}</p>
                  }
                } @else {
                  <div class="coding-review-grid">
                    <div>
                      <div class="io-label">Your Submitted Code @if (q.codingScore != null) { ({{ q.codingScore }}/100) }</div>
                      <pre class="code-preview">{{ q.userCode || '(Not attempted)' }}</pre>
                    </div>
                    <div>
                      <div class="io-label">Reference Solution</div>
                      <pre class="code-preview ref">{{ q.referenceSolution || q.explanation }}</pre>
                    </div>
                  </div>
                  @if (q.aiFeedback) {
                    <p class="review-explanation"><strong>AI Code Review:</strong> {{ q.aiFeedback }}</p>
                  }
                }
              </article>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .mock-test-page {
      padding-top: 16px;
      padding-bottom: 28px;
    }
    .header-compact {
      margin-bottom: 14px;
    }
    .stats-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat-pill {
      background: #fff;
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
      &.pill-done, &.pill-avg { border-left: 4px solid #1e3a8a; }
      &.pill-best { border-left: 4px solid #16a34a; }
      &.pill-warn { border-left: 4px solid #d97706; }
      &.pill-bad { border-left: 4px solid #dc2626; }
    }
    .setup-history-grid {
      display: grid;
      grid-template-columns: 1.35fr 0.95fr;
      gap: 16px;
      align-items: start;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 14px;
      h2 {
        margin: 0;
        font-size: 1.05rem;
      }
    }
    .full-width {
      width: 100%;
    }
    .config-block {
      margin-bottom: 14px;
    }
    .block-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 0.85rem;
      font-weight: 600;
      color: #0f172a;
      margin-bottom: 8px;
    }
    .skills-picker {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
    }
    .skill-toggle-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #334155;
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.12s;
      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
      }
      &.selected {
        background: #1e3a8a;
        border-color: #1e3a8a;
        color: #ffffff;
      }
    }
    .custom-skill-row {
      display: flex;
      gap: 8px;
      align-items: flex-start;
    }
    .choice-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }
    .choice-card {
      padding: 10px 8px;
      border-radius: 8px;
      border: 1.5px solid #cbd5e1;
      background: #fff;
      cursor: pointer;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 2px;
      strong {
        font-size: 0.86rem;
        color: #0f172a;
      }
      span {
        font-size: 0.75rem;
        color: #64748b;
      }
      &.active {
        border-color: #1e3a8a;
        background: #eff6ff;
      }
    }
    .options-footer-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      margin-bottom: 8px;
    }
    .setup-cta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
    }
    .history-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 10px;
    }
    .history-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
    }
    .history-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Active Exam */
    .exam-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 18px;
      position: sticky;
      top: 0;
      z-index: 30;
      margin-bottom: 14px;
    }
    .exam-title-line {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      h2 {
        margin: 0;
        font-size: 1.05rem;
      }
    }
    .exam-right-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .timer-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 8px;
      background: #eff6ff;
      color: #1e3a8a;
      font-weight: 700;
      font-size: 1rem;
      font-family: 'JetBrains Mono', monospace;
      border: 1px solid #bfdbfe;
      &.timer-warning {
        background: #fef3c7;
        color: #92400e;
        border-color: #fde68a;
      }
      &.timer-danger {
        background: #fee2e2;
        color: #991b1b;
        border-color: #fecaca;
      }
    }
    .exam-workspace {
      display: grid;
      grid-template-columns: 270px 1fr;
      gap: 14px;
      align-items: start;
    }
    .palette-panel {
      padding: 14px;
      position: sticky;
      top: 84px;
    }
    .palette-head {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 10px;
    }
    .palette-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .mini-pill {
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      font-size: 0.75rem;
      cursor: pointer;
      &.active {
        background: #1e3a8a;
        border-color: #1e3a8a;
        color: #fff;
      }
    }
    .palette-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
      max-height: 360px;
      overflow-y: auto;
    }
    .palette-num {
      padding: 6px 2px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #fff;
      font-weight: 600;
      font-size: 0.8rem;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.1;
      small {
        font-size: 0.58rem;
        color: #0284c7;
      }
      &.q-correct { background: #dcfce7; border-color: #16a34a; color: #166534; }
      &.q-wrong { background: #fee2e2; border-color: #dc2626; color: #991b1b; }
      &.q-answered { background: #dbeafe; border-color: #2563eb; color: #1e3a8a; }
      &.current { box-shadow: 0 0 0 2px #0f172a; }
    }
    .palette-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 10px;
      font-size: 0.74rem;
      color: #64748b;
      .dot {
        display: inline-block;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        margin-right: 3px;
      }
      .dot-ok { background: #16a34a; }
      .dot-bad { background: #dc2626; }
      .dot-ans { background: #2563eb; }
      .dot-todo { background: #cbd5e1; }
    }
    .question-stage {
      min-height: 440px;
      display: flex;
      flex-direction: column;
    }
    .question-meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .q-badge {
      font-weight: 700;
      color: #1e3a8a;
      font-size: 0.92rem;
    }
    .question-prompt {
      font-size: 1.03rem;
      font-weight: 500;
      color: #0f172a;
      line-height: 1.55;
      margin-bottom: 16px;
      white-space: pre-wrap;
    }
    .mcq-options {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 16px;
    }
    .mcq-option-btn {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 10px;
      border: 1.5px solid #cbd5e1;
      background: #ffffff;
      cursor: pointer;
      text-align: left;
      font-size: 0.94rem;
      transition: all 0.12s;
      &:hover:not(:disabled) {
        border-color: #1e3a8a;
        background: #f8fafc;
      }
      &.selected {
        border-color: #1e3a8a;
        background: #eff6ff;
      }
      &.opt-correct {
        border-color: #16a34a;
        background: #dcfce7;
        color: #14532d;
      }
      &.opt-wrong {
        border-color: #dc2626;
        background: #fee2e2;
        color: #7f1d1d;
      }
    }
    .opt-letter {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      font-weight: 700;
      font-size: 0.82rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .opt-text {
      flex: 1;
    }
    .opt-status-icon.ok { color: #16a34a; }
    .opt-status-icon.bad { color: #dc2626; }
    .feedback-box {
      padding: 12px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-size: 0.88rem;
      p { margin: 4px 0 0; }
      &.fb-ok { background: #dcfce7; border: 1px solid #bbf7d0; color: #14532d; }
      &.fb-bad { background: #fee2e2; border: 1px solid #fecaca; color: #7f1d1d; }
    }
    .coding-io-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 10px;
      margin-bottom: 10px;
    }
    .io-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      pre {
        margin: 4px 0 0;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.8rem;
        white-space: pre-wrap;
      }
    }
    .io-label {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
    }
    .editor-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 8px;
    }
    .code-editor-area {
      width: 100%;
      background: #0f172a;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 12px 14px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.88rem;
      line-height: 1.5;
      margin-bottom: 12px;
      resize: vertical;
    }
    .question-nav-footer {
      margin-top: auto;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    /* Results & Improvement */
    .results-report-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      align-items: start;
    }
    .verdict-banner {
      padding: 10px 12px;
      border-radius: 8px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1e3a8a;
      font-weight: 500;
      font-size: 0.9rem;
      margin-bottom: 14px;
    }
    .breakdown-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .breakdown-head {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      margin-bottom: 4px;
    }
    .bar-track {
      height: 10px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
      &.bar-strong { background: #16a34a; }
      &.bar-avg { background: #d97706; }
      &.bar-weak { background: #dc2626; }
    }
    .report-list-block {
      padding: 10px 12px;
      border-radius: 8px;
      margin-bottom: 10px;
      h3 {
        margin: 0 0 6px;
        font-size: 0.9rem;
      }
      ul {
        margin: 0;
        padding-left: 18px;
        font-size: 0.86rem;
      }
      &.weak-block { background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
      &.strong-block { background: #f0fdf4; border: 1px solid #bbf7d0; color: #14532d; }
      &.plan-block { background: #f8fafc; border: 1px solid #e2e8f0; color: #1e293b; }
    }
    .review-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .review-item {
      padding: 14px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      &.rev-ok { border-left: 4px solid #16a34a; }
      &.rev-bad { border-left: 4px solid #dc2626; }
    }
    .review-question-text {
      font-weight: 600;
      font-size: 0.94rem;
      margin-bottom: 10px;
      white-space: pre-wrap;
    }
    .review-options {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 8px;
    }
    .review-opt {
      padding: 7px 10px;
      border-radius: 6px;
      background: #fff;
      border: 1px solid #e2e8f0;
      font-size: 0.86rem;
      &.rev-opt-correct { background: #dcfce7; border-color: #16a34a; color: #14532d; }
      &.rev-opt-wrong { background: #fee2e2; border-color: #dc2626; color: #7f1d1d; }
      .tag-ok { color: #166534; font-weight: 700; margin-left: 6px; }
      .tag-bad { color: #991b1b; font-weight: 700; margin-left: 6px; }
    }
    .review-explanation {
      margin: 6px 0 0;
      font-size: 0.84rem;
      color: #334155;
    }
    .coding-review-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .code-preview {
      background: #0f172a;
      color: #e2e8f0;
      padding: 10px;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.78rem;
      white-space: pre-wrap;
      margin: 4px 0 0;
      max-height: 220px;
      overflow-y: auto;
      &.ref { background: #1e293b; }
    }

    @media (max-width: 1024px) {
      .setup-history-grid,
      .exam-workspace,
      .results-report-grid,
      .coding-review-grid {
        grid-template-columns: 1fr;
      }
      .choice-grid-4 {
        grid-template-columns: repeat(2, 1fr);
      }
      .palette-panel {
        position: static;
      }
    }
  `],
})
export class MockTestComponent implements OnInit, OnDestroy {
  private readonly mockTestService = inject(MockTestService);
  private readonly jobService = inject(JobService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);

  readonly difficultyOptions = [
    { value: 'BEGINNER', label: 'Beginner', sub: 'Junior / Core' },
    { value: 'INTERMEDIATE', label: 'Intermediate', sub: 'Mid-Level Prod' },
    { value: 'ADVANCED', label: 'Advanced', sub: 'Senior / System' },
    { value: 'MIXED', label: 'Mixed', sub: 'Progressive' },
  ];

  readonly questionCountOptions = [
    { count: 10, minutes: 15, defaultCoding: 2 },
    { count: 20, minutes: 30, defaultCoding: 3 },
    { count: 30, minutes: 45, defaultCoding: 3 },
    { count: 50, minutes: 75, defaultCoding: 4 },
  ];

  readonly presetSkills = signal<string[]>([...POPULAR_SKILLS]);
  readonly selectedSkills = signal<string[]>(['Java', 'Spring Boot', 'Angular', 'SQL']);
  readonly savedJobs = signal<JobDescription[]>([]);

  readonly generating = signal(false);
  readonly loadingHistory = signal(true);
  readonly savingAnswer = signal(false);
  readonly evaluatingCode = signal(false);
  readonly submittingTest = signal(false);

  readonly historyItems = signal<MockTestSummary[]>([]);
  readonly totalHistoryElements = signal(0);
  readonly historyPageIndex = signal(0);
  readonly historyPageSize = 8;
  readonly totalTestsStat = signal(0);
  readonly completedTestsStat = signal(0);
  readonly averageScoreStat = signal(0);
  readonly bestScoreStat = signal(0);

  readonly activeTest = signal<MockTestDetail | null>(null);
  readonly currentQuestionIndex = signal(0);
  readonly remainingSeconds = signal(0);
  readonly paletteFilter = signal<'ALL' | 'MCQ' | 'CODING' | 'UNANSWERED'>('ALL');
  readonly reviewFilter = signal<'ALL' | 'WRONG' | 'CORRECT' | 'CODING'>('ALL');

  selectedJobId: number | null = null;
  jobPositionInput = 'Senior Full-Stack Software Engineer';
  customSkillInput = '';
  selectedDifficulty = 'INTERMEDIATE';
  selectedQuestionCount = 10;
  selectedCodingCount = 2;
  instantFeedback = true;
  historyStatusFilter = '';

  private codeBuffers = new Map<number, string>();
  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly currentQuestion = computed<MockTestQuestion | null>(() => {
    const test = this.activeTest();
    if (!test || !test.questions.length) return null;
    const idx = Math.max(0, Math.min(test.questions.length - 1, this.currentQuestionIndex()));
    return test.questions[idx];
  });

  readonly filteredPaletteQuestions = computed<MockTestQuestion[]>(() => {
    const test = this.activeTest();
    if (!test) return [];
    const f = this.paletteFilter();
    return test.questions.filter((q) => {
      if (f === 'MCQ') return q.questionType === 'MCQ';
      if (f === 'CODING') return q.questionType === 'CODING';
      if (f === 'UNANSWERED') return !q.answered;
      return true;
    });
  });

  readonly reviewQuestions = computed<MockTestQuestion[]>(() => {
    const test = this.activeTest();
    if (!test) return [];
    const f = this.reviewFilter();
    return test.questions.filter((q) => {
      if (f === 'WRONG') return q.isCorrect !== true;
      if (f === 'CORRECT') return q.isCorrect === true;
      if (f === 'CODING') return q.questionType === 'CODING';
      return true;
    });
  });

  readonly answeredCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.answered).length : 0;
  });

  readonly liveCorrectCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.isCorrect === true).length : 0;
  });

  readonly liveWrongCount = computed(() => {
    const test = this.activeTest();
    return test ? test.questions.filter((q) => q.answered && q.isCorrect === false).length : 0;
  });

  ngOnInit(): void {
    this.loadHistory(0);
    this.jobService.list('', '', 0, 20).subscribe({
      next: (res) => this.savedJobs.set(res.items || []),
      error: () => { /* ignore */ },
    });
    const testId = Number(this.route.snapshot.queryParamMap.get('testId'));
    if (testId > 0) {
      this.openTest(testId);
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  onSavedJobSelected(jobId: number | null): void {
    if (!jobId) return;
    const found = this.savedJobs().find((j) => j.id === jobId);
    if (!found) return;
    this.jobPositionInput = `${found.jobTitle} (${found.companyName})`;
    const textLower = (found.descriptionText || '').toLowerCase();
    const detected = this.presetSkills().filter((s) => textLower.includes(s.toLowerCase()));
    if (detected.length > 0) {
      this.selectedSkills.set(detected);
    }
  }

  isSkillSelected(skill: string): boolean {
    return this.selectedSkills().some((s) => s.toLowerCase() === skill.toLowerCase());
  }

  toggleSkill(skill: string): void {
    const current = this.selectedSkills();
    if (this.isSkillSelected(skill)) {
      this.selectedSkills.set(current.filter((s) => s.toLowerCase() !== skill.toLowerCase()));
    } else {
      this.selectedSkills.set([...current, skill]);
    }
  }

  addCustomSkill(): void {
    const raw = this.customSkillInput.trim();
    if (!raw) return;
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const presets = [...this.presetSkills()];
    const selected = [...this.selectedSkills()];
    for (const p of parts) {
      if (!presets.some((x) => x.toLowerCase() === p.toLowerCase())) {
        presets.push(p);
      }
      if (!selected.some((x) => x.toLowerCase() === p.toLowerCase())) {
        selected.push(p);
      }
    }
    this.presetSkills.set(presets);
    this.selectedSkills.set(selected);
    this.customSkillInput = '';
  }

  selectQuestionCount(count: number, defaultCoding: number): void {
    this.selectedQuestionCount = count;
    this.selectedCodingCount = defaultCoding;
  }

  minutesForCount(count: number): number {
    return this.questionCountOptions.find((o) => o.count === count)?.minutes || 15;
  }

  startMockTest(): void {
    if (!this.jobPositionInput.trim() && this.selectedSkills().length === 0) {
      this.toast.error('Please enter a Job Position or select at least one skill.');
      return;
    }
    this.generating.set(true);
    this.mockTestService
      .generate({
        jobDescriptionId: this.selectedJobId,
        jobPosition: this.jobPositionInput.trim(),
        skills: this.selectedSkills(),
        difficulty: this.selectedDifficulty,
        totalQuestions: this.selectedQuestionCount,
        codingQuestionsCount: this.selectedCodingCount,
        instantFeedback: this.instantFeedback,
      })
      .subscribe({
        next: (detail) => {
          this.generating.set(false);
          this.enterTestDetail(detail);
          this.loadHistory(0);
          this.toast.success(`Generated ${detail.questions.length} AI questions — timer started!`);
        },
        error: () => this.generating.set(false),
      });
  }

  openTest(id: number): void {
    this.loadingHistory.set(true);
    this.mockTestService.getById(id).subscribe({
      next: (detail) => {
        this.loadingHistory.set(false);
        this.enterTestDetail(detail);
      },
      error: () => this.loadingHistory.set(false),
    });
  }

  chooseMcqOption(question: MockTestQuestion, optionIdx: number): void {
    const test = this.activeTest();
    if (!test || test.test.status !== 'IN_PROGRESS') return;

    this.savingAnswer.set(true);
    this.mockTestService.submitMcqAnswer(test.test.id, question.id, optionIdx).subscribe({
      next: (updatedQ) => {
        this.savingAnswer.set(false);
        this.patchQuestion(updatedQ);
      },
      error: () => this.savingAnswer.set(false),
    });
  }

  getCodeBuffer(q: MockTestQuestion): string {
    return this.codeBuffers.has(q.id)
      ? (this.codeBuffers.get(q.id) ?? '')
      : (q.userCode ?? q.starterCode ?? '');
  }

  setCodeBuffer(questionId: number, code: string): void {
    this.codeBuffers.set(questionId, code);
  }

  resetStarterCode(q: MockTestQuestion): void {
    this.codeBuffers.set(q.id, q.starterCode || '');
  }

  handleCodeTab(event: KeyboardEvent, questionId: number): void {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const textarea = event.target as HTMLTextAreaElement;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    const updated = val.substring(0, start) + '  ' + val.substring(end);
    textarea.value = updated;
    textarea.selectionStart = textarea.selectionEnd = start + 2;
    this.setCodeBuffer(questionId, updated);
  }

  saveCodingDraft(q: MockTestQuestion): void {
    const test = this.activeTest();
    if (!test) return;
    const code = this.getCodeBuffer(q);
    this.evaluatingCode.set(true);
    this.mockTestService.submitCodingAnswer(test.test.id, q.id, code, false).subscribe({
      next: (updatedQ) => {
        this.evaluatingCode.set(false);
        this.patchQuestion(updatedQ);
        this.toast.success('Code draft saved');
      },
      error: () => this.evaluatingCode.set(false),
    });
  }

  checkCodeWithAi(q: MockTestQuestion): void {
    const test = this.activeTest();
    if (!test) return;
    const code = this.getCodeBuffer(q);
    this.evaluatingCode.set(true);
    this.mockTestService.submitCodingAnswer(test.test.id, q.id, code, true).subscribe({
      next: (updatedQ) => {
        this.evaluatingCode.set(false);
        this.patchQuestion(updatedQ);
        if (updatedQ.isCorrect) {
          this.toast.success(`Code passed! Score: ${updatedQ.codingScore}/100`);
        } else {
          this.toast.info(`Reviewed (${updatedQ.codingScore}/100) — check AI feedback below`);
        }
      },
      error: () => this.evaluatingCode.set(false),
    });
  }

  confirmAndSubmitTest(): void {
    const test = this.activeTest();
    if (!test) return;
    const unanswered = test.questions.length - this.answeredCount();
    if (unanswered > 0) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        data: {
          title: 'Submit Mock Test Now?',
          message: `You still have ${unanswered} unanswered question(s). Any written code will be evaluated by AI now.`,
          confirmLabel: 'Submit & Grade',
          destructive: false,
        },
      });
      ref.afterClosed().subscribe((ok) => {
        if (ok) this.finalizeSubmit(false);
      });
    } else {
      this.finalizeSubmit(false);
    }
  }

  finalizeSubmit(autoExpired: boolean): void {
    const test = this.activeTest();
    if (!test || this.submittingTest()) return;
    this.stopTimer();
    this.submittingTest.set(true);

    const codingMap: Record<number, string> = {};
    test.questions
      .filter((q) => q.questionType === 'CODING')
      .forEach((q) => {
        codingMap[q.id] = this.getCodeBuffer(q);
      });

    this.mockTestService.submitTest(test.test.id, {}, codingMap).subscribe({
      next: (completed) => {
        this.submittingTest.set(false);
        this.enterTestDetail(completed);
        this.loadHistory(0);
        this.toast.success(
          autoExpired
            ? `Time expired! Test auto-submitted — Score: ${completed.test.scorePercentage}%`
            : `Test graded! Score: ${completed.test.scorePercentage}%`
        );
      },
      error: () => this.submittingTest.set(false),
    });
  }

  practiceWeakTopics(): void {
    const report = this.activeTest()?.improvementReport;
    const weakSkills = report?.skillBreakdown
      ?.filter((s) => s.status !== 'STRONG')
      .map((s) => s.topicSkill) || [];
    this.exitToSetup();
    if (weakSkills.length > 0) {
      const merged = Array.from(new Set([...this.presetSkills(), ...weakSkills]));
      this.presetSkills.set(merged);
      this.selectedSkills.set(weakSkills);
      this.toast.info(`Pre-selected weak topics: ${weakSkills.join(', ')}`);
    }
  }

  exitToSetup(): void {
    this.stopTimer();
    this.activeTest.set(null);
    this.loadHistory(this.historyPageIndex());
  }

  selectQuestionById(qId: number): void {
    const test = this.activeTest();
    if (!test) return;
    const idx = test.questions.findIndex((q) => q.id === qId);
    if (idx >= 0) {
      this.currentQuestionIndex.set(idx);
    }
  }

  stepQuestion(delta: number): void {
    const test = this.activeTest();
    if (!test) return;
    const next = this.currentQuestionIndex() + delta;
    if (next >= 0 && next < test.questions.length) {
      this.currentQuestionIndex.set(next);
    }
  }

  isOptionCorrectHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.correctOptionIndex != null && q.correctOptionIndex === idx;
  }

  isOptionWrongHighlight(q: MockTestQuestion, idx: number): boolean {
    return q.isCorrect === false && q.userSelectedOption === idx;
  }

  optionLabel(idx: number): string {
    return ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
  }

  formattedRemainingTime(): string {
    return this.formatSeconds(this.remainingSeconds());
  }

  formatSeconds(sec: number): string {
    const safe = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n: number) => (n < 10 ? '0' + n : String(n));
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  loadHistory(page: number): void {
    this.loadingHistory.set(true);
    this.historyPageIndex.set(page);
    this.mockTestService.list('', this.historyStatusFilter, page, this.historyPageSize).subscribe({
      next: (res) => {
        this.historyItems.set(res.items || []);
        this.totalHistoryElements.set(res.totalElements);
        this.totalTestsStat.set(res.totalTests);
        this.completedTestsStat.set(res.completedTests);
        this.averageScoreStat.set(res.averageScorePct);
        this.bestScoreStat.set(res.bestScorePct);
        this.loadingHistory.set(false);
      },
      error: () => this.loadingHistory.set(false),
    });
  }

  onHistoryPage(event: PageEvent): void {
    this.loadHistory(event.pageIndex);
  }

  deleteTest(item: MockTestSummary): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Mock Test?',
        message: `Remove "${item.jobPosition}" (${item.totalQuestions}Q) from history?`,
        confirmLabel: 'Delete',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.mockTestService.delete(item.id).subscribe({
          next: () => {
            this.toast.success('Mock test deleted');
            this.loadHistory(this.historyPageIndex());
          },
        });
      }
    });
  }

  private enterTestDetail(detail: MockTestDetail): void {
    this.stopTimer();
    this.codeBuffers.clear();
    detail.questions.forEach((q) => {
      if (q.questionType === 'CODING') {
        this.codeBuffers.set(q.id, q.userCode ?? q.starterCode ?? '');
      }
    });
    this.activeTest.set(detail);
    this.currentQuestionIndex.set(0);
    this.paletteFilter.set('ALL');
    this.reviewFilter.set('ALL');

    if (detail.test.status === 'IN_PROGRESS') {
      this.remainingSeconds.set(Math.max(0, detail.test.remainingSeconds));
      this.startTimer();
    } else {
      this.remainingSeconds.set(0);
    }
  }

  private patchQuestion(updatedQ: MockTestQuestion): void {
    const cur = this.activeTest();
    if (!cur) return;
    const questions = cur.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q));
    this.activeTest.set({ ...cur, questions });
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerHandle = setInterval(() => {
      const rem = this.remainingSeconds();
      if (rem <= 1) {
        this.remainingSeconds.set(0);
        this.finalizeSubmit(true);
      } else {
        this.remainingSeconds.set(rem - 1);
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
