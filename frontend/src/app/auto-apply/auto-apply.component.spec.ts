import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { AutoApplyComponent } from './auto-apply.component';
import { AutoApplyService } from '../core/services/auto-apply.service';
import { JobService } from '../core/services/job.service';
import { ResumeService } from '../core/services/resume.service';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { TemplateService } from '../core/services/template.service';
import { LanguageService } from '../core/services/language.service';
import { TokenStorageService } from '../core/services/token-storage.service';
import { ToastService } from '../core/services/toast.service';
import { AutoApplyApplication, JobDescription } from '../core/models/api.models';

describe('AutoApplyComponent', () => {
  let autoApplySpy: jasmine.SpyObj<AutoApplyService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  const sampleApp: AutoApplyApplication = {
    id: 15,
    jobDescriptionId: 7,
    generatedResumeId: 21,
    coverLetterId: 9,
    sourceUrl: 'https://boards.greenhouse.io/northstarbank/jobs/123',
    applyUrl: 'https://boards.greenhouse.io/northstarbank/jobs/123#app',
    atsPlatform: 'GREENHOUSE',
    coPilotSupportNote: 'High Co-Pilot support',
    companyName: 'Northstar Bank',
    jobTitle: 'Senior Java Engineer',
    jobLocation: 'Berlin',
    estimatedAtsScore: 88,
    scrapeStatus: 'SCRAPED',
    scrapeMessage: 'Loaded from Greenhouse',
    status: 'READY_TO_APPLY',
    fillPayload: {
      candidate: {
        fullName: 'Alex Rivera',
        firstName: 'Alex',
        lastName: 'Rivera',
        email: 'alex@example.com',
        phone: '+49-12345',
        location: 'Berlin, Germany',
        city: 'Berlin',
        country: 'Germany',
        linkedinUrl: 'https://linkedin.com/in/alexrivera',
        githubUrl: 'https://github.com/alexrivera',
        portfolioUrl: '',
        headline: 'Senior Java Engineer',
        currentCompany: 'Horizontal Integration',
        currentTitle: 'Senior Software Engineer',
        yearsExperience: '6+',
        workAuthorization: 'EU Blue Card',
        requiresSponsorship: false,
        noticePeriod: '1 month',
        salaryExpectation: '90,000 EUR',
        willingToRelocate: true,
        remotePreference: 'Hybrid',
        summary: 'Experienced Java & Angular engineer',
        defaultCoverNote: '',
      },
      documents: {
        resumeId: 21,
        resumeTitle: 'Northstar Bank - Senior Java Engineer',
        resumePdfPath: '/api/v1/resumes/21/export/pdf',
        resumeDocxPath: '/api/v1/resumes/21/export/docx',
        resumeFilename: 'Alex_Rivera_Northstar_Bank.pdf',
        coverLetterId: 9,
        coverLetterTitle: 'Northstar Bank Cover Letter',
        coverLetterPdfPath: '/api/v1/cover-letters/9/export/pdf',
        coverLetterDocxPath: '/api/v1/cover-letters/9/export/docx',
        coverLetterFilename: 'Alex_Rivera_Northstar_Bank_cover.pdf',
        coverLetterPlainText: 'Dear Hiring Manager...',
      },
      customAnswersMap: {},
    },
    screeningQa: [
      {
        question: 'Why Northstar Bank?',
        answer: 'I build scalable Java systems.',
        confidence: 'HIGH',
        sourceBasis: 'Master Resume',
      },
    ],
    fieldsDetectedCount: 0,
    fieldsFilledCount: 0,
    notes: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    autoApplySpy = jasmine.createSpyObj('AutoApplyService', [
      'getProfile',
      'updateProfile',
      'inspectUrl',
      'prepare',
      'list',
      'getById',
      'answerQuestions',
      'updateStatus',
      'delete',
      'downloadExtensionZip',
    ]);

    autoApplySpy.getProfile.and.returnValue(
      of({
        id: 1,
        workAuthorization: 'EU Blue Card',
        requiresSponsorship: false,
        noticePeriod: '1 month',
        salaryExpectation: '90,000 EUR',
        willingToRelocate: true,
        remotePreference: 'Hybrid',
        yearsExperience: '6+',
        currentCompany: 'Horizontal Integration',
        currentTitle: 'Senior Software Engineer',
        city: 'Berlin',
        country: 'Germany',
        defaultCoverNote: '',
        customQaPairs: [],
      })
    );
    autoApplySpy.list.and.returnValue(
      of({
        items: [sampleApp],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        stats: { total: 1, readyToApply: 1, inReview: 0, applied: 0, needsAction: 0 },
      })
    );
    autoApplySpy.inspectUrl.and.returnValue(
      of({
        sourceUrl: 'https://boards.greenhouse.io/northstarbank/jobs/123',
        applyUrl: 'https://boards.greenhouse.io/northstarbank/jobs/123#app',
        atsPlatform: 'GREENHOUSE',
        coPilotSupportNote: 'High Co-Pilot support',
        scrapeStatus: 'SCRAPED',
        scrapeMessage: 'Loaded details from Greenhouse',
        companyName: 'Northstar Bank',
        jobTitle: 'Senior Java Engineer',
        jobLocation: 'Berlin',
        employmentType: 'Full-time',
        descriptionText: 'Java 17, Spring Boot 3, Angular 19 engineering role in Berlin.',
        detectedQuestions: ['Why Northstar Bank?'],
      })
    );
    autoApplySpy.prepare.and.returnValue(of(sampleApp));
    autoApplySpy.answerQuestions.and.returnValue(
      of({
        ...sampleApp,
        screeningQa: [
          ...sampleApp.screeningQa,
          { question: 'Notice period?', answer: '1 month', confidence: 'HIGH', sourceBasis: 'Applicant Profile Defaults' },
        ],
      })
    );
    autoApplySpy.updateStatus.and.returnValue(of({ ...sampleApp, status: 'APPLIED' }));

    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [AutoApplyComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AutoApplyService, useValue: autoApplySpy },
        { provide: JobService, useValue: jasmine.createSpyObj('JobService', ['getById']) },
        { provide: ResumeService, useValue: jasmine.createSpyObj('ResumeService', ['exportFile']) },
        { provide: CoverLetterService, useValue: jasmine.createSpyObj('CoverLetterService', ['exportFile']) },
        { provide: TemplateService, useValue: { list: () => of([]) } },
        { provide: LanguageService, useValue: { languages: () => [{ code: 'en', englishName: 'English', nativeName: 'English' }], loadLanguages: () => of([]) } },
        { provide: TokenStorageService, useValue: { getAccessToken: () => 'jwt-token', getUser: () => ({ id: 1, email: 'a@b.com', fullName: 'Test', role: 'USER' }) } },
        { provide: ToastService, useValue: toastSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ],
    }).compileComponents();
  });

  it('inspects URL, prepares Co-Pilot packet, and updates status', () => {
    const fixture = TestBed.createComponent(AutoApplyComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.formState.sourceUrl = 'https://boards.greenhouse.io/northstarbank/jobs/123';
    comp.inspectJobUrl();

    expect(autoApplySpy.inspectUrl).toHaveBeenCalledWith('https://boards.greenhouse.io/northstarbank/jobs/123');
    expect(comp.formState.companyName).toBe('Northstar Bank');
    expect(comp.detectedPlatform()).toBe('GREENHOUSE');

    comp.preparePacket();
    expect(autoApplySpy.prepare).toHaveBeenCalled();
    expect(comp.activeApp()?.id).toBe(15);

    comp.newQuestionInput = 'Notice period?';
    comp.draftExtraQuestion();
    expect(autoApplySpy.answerQuestions).toHaveBeenCalled();
    expect(comp.editableQa().length).toBe(2);

    comp.setAppStatus(15, 'APPLIED');
    expect(autoApplySpy.updateStatus).toHaveBeenCalledWith(15, 'APPLIED');
    expect(comp.activeApp()?.status).toBe('APPLIED');
  });

  it('leaves the source URL blank when a saved job has no URL', () => {
    const job: JobDescription = {
      id: 7,
      companyName: 'Northstar Bank',
      jobTitle: 'Senior Java Engineer',
      jobUrl: null,
      descriptionText: 'Java 17, Spring Boot 3 engineering role.',
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParamMap: convertToParamMap({ jobId: '7' }) } },
    });
    const jobSpy = TestBed.inject(JobService) as jasmine.SpyObj<JobService>;
    jobSpy.getById.and.returnValue(of(job));

    const fixture = TestBed.createComponent(AutoApplyComponent);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(jobSpy.getById).toHaveBeenCalledWith(7);
    expect(comp.formState.jobDescriptionId).toBe(7);
    expect(comp.formState.sourceUrl).toBe('');
    expect(comp.scrapeMessage()).toContain('Add the job posting or apply link');
  });
});
