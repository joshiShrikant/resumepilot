import { Component, OnInit, inject, signal } from '@angular/core';
import { switchMap } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { PageEvent } from '@angular/material/paginator';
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
} from '../core/models/api.models';
import { buildDownloadFilename } from '../core/utils/filename';
import { FileDownloadService } from '../core/services/file-download.service';
import { ConfirmService } from '../core/services/confirm.service';
import { copyToClipboard, emptyLaunchpadForm } from './auto-apply.utils';
import { LaunchpadFormComponent } from './parts/launchpad-form.component';
import { ReviewDeskComponent } from './parts/review-desk.component';
import { ApplicationTrackerComponent } from './parts/application-tracker.component';
import { ProfileDefaultsComponent } from './parts/profile-defaults.component';
import { ExtensionSetupComponent } from './parts/extension-setup.component';

@Component({
  selector: 'app-auto-apply',
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatProgressBarModule,
    LaunchpadFormComponent,
    ReviewDeskComponent,
    ApplicationTrackerComponent,
    ProfileDefaultsComponent,
    ExtensionSetupComponent,
  ],
  templateUrl: './auto-apply.component.html',
  styleUrl: './auto-apply.component.scss',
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
  private readonly fileDownload = inject(FileDownloadService);
  private readonly route = inject(ActivatedRoute);
  private readonly confirmService = inject(ConfirmService);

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

  formState = emptyLaunchpadForm();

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
          this.formState.sourceUrl = job.jobUrl || '';
          this.formState.applyUrl = job.jobUrl || '';
          this.formState.companyName = job.companyName;
          this.formState.jobTitle = job.jobTitle;
          this.formState.jobLocation = job.jobLocation || '';
          this.formState.employmentType = job.employmentType || '';
          this.formState.descriptionText = job.descriptionText || '';
          this.scrapeStatus.set('LOADED_FROM_JOB');
          this.scrapeMessage.set(
            job.jobUrl
              ? `Loaded saved job "${job.jobTitle}" at ${job.companyName}.`
              : `Loaded saved job "${job.jobTitle}" at ${job.companyName}. Add the job posting or apply link to continue.`
          );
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
    this.confirmService
      .confirm({
        title: 'Delete Auto-Apply Entry?',
        message: `Remove "${item.jobTitle}" at ${item.companyName} from Auto-Apply tracker? Your saved Master/Tailored resumes stay intact.`,
        confirmLabel: 'Delete',
        destructive: true,
      })
      .pipe(switchMap(() => this.autoApplyService.delete(item.id)))
      .subscribe(() => {
        if (this.activeApp()?.id === item.id) {
          this.activeApp.set(null);
        }
        this.loadApplications(this.pageIndex());
        this.toast.success('Entry deleted');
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
    const fallback = buildDownloadFilename(app.fillPayload?.candidate?.fullName, app.companyName || app.jobTitle, format);
    this.fileDownload.download(this.resumeService.exportFile(resumeId, format), fallback).subscribe();
  }

  downloadCover(coverLetterId: number, format: 'pdf' | 'docx', app: AutoApplyApplication): void {
    const fallback = buildDownloadFilename(app.fillPayload?.candidate?.fullName, `${app.companyName}_cover`, format);
    this.fileDownload.download(this.coverLetterService.exportFile(coverLetterId, format), fallback).subscribe();
  }

  downloadExtension(): void {
    this.fileDownload
      .download(this.autoApplyService.downloadExtensionZip(), 'ResumePilot-CoPilot-Extension.zip')
      .subscribe();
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
    copyToClipboard(this.toast, label, value);
  }

  resetForm(): void {
    this.formState = emptyLaunchpadForm();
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
