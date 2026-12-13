import { Component, OnInit, inject, signal } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MasterResumeService } from '../core/services/master-resume.service';
import { ToastService } from '../core/services/toast.service';
import { ConfirmService } from '../core/services/confirm.service';
import { MasterResume, MasterResumeVersionSummary } from '../core/models/api.models';
import { MasterResumeFormService } from './master-resume-form.service';
import { MasterPersonalTabComponent } from './tabs/master-personal-tab.component';
import { MasterSkillsTabComponent } from './tabs/master-skills-tab.component';
import { MasterExperienceTabComponent } from './tabs/master-experience-tab.component';
import { MasterProjectsTabComponent } from './tabs/master-projects-tab.component';
import { MasterEducationTabComponent } from './tabs/master-education-tab.component';

/** Tab indexes, in template order. */
const TAB = { personal: 0, skills: 1, experience: 2, projects: 3, education: 4 } as const;

const TAB_ALIASES: Record<string, number> = {
  summary: TAB.personal,
  personal: TAB.personal,
  skills: TAB.skills,
  skill: TAB.skills,
  experience: TAB.experience,
  experiences: TAB.experience,
  projects: TAB.projects,
  project: TAB.projects,
  education: TAB.education,
  certs: TAB.education,
  awards: TAB.education,
};

/**
 * Master resume page: upload/parse, version history, save, and the tabbed
 * form (each tab is its own component sharing MasterResumeFormService).
 */
@Component({
  selector: 'app-master-resume',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTabsModule,
    MatTooltipModule,
    MasterPersonalTabComponent,
    MasterSkillsTabComponent,
    MasterExperienceTabComponent,
    MasterProjectsTabComponent,
    MasterEducationTabComponent,
  ],
  providers: [provideNativeDateAdapter(), MasterResumeFormService],
  templateUrl: './master-resume.component.html',
  styleUrl: './master-resume.component.scss',
})
export class MasterResumeComponent implements OnInit {
  private readonly masterService = inject(MasterResumeService);
  private readonly toast = inject(ToastService);
  private readonly confirmService = inject(ConfirmService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly masterForm = inject(MasterResumeFormService);
  readonly form = this.masterForm.form;

  readonly loading = signal(true);
  readonly uploading = signal(false);
  readonly saving = signal(false);
  readonly deletingVersionId = signal<number | null>(null);
  readonly dragOver = signal(false);
  readonly showVersions = signal(false);
  readonly master = signal<MasterResume | null>(null);
  readonly versions = signal<MasterResumeVersionSummary[]>([]);
  readonly selectedTabIndex = signal<number>(TAB.personal);

  ngOnInit(): void {
    this.loadMasterResume();
  }

  loadMasterResume(): void {
    this.loading.set(true);
    this.masterService.getCurrent().subscribe({
      next: (data) => {
        this.applyMaster(data);
        this.loading.set(false);
        this.loadVersions();
        this.applyQueryParams();
      },
      error: () => this.loading.set(false),
    });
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
        this.applyMaster(extracted);
        this.loadVersions();
        this.toast.success('Resume extracted! Review the fields below and click Save.');
      },
      error: () => this.uploading.set(false),
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please fill required fields in your experiences, projects, education, or certifications.');
      return;
    }
    this.saving.set(true);
    this.masterService.saveMasterResume(this.masterForm.toRequest(false)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.applyMaster(saved);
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
        this.applyMaster(saved);
        this.loadVersions();
        this.toast.success(`Snapshot "${label}" created`);
      },
      error: () => this.saving.set(false),
    });
  }

  activateVersion(versionId: number): void {
    this.masterService.activateVersion(versionId).subscribe({
      next: (activated) => {
        this.applyMaster(activated);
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
    this.confirmService
      .confirm(
        {
          title: `Delete Version v${version.versionNumber}?`,
          message: `Permanently delete "${version.versionLabel || 'Snapshot'}"? This cannot be undone.`,
          confirmLabel: 'Delete Version',
          destructive: true,
        },
        { width: '400px' }
      )
      .pipe(
        tap(() => this.deletingVersionId.set(version.id)),
        switchMap(() => this.masterService.deleteVersion(version.id))
      )
      .subscribe({
        next: (updatedActive) => {
          this.deletingVersionId.set(null);
          this.applyMaster(updatedActive);
          this.loadVersions();
          this.toast.success(`Deleted Master Resume v${version.versionNumber}`);
        },
        error: () => this.deletingVersionId.set(null),
      });
  }

  deleteUploadedSource(): void {
    this.confirmService
      .confirm({
        title: 'Remove Uploaded File?',
        message: 'This removes the stored original resume file from server disk while keeping your structured Master Resume data intact.',
        confirmLabel: 'Remove File',
        destructive: true,
      })
      .pipe(switchMap(() => this.masterService.deleteUploadedFile()))
      .subscribe(() => {
        this.toast.success('Uploaded file deleted');
        this.loadMasterResume();
      });
  }

  private applyMaster(data: MasterResume): void {
    this.master.set(data);
    this.masterForm.load(data);
  }

  /**
   * Handles deep links: ?tab=skills, ?addSkills=a,b and ?addNotes=x||y.
   * New skills/notes are added to the form and persisted immediately; the
   * query params are then cleared.
   */
  private applyQueryParams(): void {
    const params = this.route.snapshot.queryParamMap;
    const tabParam = params.get('tab');
    const rawSkills = params.get('addSkills');
    const rawNotes = params.get('addNotes');
    let shouldClearParams = false;

    if (tabParam) {
      shouldClearParams = true;
      const idx = TAB_ALIASES[tabParam.toLowerCase().trim()];
      if (idx !== undefined) this.selectedTabIndex.set(idx);
    }

    if (rawSkills && rawSkills.trim().length > 0) {
      shouldClearParams = true;
      const requested = rawSkills.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
      const added = this.masterForm.mergeSkills(requested);
      if (added.length > 0) {
        this.masterService.addSkills(added).subscribe({
          next: () => this.toast.success(`Added ${added.length} skill(s) directly to Master Resume!`),
          error: (err) => console.error('Failed to auto-persist skills from query param', err),
        });
      } else {
        this.toast.info('Specified skills are already present in Master Resume.');
      }
      this.selectedTabIndex.set(TAB.skills);
    }

    if (rawNotes && rawNotes.trim().length > 0) {
      shouldClearParams = true;
      const added = this.masterForm.appendNotes(rawNotes.split('||').map((n) => n.trim()).filter(Boolean));
      if (added.length > 0) {
        this.masterService.addNotes(added).subscribe({
          next: () => this.toast.success(`Added ${added.length} note(s) directly to Master Resume!`),
          error: (err) => console.error('Failed to auto-persist notes from query param', err),
        });
        if (!rawSkills) {
          this.selectedTabIndex.set(TAB.education);
        }
      }
    }

    if (shouldClearParams) {
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }
}
