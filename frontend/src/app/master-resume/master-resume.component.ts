import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepicker, MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MasterResumeService } from '../core/services/master-resume.service';
import { ToastService } from '../core/services/toast.service';
import {
  MasterCertification,
  MasterEducation,
  MasterExperience,
  MasterProject,
  MasterResume,
  MasterResumeVersionSummary,
  UpdateMasterResumeRequest,
} from '../core/models/api.models';
import { ConfirmDialogComponent } from '../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-master-resume',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatProgressBarModule,
    MatTabsModule,
    MatTooltipModule,
    MatDatepickerModule,
  ],
  providers: [provideNativeDateAdapter()],
  template: `
    <div class="rp-page">
      <div class="rp-page-header">
        <div>
          <h1>Master Resume — Single Source of Truth</h1>
          <p>Maintain verified career facts once. All tailored resumes draw strictly from this profile with automatic version snapshots.</p>
        </div>
      </div>

      @if (loading() || uploading()) {
        <mat-progress-bar mode="indeterminate" style="margin-bottom:16px;"></mat-progress-bar>
      }

      <div class="rp-truth-banner" style="margin-bottom:18px;">
        <mat-icon>verified_user</mat-icon>
        <div>
          <strong>Factual Integrity &amp; Versioning:</strong>
          Active version <strong>v{{ master()?.currentVersionNumber || 1 }}</strong>
          @if (master()?.versionLabel) { ({{ master()!.versionLabel }}) }.
          If an earlier version is referenced by a tailored resume, saving edits automatically creates a new master snapshot so older resumes stay untouched.
        </div>
      </div>

      @if (showVersions()) {
        <section class="rp-card" style="margin-bottom:20px;">
          <div class="section-bar">
            <h2>Saved Master Resume Versions</h2>
            <button mat-button (click)="showVersions.set(false)">Hide</button>
          </div>
          <div class="versions-list">
            @for (v of versions(); track v.id) {
              <div class="version-item" [class.active]="v.current">
                <div>
                  <strong>v{{ v.versionNumber }} — {{ v.versionLabel || 'Snapshot' }}</strong>
                  <div class="rp-muted" style="font-size:0.8rem;">
                    Source: {{ v.sourceType }} &middot; Updated {{ v.updatedAt | date:'medium' }}
                  </div>
                </div>
                <div class="rp-actions-row">
                  @if (v.current) {
                    <span class="rp-chip chip-match">Active</span>
                  } @else {
                    <button mat-stroked-button (click)="activateVersion(v.id)">Restore &amp; Activate</button>
                  }
                  <button
                    mat-icon-button
                    color="warn"
                    type="button"
                    [matTooltip]="versions().length <= 1 ? 'Cannot delete the only remaining version' : 'Delete version'"
                    [disabled]="versions().length <= 1 || deletingVersionId() === v.id"
                    (click)="deleteVersion(v)">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
            }
          </div>
        </section>
      }

      <!-- Compact Upload Strip -->
      <section
        class="rp-card upload-zone compact-upload"
        [class.dragging]="dragOver()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragOver.set(false)"
        (drop)="onDrop($event)">
        <div class="upload-inner compact-upload-inner">
          <div class="upload-info compact-upload-info">
            <mat-icon class="upload-icon-small">cloud_upload</mat-icon>
            <div class="compact-upload-text">
              <strong>Import Existing Resume (PDF / DOCX):</strong>
              <span class="rp-muted">
                Drop your file here or click upload to parse into structured sections.
                @if (master()?.originalFileName) {
                  <span>(Source: <strong>{{ master()!.originalFileName }}</strong>)</span>
                }
              </span>
            </div>
          </div>
          <div class="rp-actions-row compact-upload-actions">
            <input #fileInput type="file" hidden accept=".pdf,.docx" (change)="onFileSelected($event)">
            <button mat-flat-button color="primary" type="button" (click)="fileInput.click()" [disabled]="uploading()" class="compact-upload-btn">
              <mat-icon>upload_file</mat-icon>
              <span>{{ uploading() ? 'Extracting...' : 'Upload PDF / DOCX' }}</span>
            </button>
            @if (master()?.originalFileName) {
              <button mat-icon-button color="warn" type="button" (click)="deleteUploadedSource()" matTooltip="Remove Source File" class="compact-remove-btn">
                <mat-icon>delete_outline</mat-icon>
              </button>
            }
          </div>
        </div>
      </section>

      <!-- Structured Master Form -->
      <form [formGroup]="form">
        <mat-tab-group
          animationDuration="150ms"
          [selectedIndex]="selectedTabIndex()"
          (selectedIndexChange)="selectedTabIndex.set($event)">
          <!-- Tab 1: Profile & Summary -->
          <mat-tab label="Personal & Summary">
            <div class="rp-card tab-card">
              <!-- Profile Photo Section -->
              <div class="photo-manager-card" formGroupName="personalDetails">
                <div class="avatar-preview-box">
                  @if (form.get('personalDetails.photoUrl')?.value) {
                    <img [src]="form.get('personalDetails.photoUrl')?.value" class="avatar-img" alt="Profile Photo">
                  } @else {
                    <mat-icon class="avatar-placeholder-icon">account_circle</mat-icon>
                  }
                </div>
                <div class="photo-controls">
                  <div class="photo-title">Profile Photo (Optional)</div>
                  <p class="rp-muted" style="margin:2px 0 8px;font-size:0.83rem;">
                    Upload a professional headshot to include on your resumes (ideal for EU, DACH &amp; modern roles).
                  </p>
                  <div class="photo-btn-row">
                    <input type="file" #photoUpload accept="image/png,image/jpeg,image/webp" style="display:none" (change)="onPhotoFileSelected($event)">
                    <button mat-stroked-button type="button" (click)="photoUpload.click()">
                      <mat-icon>upload</mat-icon> Upload Image
                    </button>
                    @if (form.get('personalDetails.photoUrl')?.value) {
                      <button mat-button color="warn" type="button" (click)="removePhoto()">
                        <mat-icon>delete</mat-icon> Remove Photo
                      </button>
                    }
                  </div>
                  <div style="margin-top:8px;">
                    <mat-checkbox formControlName="includePhoto">Include profile photo on resume by default</mat-checkbox>
                  </div>
                </div>
              </div>

              <div formGroupName="personalDetails" class="rp-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>Full Name</mat-label>
                  <input matInput formControlName="fullName">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Email</mat-label>
                  <input matInput formControlName="email">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Phone</mat-label>
                  <input matInput formControlName="phone">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Location</mat-label>
                  <input matInput formControlName="location" placeholder="Seattle, WA">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>LinkedIn URL</mat-label>
                  <input matInput formControlName="linkedinUrl">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>GitHub URL</mat-label>
                  <input matInput formControlName="githubUrl">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Portfolio / Website URL</mat-label>
                  <input matInput formControlName="portfolioUrl">
                </mat-form-field>
              </div>

              <div class="rp-grid-2" style="margin-top:8px;">
                <mat-form-field appearance="outline">
                  <mat-label>Version Label</mat-label>
                  <input matInput formControlName="versionLabel" placeholder="e.g. Staff Backend Master v2">
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" class="full-width" style="margin-top:8px;">
                <mat-label>Master Professional Summary</mat-label>
                <textarea matInput rows="4" formControlName="professionalSummary"></textarea>
              </mat-form-field>
            </div>
          </mat-tab>

          <!-- Tab 2: Technical Skills -->
          <mat-tab [label]="'Technical Skills (' + skillsArray.length + ')'">
            <div class="rp-card tab-card">
              <div class="quick-skill-add">
                <mat-form-field appearance="outline">
                  <mat-label>Category</mat-label>
                  <mat-select [(ngModel)]="newSkillCategory" [ngModelOptions]="{ standalone: true }">
                    @for (cat of skillCategories; track cat.value) {
                      <mat-option [value]="cat.value">{{ cat.label }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <button
                  mat-stroked-button
                  type="button"
                  class="add-cat-toggle-btn"
                  (click)="showAddCategory.set(!showAddCategory())"
                  matTooltip="Add a custom skill category">
                  <mat-icon>{{ showAddCategory() ? 'close' : 'add' }}</mat-icon>
                  <span>{{ showAddCategory() ? 'Cancel' : 'New Category' }}</span>
                </button>
                <mat-form-field appearance="outline" style="flex:1;min-width:200px;">
                  <mat-label>Skill Name (comma-separated allowed)</mat-label>
                  <input
                    matInput
                    [(ngModel)]="newSkillName"
                    [ngModelOptions]="{ standalone: true }"
                    placeholder="Java, Spring Boot, MySQL"
                    (keyup.enter)="addQuickSkills()">
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Proficiency</mat-label>
                  <mat-select [(ngModel)]="newSkillProficiency" [ngModelOptions]="{ standalone: true }">
                    <mat-option value="EXPERT">Expert</mat-option>
                    <mat-option value="ADVANCED">Advanced</mat-option>
                    <mat-option value="INTERMEDIATE">Intermediate</mat-option>
                  </mat-select>
                </mat-form-field>
                <button mat-flat-button color="primary" type="button" (click)="addQuickSkills()">
                  <mat-icon>add</mat-icon>
                  <span>Add Skill(s)</span>
                </button>
              </div>

              @if (showAddCategory()) {
                <div class="inline-category-creator">
                  <mat-form-field appearance="outline" style="flex:1;max-width:320px;">
                    <mat-label>New Category Name</mat-label>
                    <input
                      matInput
                      [(ngModel)]="newCategoryName"
                      [ngModelOptions]="{ standalone: true }"
                      placeholder="e.g. AI & Machine Learning, Architecture, Tools"
                      (keyup.enter)="addCustomCategory()">
                  </mat-form-field>
                  <button
                    mat-flat-button
                    color="primary"
                    type="button"
                    (click)="addCustomCategory()"
                    [disabled]="!newCategoryName.trim()">
                    <mat-icon>check</mat-icon> Add &amp; Select Category
                  </button>
                </div>
              }

              <!-- Grouped skills by category -->
              <div class="skills-grouped-wrap">
                @for (cat of skillCategories; track cat.value) {
                  @let catSkills = getSkillsForCategory(cat.value);
                  @if (catSkills.length > 0) {
                    <div class="skill-category-block">
                      <div class="category-header-row">
                        <span class="category-badge">{{ cat.label }}</span>
                        <span class="category-count">({{ catSkills.length }})</span>
                      </div>
                      <div class="skills-grid">
                        @for (ctrl of catSkills; track ctrl) {
                          <div [formGroup]="ctrl" class="skill-chip-edit">
                            <input formControlName="skillName" class="mini-input" placeholder="Skill Name">
                            <select formControlName="category" class="mini-select" aria-label="Skill category">
                              @for (c of skillCategories; track c.value) {
                                <option [value]="c.value">{{ c.label }}</option>
                              }
                            </select>
                            <select formControlName="proficiencyLevel" class="mini-select mini-select-prof" aria-label="Proficiency">
                              <option value="EXPERT">Expert</option>
                              <option value="ADVANCED">Advanced</option>
                              <option value="INTERMEDIATE">Intermediate</option>
                            </select>
                            <button mat-icon-button type="button" class="chip-del-btn" (click)="removeSkill(ctrl)" matTooltip="Remove skill">
                              <mat-icon>close</mat-icon>
                            </button>
                          </div>
                        }
                      </div>
                    </div>
                  }
                }

                @if (skillsArray.length === 0) {
                  <div class="no-skills-msg">
                    <p class="rp-muted">No technical skills added yet. Use the Quick Add box above to add skills.</p>
                  </div>
                }
              </div>
            </div>
          </mat-tab>

          <!-- Tab 3: Work Experience -->
          <mat-tab [label]="'Work Experience (' + experiencesArray.length + ')'">
            <div class="tab-card">
              <div class="section-bar" style="margin-bottom:12px;">
                <p class="rp-muted" style="margin:0;">Preserve exact company names, job titles, and employment dates.</p>
                <button mat-flat-button color="primary" type="button" (click)="addExperience()">
                  <mat-icon>add</mat-icon>
                  <span>Add Experience</span>
                </button>
              </div>

              <div formArrayName="experiences" class="array-stack">
                @for (exp of experiencesArray.controls; track exp; let i = $index) {
                  <div [formGroupName]="i" class="rp-card entry-card">
                    <div class="section-bar">
                      <strong>Role #{{ i + 1 }}: {{ exp.get('jobTitle')?.value || 'New Role' }}</strong>
                      <button mat-icon-button color="warn" type="button" (click)="removeExperience(i)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                    <div class="rp-grid-3">
                      <mat-form-field appearance="outline">
                        <mat-label>Company Name</mat-label>
                        <input matInput formControlName="companyName">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Job Title</mat-label>
                        <input matInput formControlName="jobTitle">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Location</mat-label>
                        <input matInput formControlName="location">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Start Month &amp; Year</mat-label>
                        <input
                          matInput
                          formControlName="startDate"
                          placeholder="Select month &amp; year"
                          readonly
                          (click)="expStartPicker.open()"
                          style="cursor:pointer;">
                        <input
                          [matDatepicker]="expStartPicker"
                          [value]="parseMonthYear(exp.get('startDate')?.value)"
                          class="sr-only-date-input"
                          tabindex="-1"
                          aria-hidden="true">
                        <mat-datepicker-toggle matIconSuffix [for]="expStartPicker"></mat-datepicker-toggle>
                        <mat-datepicker
                          #expStartPicker
                          startView="multi-year"
                          [startAt]="parseMonthYear(exp.get('startDate')?.value)"
                          (monthSelected)="onMonthYearSelected($event, exp, 'startDate', expStartPicker)">
                        </mat-datepicker>
                        @if (exp.get('startDate')?.hasError('required')) {
                          <mat-error>Start month &amp; year is required</mat-error>
                        }
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>End Month &amp; Year</mat-label>
                        <input
                          matInput
                          formControlName="endDate"
                          placeholder="Select month &amp; year"
                          readonly
                          (click)="!exp.get('current')?.value && expEndPicker.open()"
                          [style.cursor]="exp.get('current')?.value ? 'default' : 'pointer'">
                        <input
                          [matDatepicker]="expEndPicker"
                          [value]="parseMonthYear(exp.get('endDate')?.value)"
                          class="sr-only-date-input"
                          tabindex="-1"
                          aria-hidden="true">
                        <mat-datepicker-toggle
                          matIconSuffix
                          [for]="expEndPicker"
                          [disabled]="!!exp.get('current')?.value">
                        </mat-datepicker-toggle>
                        <mat-datepicker
                          #expEndPicker
                          startView="multi-year"
                          [disabled]="!!exp.get('current')?.value"
                          [startAt]="parseMonthYear(exp.get('endDate')?.value)"
                          (monthSelected)="onMonthYearSelected($event, exp, 'endDate', expEndPicker)">
                        </mat-datepicker>
                        @if (exp.get('endDate')?.hasError('required')) {
                          <mat-error>End month &amp; year is required</mat-error>
                        }
                      </mat-form-field>
                      <div style="display:flex;align-items:center;padding-bottom:16px;">
                        <mat-checkbox formControlName="current">Currently working here</mat-checkbox>
                      </div>
                    </div>
                    <div class="rp-grid-2">
                      <mat-form-field appearance="outline">
                        <mat-label>Responsibilities (one bullet per line)</mat-label>
                        <textarea matInput rows="4" formControlName="responsibilitiesText"></textarea>
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Achievements &amp; Impact (one bullet per line)</mat-label>
                        <textarea matInput rows="4" formControlName="achievementsText"></textarea>
                      </mat-form-field>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Technologies Used (comma-separated)</mat-label>
                      <input matInput formControlName="technologiesText" placeholder="Java, Spring Boot, Angular, MySQL">
                    </mat-form-field>
                  </div>
                }
              </div>
            </div>
          </mat-tab>

          <!-- Tab 4: Projects -->
          <mat-tab [label]="'Projects (' + projectsArray.length + ')'">
            <div class="tab-card">
              <div class="section-bar" style="margin-bottom:12px;">
                <p class="rp-muted" style="margin:0;">Add technical, open-source, or enterprise project highlights.</p>
                <button mat-flat-button color="primary" type="button" (click)="addProject()">
                  <mat-icon>add</mat-icon>
                  <span>Add Project</span>
                </button>
              </div>
              <div formArrayName="projects" class="array-stack">
                @for (proj of projectsArray.controls; track proj; let i = $index) {
                  <div [formGroupName]="i" class="rp-card entry-card">
                    <div class="section-bar">
                      <strong>Project #{{ i + 1 }}: {{ proj.get('projectName')?.value || 'New Project' }}</strong>
                      <button mat-icon-button color="warn" type="button" (click)="removeProject(i)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                    <div class="rp-grid-3">
                      <mat-form-field appearance="outline">
                        <mat-label>Project Name</mat-label>
                        <input matInput formControlName="projectName">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Role</mat-label>
                        <input matInput formControlName="role">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Project URL</mat-label>
                        <input matInput formControlName="projectUrl">
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Start Month &amp; Year</mat-label>
                        <input
                          matInput
                          formControlName="startDate"
                          placeholder="Select month &amp; year"
                          readonly
                          (click)="projStartPicker.open()"
                          style="cursor:pointer;">
                        <input
                          [matDatepicker]="projStartPicker"
                          [value]="parseMonthYear(proj.get('startDate')?.value)"
                          class="sr-only-date-input"
                          tabindex="-1"
                          aria-hidden="true">
                        <mat-datepicker-toggle matIconSuffix [for]="projStartPicker"></mat-datepicker-toggle>
                        <mat-datepicker
                          #projStartPicker
                          startView="multi-year"
                          [startAt]="parseMonthYear(proj.get('startDate')?.value)"
                          (monthSelected)="onMonthYearSelected($event, proj, 'startDate', projStartPicker)">
                        </mat-datepicker>
                        @if (proj.get('startDate')?.hasError('required')) {
                          <mat-error>Start month &amp; year is required</mat-error>
                        }
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>End Month &amp; Year</mat-label>
                        <input
                          matInput
                          formControlName="endDate"
                          placeholder="Select month &amp; year"
                          readonly
                          (click)="!proj.get('current')?.value && projEndPicker.open()"
                          [style.cursor]="proj.get('current')?.value ? 'default' : 'pointer'">
                        <input
                          [matDatepicker]="projEndPicker"
                          [value]="parseMonthYear(proj.get('endDate')?.value)"
                          class="sr-only-date-input"
                          tabindex="-1"
                          aria-hidden="true">
                        <mat-datepicker-toggle
                          matIconSuffix
                          [for]="projEndPicker"
                          [disabled]="!!proj.get('current')?.value">
                        </mat-datepicker-toggle>
                        <mat-datepicker
                          #projEndPicker
                          startView="multi-year"
                          [disabled]="!!proj.get('current')?.value"
                          [startAt]="parseMonthYear(proj.get('endDate')?.value)"
                          (monthSelected)="onMonthYearSelected($event, proj, 'endDate', projEndPicker)">
                        </mat-datepicker>
                        @if (proj.get('endDate')?.hasError('required')) {
                          <mat-error>End month &amp; year is required</mat-error>
                        }
                      </mat-form-field>
                      <div style="display:flex;align-items:center;padding-bottom:16px;">
                        <mat-checkbox formControlName="current">Ongoing project</mat-checkbox>
                      </div>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Description</mat-label>
                      <textarea matInput rows="2" formControlName="description"></textarea>
                    </mat-form-field>
                    <div class="rp-grid-2">
                      <mat-form-field appearance="outline">
                        <mat-label>Responsibilities (one per line)</mat-label>
                        <textarea matInput rows="3" formControlName="responsibilitiesText"></textarea>
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Achievements (one per line)</mat-label>
                        <textarea matInput rows="3" formControlName="achievementsText"></textarea>
                      </mat-form-field>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Technologies (comma-separated)</mat-label>
                      <input matInput formControlName="technologiesText">
                    </mat-form-field>
                  </div>
                }
              </div>
            </div>
          </mat-tab>

          <!-- Tab 5: Education, Certifications & Awards -->
          <mat-tab label="Education, Certs & Awards">
            <div class="tab-card array-stack">
              <div class="rp-card">
                <div class="section-bar">
                  <h2>Education</h2>
                  <button mat-stroked-button type="button" (click)="addEducation()">
                    <mat-icon>add</mat-icon> Add Education
                  </button>
                </div>
                <div formArrayName="education" class="array-stack">
                  @for (edu of educationArray.controls; track $index; let i = $index) {
                    <div [formGroupName]="i" class="sub-box">
                      <div class="section-bar">
                        <strong>Education #{{ i + 1 }}</strong>
                        <button mat-icon-button color="warn" type="button" (click)="educationArray.removeAt(i)">
                          <mat-icon>delete</mat-icon>
                        </button>
                      </div>
                      <div class="rp-grid-3">
                        <mat-form-field appearance="outline">
                          <mat-label>Institution</mat-label>
                          <input matInput formControlName="institution">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Degree</mat-label>
                          <input matInput formControlName="degree">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Field of Study</mat-label>
                          <input matInput formControlName="fieldOfStudy">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Start Date</mat-label>
                          <input matInput formControlName="startDate">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>End Date</mat-label>
                          <input matInput formControlName="endDate">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>GPA / Honors</mat-label>
                          <input matInput formControlName="gpa" placeholder="3.85">
                        </mat-form-field>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <div class="rp-card">
                <div class="section-bar">
                  <h2>Certifications</h2>
                  <button mat-stroked-button type="button" (click)="addCertification()">
                    <mat-icon>add</mat-icon> Add Certification
                  </button>
                </div>
                <div formArrayName="certifications" class="array-stack">
                  @for (cert of certificationsArray.controls; track $index; let i = $index) {
                    <div [formGroupName]="i" class="sub-box">
                      <div class="section-bar">
                        <strong>Certification #{{ i + 1 }}</strong>
                        <button mat-icon-button color="warn" type="button" (click)="certificationsArray.removeAt(i)">
                          <mat-icon>delete</mat-icon>
                        </button>
                      </div>
                      <div class="rp-grid-3">
                        <mat-form-field appearance="outline">
                          <mat-label>Certification Name</mat-label>
                          <input matInput formControlName="name">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Issuing Organization</mat-label>
                          <input matInput formControlName="issuingOrganization">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Issue Date</mat-label>
                          <input matInput formControlName="issueDate">
                        </mat-form-field>
                        <mat-form-field appearance="outline">
                          <mat-label>Credential ID</mat-label>
                          <input matInput formControlName="credentialId">
                        </mat-form-field>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <div class="rp-card rp-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>Awards &amp; Achievements (one per line)</mat-label>
                  <textarea matInput rows="4" formControlName="awardsText"></textarea>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Other Information (languages, clearance, work auth - one per line)</mat-label>
                  <textarea matInput rows="4" formControlName="otherText"></textarea>
                </mat-form-field>
              </div>
            </div>
          </mat-tab>
        </mat-tab-group>
      </form>

      <!-- Sticky Bottom Action Bar: Always visible on screen -->
      <div class="sticky-footer-bar">
        <div class="sticky-footer-left">
          <span class="rp-chip chip-match" style="display:inline-flex;align-items:center;gap:4px;">
            <mat-icon style="font-size:15px;width:15px;height:15px;">verified</mat-icon>
            Active: v{{ master()?.currentVersionNumber || 1 }}
          </span>
          @if (master()?.versionLabel) {
            <span class="rp-muted sticky-version-label">({{ master()!.versionLabel }})</span>
          }
        </div>
        <div class="rp-actions-row">
          <button mat-stroked-button type="button" (click)="showVersions.set(!showVersions())">
            <mat-icon>history</mat-icon>
            <span>Versions ({{ versions().length }})</span>
          </button>
          <button mat-stroked-button type="button" (click)="createNamedSnapshot()" [disabled]="saving() || !master()?.id">
            <mat-icon>bookmark_add</mat-icon>
            <span>Save Snapshot</span>
          </button>
          <button mat-flat-button color="primary" type="button" (click)="save()" [disabled]="saving()">
            <mat-icon>save</mat-icon>
            <span>{{ saving() ? 'Saving...' : 'Save Master Resume' }}</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .upload-zone {
      border: 2px dashed #cbd5e1;
      transition: border-color 0.15s, background 0.15s;
      &.dragging {
        border-color: #1e3a8a;
        background: #eff6ff;
      }
    }
    .compact-upload {
      margin-bottom: 12px;
      padding: 8px 14px;
    }
    .compact-upload-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .compact-upload-info {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      min-width: 260px;
    }
    .upload-icon-small {
      font-size: 24px;
      width: 24px;
      height: 24px;
      color: #1e3a8a;
      flex-shrink: 0;
    }
    .compact-upload-text {
      font-size: 0.84rem;
      strong {
        color: #0f172a;
      }
      span {
        margin-left: 6px;
      }
    }
    .compact-upload-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .compact-upload-btn {
      height: 32px;
      line-height: 32px;
      font-size: 0.82rem;
      padding: 0 12px;
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        margin-right: 4px;
      }
    }
    .compact-remove-btn {
      width: 32px;
      height: 32px;
      line-height: 32px;
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }
    .sticky-footer-bar {
      position: sticky;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(255, 255, 255, 0.97);
      backdrop-filter: blur(8px);
      border-top: 2px solid #e2e8f0;
      box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.1);
      padding: 10px 20px;
      margin-top: 18px;
      z-index: 50;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-radius: 8px 8px 0 0;
    }
    .sticky-footer-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sticky-version-label {
      font-size: 0.84rem;
    }
    .tab-card {
      margin-top: 16px;
    }
    .section-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
      h2 {
        margin: 0;
        font-size: 1.05rem;
      }
    }
    .versions-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .version-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      &.active {
        border-color: #93c5fd;
        background: #eff6ff;
      }
    }
    .quick-skill-add {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 12px;
    }
    .skills-grouped-wrap {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-top: 14px;
    }
    .skill-category-block {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
    }
    .category-header-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
    }
    .category-badge {
      font-weight: 600;
      font-size: 0.88rem;
      color: #1e3a8a;
      background: #e0e7ff;
      padding: 2px 10px;
      border-radius: 999px;
    }
    .category-count {
      font-size: 0.8rem;
      color: #64748b;
    }
    .skills-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .skill-chip-edit {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #ffffff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    }
    .chip-del-btn {
      width: 20px;
      height: 20px;
      min-width: 20px;
      min-height: 20px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      mat-icon {
        font-size: 15px;
        width: 15px;
        height: 15px;
        line-height: 15px;
        color: #94a3b8;
      }
      &:hover mat-icon {
        color: #ef4444;
      }
    }
    .mini-select-prof {
      width: 110px;
    }
    .no-skills-msg {
      padding: 18px 0;
    }
    .mini-select, .mini-input {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 4px 6px;
      font-size: 0.84rem;
      background: #ffffff;
    }
    .mini-input {
      width: 130px;
    }
    .array-stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .sr-only-date-input {
      position: absolute;
      width: 0;
      height: 0;
      opacity: 0;
      pointer-events: none;
    }
    .sub-box {
      padding: 14px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
    }
    .photo-manager-card {
      display: flex;
      align-items: center;
      gap: 18px;
      padding: 14px 18px;
      margin-bottom: 18px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
    }
    .avatar-preview-box {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      background: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border: 2px solid #cbd5e1;
      flex-shrink: 0;
    }
    .avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .avatar-placeholder-icon {
      font-size: 56px;
      width: 56px;
      height: 56px;
      color: #94a3b8;
    }
    .photo-controls {
      flex: 1;
    }
    .photo-title {
      font-weight: 600;
      font-size: 0.95rem;
      color: #0f172a;
    }
    .photo-btn-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
    }
    .inline-category-creator {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      margin-bottom: 14px;
      background: #f1f5f9;
      border-radius: 8px;
      border: 1px dashed #94a3b8;
    }
    .add-cat-toggle-btn {
      height: 48px;
      margin-bottom: 16px;
    }
  `],
})
export class MasterResumeComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly masterService = inject(MasterResumeService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly uploading = signal(false);
  readonly saving = signal(false);
  readonly deletingVersionId = signal<number | null>(null);
  readonly dragOver = signal(false);
  readonly showVersions = signal(false);
  readonly master = signal<MasterResume | null>(null);
  readonly versions = signal<MasterResumeVersionSummary[]>([]);
  readonly selectedTabIndex = signal<number>(0);

  newSkillCategory = 'BACKEND';
  newSkillName = '';
  newSkillProficiency = 'ADVANCED';
  readonly showAddCategory = signal(false);
  newCategoryName = '';

  skillCategories: { value: string; label: string }[] = [
    { value: 'PROGRAMMING_LANGUAGES', label: 'Languages' },
    { value: 'BACKEND', label: 'Backend' },
    { value: 'FRONTEND', label: 'Frontend' },
    { value: 'DATABASES', label: 'Databases' },
    { value: 'CLOUD', label: 'Cloud' },
    { value: 'DEVOPS', label: 'DevOps' },
    { value: 'TESTING', label: 'Testing' },
    { value: 'FRAMEWORKS', label: 'Frameworks' },
    { value: 'OTHER', label: 'Other' },
  ];

  readonly form = this.fb.group({
    versionLabel: ['Master v1'],
    personalDetails: this.fb.group({
      fullName: [''],
      email: [''],
      phone: [''],
      location: [''],
      linkedinUrl: [''],
      githubUrl: [''],
      portfolioUrl: [''],
      photoUrl: [''],
      includePhoto: [false],
    }),
    professionalSummary: [''],
    skills: this.fb.array<FormGroup>([]),
    experiences: this.fb.array<FormGroup>([]),
    projects: this.fb.array<FormGroup>([]),
    education: this.fb.array<FormGroup>([]),
    certifications: this.fb.array<FormGroup>([]),
    awardsText: [''],
    otherText: [''],
  });

  get skillsArray(): FormArray<FormGroup> {
    return this.form.get('skills') as FormArray<FormGroup>;
  }
  get experiencesArray(): FormArray<FormGroup> {
    return this.form.get('experiences') as FormArray<FormGroup>;
  }
  get projectsArray(): FormArray<FormGroup> {
    return this.form.get('projects') as FormArray<FormGroup>;
  }
  get educationArray(): FormArray<FormGroup> {
    return this.form.get('education') as FormArray<FormGroup>;
  }
  get certificationsArray(): FormArray<FormGroup> {
    return this.form.get('certifications') as FormArray<FormGroup>;
  }

  ngOnInit(): void {
    this.loadMasterResume();
  }

  loadMasterResume(): void {
    this.loading.set(true);
    this.masterService.getCurrent().subscribe({
      next: (data) => {
        this.applyMasterToForm(data);
        this.loading.set(false);
        this.loadVersions();
        this.checkAndApplyQueryParams();
      },
      error: () => this.loading.set(false),
    });
  }

  classifySkill(name: string): string {
    const n = (name || '').toLowerCase().trim();
    if (/\b(jasmine|karma|junit|mockito|jest|cypress|playwright|selenium|testng|vitest|tdd|protractor|testing|test)\b/i.test(n)) {
      return 'TESTING';
    }
    if (/\b(docker|kubernetes|k8s|ci\/cd|jenkins|gitlab|github actions|terraform|ansible|helm|prometheus|grafana|git|linux|maven|gradle|nginx)\b/i.test(n)) {
      return 'DEVOPS';
    }
    if (/\b(aws|azure|gcp|google cloud|serverless|lambda|s3|ec2|cloudflare|cloud)\b/i.test(n)) {
      return 'CLOUD';
    }
    if (/\b(mysql|postgresql|postgres|mongodb|redis|cassandra|elasticsearch|oracle|dynamodb|sqlite|mariadb|couchdb|neo4j|sql|liquibase|flyway)\b/i.test(n)) {
      return 'DATABASES';
    }
    if (/\b(angular|react|vue|svelte|nextjs|nuxt|redux|ngrx|rxjs|html|html5|css|css3|scss|sass|bootstrap|tailwind|angular material|webpack|vite)\b/i.test(n)) {
      return 'FRONTEND';
    }
    if (/\b(spring|spring boot|django|fastapi|flask|node|nodejs|express|nestjs|microservices|rest|restful|graphql|grpc)\b/i.test(n)) {
      return 'BACKEND';
    }
    if (/\b(java|python|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|scala|perl|bash|shell|typescript|javascript)\b/i.test(n)) {
      return 'PROGRAMMING_LANGUAGES';
    }
    return 'OTHER';
  }

  private checkAndApplyQueryParams(): void {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    const rawSkills = this.route.snapshot.queryParamMap.get('addSkills');
    const rawNotes = this.route.snapshot.queryParamMap.get('addNotes');

    let shouldClearParams = false;

    if (tabParam) {
      shouldClearParams = true;
      const t = tabParam.toLowerCase().trim();
      if (t === 'skills' || t === 'skill') this.selectedTabIndex.set(1);
      else if (t === 'experience' || t === 'experiences') this.selectedTabIndex.set(2);
      else if (t === 'projects' || t === 'project') this.selectedTabIndex.set(3);
      else if (t === 'education' || t === 'certs' || t === 'awards') this.selectedTabIndex.set(4);
      else if (t === 'summary' || t === 'personal') this.selectedTabIndex.set(0);
    }

    if (rawSkills && rawSkills.trim().length > 0) {
      shouldClearParams = true;
      const skillsToAdd = rawSkills
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const existingNames = new Set(
        this.skillsArray.controls
          .map((c) => (c.get('skillName')?.value || '').trim().toLowerCase())
          .filter(Boolean)
      );

      const newDistinctSkills: string[] = [];
      for (const s of skillsToAdd) {
        if (!existingNames.has(s.toLowerCase())) {
          existingNames.add(s.toLowerCase());
          newDistinctSkills.push(s);
          this.skillsArray.push(
            this.fb.group({
              category: [this.classifySkill(s), Validators.required],
              skillName: [s, Validators.required],
              proficiencyLevel: ['ADVANCED'],
            })
          );
        }
      }

      if (newDistinctSkills.length > 0) {
        this.masterService.addSkills(newDistinctSkills).subscribe({
          next: () => {
            this.toast.success(`Added ${newDistinctSkills.length} skill(s) directly to Master Resume!`);
          },
          error: (err) => {
            console.error('Failed to auto-persist skills from query param', err);
          },
        });
        this.selectedTabIndex.set(1);
      } else {
        this.selectedTabIndex.set(1);
        this.toast.info('Specified skills are already present in Master Resume.');
      }
    }

    if (rawNotes && rawNotes.trim().length > 0) {
      shouldClearParams = true;
      const notesToAdd = rawNotes.split('||').map((n) => n.trim()).filter(Boolean);
      const currentNotes = (this.form.get('otherText')?.value || '').trim();
      const existingSet = new Set(currentNotes.split('\n').map((l: string) => l.trim().toLowerCase()));
      const toAppend = notesToAdd.filter((n) => !existingSet.has(n.toLowerCase()));
      if (toAppend.length > 0) {
        const updated = currentNotes.length > 0
          ? `${currentNotes}\n${toAppend.join('\n')}`
          : toAppend.join('\n');
        this.form.get('otherText')?.setValue(updated);
        this.masterService.addNotes(toAppend).subscribe({
          next: () => {
            this.toast.success(`Added ${toAppend.length} note(s) directly to Master Resume!`);
          },
          error: (err) => console.error('Failed to auto-persist notes from query param', err),
        });
        if (!rawSkills) {
          this.selectedTabIndex.set(4);
        }
      }
    }

    if (shouldClearParams) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    }
  }

  loadVersions(): void {
    this.masterService.listVersions().subscribe({
      next: (list) => this.versions.set(list),
    });
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.uploadFile(file);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.uploadFile(file);
      input.value = '';
    }
  }

  uploadFile(file: File): void {
    this.uploading.set(true);
    this.masterService.uploadResume(file).subscribe({
      next: (extracted) => {
        this.uploading.set(false);
        this.applyMasterToForm(extracted);
        this.loadVersions();
        this.toast.success('Resume extracted! Review the fields below and click Save.');
      },
      error: () => this.uploading.set(false),
    });
  }

  addQuickSkills(): void {
    const raw = this.newSkillName.trim();
    if (!raw) return;
    raw.split(',').map((s) => s.trim()).filter(Boolean).forEach((name) => {
      this.skillsArray.push(
        this.fb.group({
          category: [this.newSkillCategory, Validators.required],
          skillName: [name, Validators.required],
          proficiencyLevel: [this.newSkillProficiency],
        })
      );
    });
    this.newSkillName = '';
  }

  addCustomCategory(): void {
    const raw = this.newCategoryName.trim();
    if (!raw) return;
    const value = raw.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const existing = this.skillCategories.find(
      (c) => c.value === value || c.label.toLowerCase() === raw.toLowerCase()
    );
    if (existing) {
      this.newSkillCategory = existing.value;
      this.toast.info(`Category "${existing.label}" is already available and selected`);
    } else {
      const newCat = { value, label: raw };
      const otherIdx = this.skillCategories.findIndex((c) => c.value === 'OTHER');
      if (otherIdx >= 0) {
        this.skillCategories.splice(otherIdx, 0, newCat);
      } else {
        this.skillCategories.push(newCat);
      }
      this.newSkillCategory = value;
      this.toast.success(`Category "${raw}" added successfully`);
    }
    this.newCategoryName = '';
    this.showAddCategory.set(false);
  }

  ensureCategoryRegistered(catRaw: string): void {
    if (!catRaw) return;
    const clean = catRaw.trim();
    const value = clean.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const exists = this.skillCategories.some(
      (c) => c.value === value || c.value === clean.toUpperCase()
    );
    if (!exists) {
      const otherIdx = this.skillCategories.findIndex((c) => c.value === 'OTHER');
      const label = clean
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      const newCat = { value, label: label || clean };
      if (otherIdx >= 0) {
        this.skillCategories.splice(otherIdx, 0, newCat);
      } else {
        this.skillCategories.push(newCat);
      }
    }
  }

  onPhotoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 2 * 1024 * 1024) {
        this.toast.error('Image must be under 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        this.form.get('personalDetails.photoUrl')?.setValue(dataUrl);
        this.form.get('personalDetails.includePhoto')?.setValue(true);
        this.toast.success('Profile photo updated');
      };
      reader.readAsDataURL(file);
    }
  }

  removePhoto(): void {
    this.form.get('personalDetails.photoUrl')?.setValue('');
    this.form.get('personalDetails.includePhoto')?.setValue(false);
    this.toast.info('Profile photo removed');
  }

  getSkillsForCategory(categoryValue: string): FormGroup[] {
    return (this.skillsArray.controls as FormGroup[]).filter((c) => {
      const val = (c.get('category')?.value || 'OTHER').toUpperCase();
      if (categoryValue === 'OTHER') {
        const knownValues = new Set(this.skillCategories.map((sc) => sc.value));
        return val === 'OTHER' || !knownValues.has(val);
      }
      return val === categoryValue;
    });
  }

  removeSkill(ctrl: FormGroup): void {
    const index = this.skillsArray.controls.indexOf(ctrl);
    if (index >= 0) {
      const name = ctrl.get('skillName')?.value || 'Skill';
      this.skillsArray.removeAt(index);
      this.toast.info(`Removed "${name}" from Technical Skills`);
    }
  }

  private readonly monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  addExperience(exp?: MasterExperience, prepend = !exp): void {
    const isCurrent = !!exp?.current;
    const group = this.fb.group({
      companyName: [exp?.companyName || '', Validators.required],
      jobTitle: [exp?.jobTitle || '', Validators.required],
      location: [exp?.location || ''],
      startDate: [exp?.startDate || '', Validators.required],
      endDate: [isCurrent ? 'Present' : exp?.endDate || '', isCurrent ? [] : [Validators.required]],
      current: [isCurrent],
      responsibilitiesText: [(exp?.responsibilities || []).join('\n')],
      achievementsText: [(exp?.achievements || []).join('\n')],
      technologiesText: [(exp?.technologies || []).join(', ')],
    });
    this.wireCurrentEndDateToggle(group);
    if (prepend) {
      this.experiencesArray.insert(0, group);
    } else {
      this.experiencesArray.push(group);
    }
  }

  addProject(proj?: MasterProject, prepend = !proj): void {
    const isCurrent = !!proj?.current;
    const group = this.fb.group({
      projectName: [proj?.projectName || '', Validators.required],
      role: [proj?.role || ''],
      projectUrl: [proj?.projectUrl || ''],
      startDate: [proj?.startDate || '', Validators.required],
      endDate: [isCurrent ? 'Present' : proj?.endDate || '', isCurrent ? [] : [Validators.required]],
      current: [isCurrent],
      description: [proj?.description || ''],
      responsibilitiesText: [(proj?.responsibilities || []).join('\n')],
      achievementsText: [(proj?.achievements || []).join('\n')],
      technologiesText: [(proj?.technologies || []).join(', ')],
    });
    this.wireCurrentEndDateToggle(group);
    if (prepend) {
      this.projectsArray.insert(0, group);
    } else {
      this.projectsArray.push(group);
    }
  }

  onMonthYearSelected(
    date: Date,
    group: FormGroup,
    field: 'startDate' | 'endDate',
    picker: MatDatepicker<Date>
  ): void {
    if (date instanceof Date && !Number.isNaN(date.getTime())) {
      const formatted = `${this.monthNames[date.getMonth()]} ${date.getFullYear()}`;
      group.get(field)?.setValue(formatted);
      group.get(field)?.markAsTouched();
      group.get(field)?.updateValueAndValidity();
    }
    picker.close();
  }

  parseMonthYear(value: string | null | undefined): Date {
    const raw = (value || '').trim();
    if (!raw || raw.toLowerCase() === 'present') {
      return new Date();
    }
    const named = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (named) {
      const idx = this.monthNames.findIndex((m) => m.toLowerCase() === named[1].slice(0, 3).toLowerCase());
      if (idx >= 0) {
        return new Date(Number(named[2]), idx, 1);
      }
    }
    const iso = raw.match(/^(\d{4})-(\d{1,2})/);
    if (iso) {
      return new Date(Number(iso[1]), Math.max(0, Number(iso[2]) - 1), 1);
    }
    const slash = raw.match(/^(\d{1,2})\/(\d{4})$/);
    if (slash) {
      return new Date(Number(slash[2]), Math.max(0, Number(slash[1]) - 1), 1);
    }
    const yearOnly = raw.match(/^(\d{4})$/);
    if (yearOnly) {
      return new Date(Number(yearOnly[1]), 0, 1);
    }
    return new Date();
  }

  private wireCurrentEndDateToggle(group: FormGroup): void {
    const endCtrl = group.get('endDate');
    group.get('current')?.valueChanges.subscribe((checked) => {
      if (!endCtrl) return;
      if (checked) {
        endCtrl.clearValidators();
        endCtrl.setValue('Present');
      } else {
        endCtrl.setValidators([Validators.required]);
        if ((endCtrl.value || '').trim().toLowerCase() === 'present') {
          endCtrl.setValue('');
        }
        endCtrl.markAsTouched();
      }
      endCtrl.updateValueAndValidity();
    });
  }

  addEducation(edu?: MasterEducation): void {
    this.educationArray.push(
      this.fb.group({
        institution: [edu?.institution || '', Validators.required],
        degree: [edu?.degree || '', Validators.required],
        fieldOfStudy: [edu?.fieldOfStudy || ''],
        location: [edu?.location || ''],
        startDate: [edu?.startDate || ''],
        endDate: [edu?.endDate || ''],
        gpa: [edu?.gpa || ''],
        honors: [edu?.honors || ''],
      })
    );
  }

  addCertification(cert?: MasterCertification): void {
    this.certificationsArray.push(
      this.fb.group({
        name: [cert?.name || '', Validators.required],
        issuingOrganization: [cert?.issuingOrganization || ''],
        issueDate: [cert?.issueDate || ''],
        expirationDate: [cert?.expirationDate || ''],
        credentialId: [cert?.credentialId || ''],
        credentialUrl: [cert?.credentialUrl || ''],
      })
    );
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please fill required fields in your experiences, projects, education, or certifications.');
      return;
    }
    this.saving.set(true);
    this.masterService.saveMasterResume(this.buildRequest(false)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.applyMasterToForm(saved);
        this.loadVersions();
        this.toast.success('Master resume saved cleanly!');
      },
      error: () => this.saving.set(false),
    });
  }

  createNamedSnapshot(): void {
    const label = prompt('Enter a label for this Master Resume snapshot:', `Master v${(this.master()?.currentVersionNumber || 1) + 1}`);
    if (!label) return;
    this.saving.set(true);
    this.masterService.createSnapshot(label).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.applyMasterToForm(saved);
        this.loadVersions();
        this.toast.success(`Snapshot "${label}" created`);
      },
      error: () => this.saving.set(false),
    });
  }

  activateVersion(versionId: number): void {
    this.masterService.activateVersion(versionId).subscribe({
      next: (activated) => {
        this.applyMasterToForm(activated);
        this.loadVersions();
        this.toast.success(`Activated v${activated.currentVersionNumber}`);
      },
    });
  }

  deleteVersion(version: MasterResumeVersionSummary): void {
    if (this.versions().length <= 1) {
      this.toast.error('Cannot delete the only remaining Master Resume version.');
      return;
    }
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: `Delete Version v${version.versionNumber}?`,
        message: `Permanently delete "${version.versionLabel || 'Snapshot'}"? This cannot be undone.`,
        confirmLabel: 'Delete Version',
        destructive: true,
      },
      width: '400px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.deletingVersionId.set(version.id);
      this.masterService.deleteVersion(version.id).subscribe({
        next: (updatedActive) => {
          this.deletingVersionId.set(null);
          this.applyMasterToForm(updatedActive);
          this.loadVersions();
          this.toast.success(`Deleted Master Resume v${version.versionNumber}`);
        },
        error: () => this.deletingVersionId.set(null),
      });
    });
  }

  deleteUploadedSource(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Uploaded File?',
        message: 'This removes the stored original resume file from server disk while keeping your structured Master Resume data intact.',
        confirmLabel: 'Remove File',
        destructive: true,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.masterService.deleteUploadedFile().subscribe({
          next: () => {
            this.toast.success('Uploaded file deleted');
            this.loadMasterResume();
          },
        });
      }
    });
  }

  removeExperience(index: number): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Work Experience?',
        message: `Remove "${this.experiencesArray.at(index)?.get('jobTitle')?.value || 'this role'}" from ${this.experiencesArray.at(index)?.get('companyName')?.value || 'your resume'}?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      width: '380px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.experiencesArray.removeAt(index);
        this.toast.success('Work experience removed');
      }
    });
  }

  removeProject(index: number): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Project?',
        message: `Remove "${this.projectsArray.at(index)?.get('projectName')?.value || 'this project'}"?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      width: '380px',
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) {
        this.projectsArray.removeAt(index);
        this.toast.success('Project removed');
      }
    });
  }

  private applyMasterToForm(data: MasterResume): void {
    this.master.set(data);
    this.form.patchValue({
      versionLabel: data.versionLabel || `Master v${data.currentVersionNumber}`,
      personalDetails: {
        fullName: data.personalDetails?.fullName || '',
        email: data.personalDetails?.email || '',
        phone: data.personalDetails?.phone || '',
        location: data.personalDetails?.location || '',
        linkedinUrl: data.personalDetails?.linkedinUrl || '',
        githubUrl: data.personalDetails?.githubUrl || '',
        portfolioUrl: data.personalDetails?.portfolioUrl || '',
        photoUrl: data.personalDetails?.photoUrl || '',
        includePhoto: !!data.personalDetails?.includePhoto,
      },
      professionalSummary: data.professionalSummary || '',
      awardsText: (data.awardsAndAchievements || []).join('\n'),
      otherText: (data.otherInformation || []).join('\n'),
    });

    this.skillsArray.clear();
    (data.skills || []).forEach((s) => {
      if (s.category) {
        this.ensureCategoryRegistered(s.category);
      }
      this.skillsArray.push(
        this.fb.group({
          category: [s.category || 'OTHER', Validators.required],
          skillName: [s.skillName || '', Validators.required],
          proficiencyLevel: [s.proficiencyLevel || 'ADVANCED'],
        })
      );
    });

    this.experiencesArray.clear();
    (data.experiences || []).forEach((e) => this.addExperience(e, false));

    this.projectsArray.clear();
    (data.projects || []).forEach((p) => this.addProject(p, false));

    this.educationArray.clear();
    (data.education || []).forEach((ed) => this.addEducation(ed));

    this.certificationsArray.clear();
    (data.certifications || []).forEach((c) => this.addCertification(c));
  }

  private buildRequest(createNewVersion: boolean): UpdateMasterResumeRequest {
    const v = this.form.getRawValue();
    return {
      versionLabel: v.versionLabel || undefined,
      createNewVersion,
      personalDetails: {
        fullName: v.personalDetails.fullName || '',
        email: v.personalDetails.email || '',
        phone: v.personalDetails.phone || undefined,
        location: v.personalDetails.location || undefined,
        linkedinUrl: v.personalDetails.linkedinUrl || undefined,
        githubUrl: v.personalDetails.githubUrl || undefined,
        portfolioUrl: v.personalDetails.portfolioUrl || undefined,
        photoUrl: v.personalDetails.photoUrl || undefined,
        includePhoto: !!v.personalDetails.includePhoto,
      },
      professionalSummary: v.professionalSummary || '',
      skills: this.skillsArray.controls.map((c, idx) => ({
        category: c.get('category')?.value,
        skillName: c.get('skillName')?.value,
        proficiencyLevel: c.get('proficiencyLevel')?.value,
        displayOrder: idx,
      })),
      experiences: this.experiencesArray.controls.map((c, idx) => ({
        companyName: c.get('companyName')?.value,
        jobTitle: c.get('jobTitle')?.value,
        location: c.get('location')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('current')?.value ? 'Present' : c.get('endDate')?.value,
        current: !!c.get('current')?.value,
        responsibilities: this.splitLines(c.get('responsibilitiesText')?.value),
        achievements: this.splitLines(c.get('achievementsText')?.value),
        technologies: this.splitCommas(c.get('technologiesText')?.value),
        displayOrder: idx,
      })),
      projects: this.projectsArray.controls.map((c, idx) => ({
        projectName: c.get('projectName')?.value,
        role: c.get('role')?.value,
        projectUrl: c.get('projectUrl')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('current')?.value ? 'Present' : c.get('endDate')?.value,
        current: !!c.get('current')?.value,
        description: c.get('description')?.value,
        responsibilities: this.splitLines(c.get('responsibilitiesText')?.value),
        achievements: this.splitLines(c.get('achievementsText')?.value),
        technologies: this.splitCommas(c.get('technologiesText')?.value),
        displayOrder: idx,
      })),
      education: this.educationArray.controls.map((c, idx) => ({
        institution: c.get('institution')?.value,
        degree: c.get('degree')?.value,
        fieldOfStudy: c.get('fieldOfStudy')?.value,
        location: c.get('location')?.value,
        startDate: c.get('startDate')?.value,
        endDate: c.get('endDate')?.value,
        gpa: c.get('gpa')?.value,
        honors: c.get('honors')?.value,
        displayOrder: idx,
      })),
      certifications: this.certificationsArray.controls.map((c, idx) => ({
        name: c.get('name')?.value,
        issuingOrganization: c.get('issuingOrganization')?.value,
        issueDate: c.get('issueDate')?.value,
        expirationDate: c.get('expirationDate')?.value,
        credentialId: c.get('credentialId')?.value,
        credentialUrl: c.get('credentialUrl')?.value,
        displayOrder: idx,
      })),
      awardsAndAchievements: this.splitLines(v.awardsText),
      otherInformation: this.splitLines(v.otherText),
    };
  }

  private splitLines(text: string | null | undefined): string[] {
    return (text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  private splitCommas(text: string | null | undefined): string[] {
    return (text || '').split(',').map((s) => s.trim()).filter(Boolean);
  }
}
