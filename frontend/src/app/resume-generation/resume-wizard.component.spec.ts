import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ResumeWizardComponent } from './resume-wizard.component';
import { JobService } from '../core/services/job.service';
import { AiService } from '../core/services/ai.service';
import { ResumeService } from '../core/services/resume.service';
import { TemplateService } from '../core/services/template.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { UserService } from '../core/services/user.service';
import { ToastService } from '../core/services/toast.service';
import { GeneratedResume, JobAnalysis, JobDescription } from '../core/models/api.models';

describe('ResumeWizardComponent', () => {
  const sampleJob: JobDescription = {
    id: 11,
    companyName: 'Stripe',
    jobTitle: 'Senior Java Engineer',
    jobLocation: 'Remote',
    employmentType: 'Full-Time',
    descriptionText: 'Seeking an experienced Java, Spring Boot, Angular, and MySQL engineer for payments.',
    additionalInstructions: 'Highlight resiliency work',
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const sampleAnalysis: JobAnalysis = {
    id: 21,
    jobDescriptionId: 11,
    masterResumeVersionId: 1,
    estimatedAtsScore: 81,
    scoreDisclaimer: 'Estimated compatibility indicator only — not an official score from any external ATS platform.',
    requiredExperienceSummary: '5+ years Java backend systems',
    preferredExperienceSummary: 'Payments domain experience',
    educationRequirements: 'BS in Computer Science',
    experienceAlignmentSummary: 'Strong match on Java services',
    keywordCoveragePct: 75,
    matchingSkills: ['Java', 'Spring Boot'],
    missingSkills: ['Kafka'],
    partialMatchingSkills: ['AWS'],
    relevantExperiences: ['CloudScale — Senior Engineer'],
    relevantProjects: ['Payments Ledger'],
    importantAtsKeywords: ['Java', 'Spring Boot', 'MySQL', 'Microservices'],
    softSkills: ['Cross-functional collaboration'],
    domainKnowledge: ['Payments'],
    responsibilities: ['Design fault-tolerant microservices'],
    leadershipRequirements: ['Mentor engineers'],
    potentialGaps: ['No verified Kafka experience on Master Resume'],
    improvementSuggestions: ['Emphasize existing Spring Boot APIs'],
    requiredSkillsBreakdown: [],
    aiModel: 'gemini-2.5-flash',
    promptVersion: 'jd.v1',
    createdAt: new Date().toISOString(),
  };

  const sampleTemplate = {
    id: 1,
    templateKey: 'modern-professional',
    name: 'Modern Professional',
    description: 'Clean executive layout',
    category: 'PROFESSIONAL',
    atsFriendly: true,
    layoutConfig: { accentColor: '#1E3A8A' },
    displayOrder: 1,
  };

  const sampleGenerated: GeneratedResume = {
    id: 31,
    jobDescriptionId: 11,
    masterResumeVersionId: 1,
    activeVersionId: 100,
    currentVersionNumber: 1,
    templateId: 1,
    template: sampleTemplate,
    title: 'Stripe - Senior Java Engineer',
    companyName: 'Stripe',
    jobTitle: 'Senior Java Engineer',
    status: 'DRAFT',
    estimatedAtsScore: 84,
    contactInfo: { fullName: 'Priya Nair', email: 'priya@example.com' },
    professionalSummary: 'Experienced Java and Spring Boot engineer.',
    sections: [
      {
        id: 1,
        sectionType: 'SKILLS',
        sectionTitle: 'Technical Skills',
        displayOrder: 0,
        visible: true,
        content: { groups: [{ category: 'BACKEND', skills: ['Java', 'Spring Boot'] }] },
      },
    ],
    versions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let jobSpy: jasmine.SpyObj<JobService>;
  let aiSpy: jasmine.SpyObj<AiService>;
  let resumeSpy: jasmine.SpyObj<ResumeService>;
  let templateSpy: jasmine.SpyObj<TemplateService>;
  let masterSpy: jasmine.SpyObj<MasterResumeService>;
  let userSpy: jasmine.SpyObj<UserService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    jobSpy = jasmine.createSpyObj('JobService', ['list', 'getById', 'create', 'update']);
    aiSpy = jasmine.createSpyObj('AiService', ['matchResume', 'getLatestAnalysis']);
    resumeSpy = jasmine.createSpyObj('ResumeService', [
      'generate',
      'update',
      'regenerateSection',
      'evaluate',
      'exportFile',
      'listExports',
      'triggerBlobDownload',
    ]);
    templateSpy = jasmine.createSpyObj('TemplateService', ['list']);
    masterSpy = jasmine.createSpyObj('MasterResumeService', ['listVersions', 'addSkills', 'addNotes']);
    userSpy = jasmine.createSpyObj('UserService', ['getAccount']);
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    jobSpy.list.and.returnValue(
      of({ items: [sampleJob], page: 0, size: 50, totalElements: 1, totalPages: 1, first: true, last: true })
    );
    jobSpy.create.and.returnValue(of(sampleJob));
    aiSpy.matchResume.and.returnValue(of(sampleAnalysis));
    resumeSpy.generate.and.returnValue(of(sampleGenerated));
    resumeSpy.update.and.returnValue(of({ ...sampleGenerated, templateId: 2 }));
    resumeSpy.listExports.and.returnValue(of([]));
    templateSpy.list.and.returnValue(
      of([sampleTemplate, { ...sampleTemplate, id: 2, templateKey: 'classic-ats-friendly', name: 'Classic ATS Friendly' }])
    );
    masterSpy.listVersions.and.returnValue(
      of([{
        id: 1,
        versionNumber: 1,
        versionLabel: 'Master v1',
        current: true,
        sourceType: 'MANUAL',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }])
    );
    masterSpy.addSkills.and.returnValue(of({} as any));
    masterSpy.addNotes.and.returnValue(of({} as any));
    userSpy.getAccount.and.returnValue(
      of({
        id: 1,
        email: 'priya@example.com',
        fullName: 'Priya Nair',
        role: 'ROLE_USER',
        profile: { fullName: 'Priya Nair', email: 'priya@example.com' },
        settings: {
          defaultTemplateId: 1,
          autosaveEnabled: false,
          autosaveIntervalSec: 15,
          preferredAiTone: 'PROFESSIONAL',
          includeAtsWarnings: true,
        },
      })
    );

    await TestBed.configureTestingModule({
      imports: [ResumeWizardComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: JobService, useValue: jobSpy },
        { provide: AiService, useValue: aiSpy },
        { provide: ResumeService, useValue: resumeSpy },
        { provide: TemplateService, useValue: templateSpy },
        { provide: MasterResumeService, useValue: masterSpy },
        { provide: UserService, useValue: userSpy },
        { provide: ToastService, useValue: toastSpy },
      ],
    }).compileComponents();
  });

  it('saves job, runs JD analysis, generates resume, and switches template cleanly', () => {
    const fixture = TestBed.createComponent(ResumeWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.jobForm.patchValue({
      companyName: 'Stripe',
      jobTitle: 'Senior Java Engineer',
      descriptionText: 'Seeking an experienced Java, Spring Boot, Angular, and MySQL engineer for payments.',
    });

    const stepperMock = { next: jasmine.createSpy('next') } as unknown as NonNullable<typeof comp.stepper>;
    comp.saveJobAndAnalyze(stepperMock);

    expect(jobSpy.create).toHaveBeenCalled();
    expect(aiSpy.matchResume).toHaveBeenCalledWith(11, 1);
    expect(comp.analysis()?.estimatedAtsScore).toBe(81);
    expect(stepperMock.next).toHaveBeenCalled();

    comp.generateResume(stepperMock);
    expect(resumeSpy.generate).toHaveBeenCalled();
    expect(comp.generatedResume()?.id).toBe(31);

    comp.switchTemplate(2);
    expect(resumeSpy.update).toHaveBeenCalledWith(31, { templateId: 2, createNewVersion: false });
    expect(comp.generatedResume()?.templateId).toBe(2);
  });

  it('can skip Step 2 directly to Step 3 (Skill Match)', () => {
    const fixture = TestBed.createComponent(ResumeWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.jobForm.patchValue({
      companyName: 'Stripe',
      jobTitle: 'Senior Java Engineer',
      descriptionText: 'Seeking an experienced Java, Spring Boot, Angular, and MySQL engineer for payments.',
    });

    const stepperMock = { selectedIndex: 0, next: jasmine.createSpy('next') } as any;
    comp.saveJobAndAnalyze(stepperMock, true);

    expect(jobSpy.create).toHaveBeenCalled();
    expect(aiSpy.matchResume).toHaveBeenCalled();
    expect(stepperMock.selectedIndex).toBe(2);
  });

  it('can skip Step 4 directly to Step 5 (Editor)', () => {
    const fixture = TestBed.createComponent(ResumeWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.selectedJobId = 11;
    const stepperMock = { selectedIndex: 2, next: jasmine.createSpy('next') } as any;

    comp.quickGenerateAndSkip(stepperMock);

    expect(resumeSpy.generate).toHaveBeenCalled();
    expect(comp.generatedResume()?.id).toBe(31);
    expect(stepperMock.selectedIndex).toBe(4);
  });

  it('persists suggestions to master notes via onAddSuggestionToMaster', () => {
    const fixture = TestBed.createComponent(ResumeWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.onAddSuggestionToMaster('Highlight mentoring junior engineers');

    expect(masterSpy.addNotes).toHaveBeenCalledWith(['Highlight mentoring junior engineers']);
    expect(toastSpy.success).toHaveBeenCalledWith('Note added directly to Master Resume!');
  });
});
