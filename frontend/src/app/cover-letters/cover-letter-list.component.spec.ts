import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { CoverLetterListComponent } from './cover-letter-list.component';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { JobService } from '../core/services/job.service';
import { ResumeService } from '../core/services/resume.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { TemplateService } from '../core/services/template.service';
import { ToastService } from '../core/services/toast.service';

describe('CoverLetterListComponent', () => {
  let coverSpy: jasmine.SpyObj<CoverLetterService>;
  let jobSpy: jasmine.SpyObj<JobService>;
  let resumeSpy: jasmine.SpyObj<ResumeService>;
  let masterSpy: jasmine.SpyObj<MasterResumeService>;
  let templateSpy: jasmine.SpyObj<TemplateService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    coverSpy = jasmine.createSpyObj('CoverLetterService', [
      'list',
      'generate',
      'translate',
      'duplicate',
      'delete',
      'exportFile',
      'triggerBlobDownload',
    ]);
    jobSpy = jasmine.createSpyObj('JobService', ['list']);
    resumeSpy = jasmine.createSpyObj('ResumeService', ['list']);
    masterSpy = jasmine.createSpyObj('MasterResumeService', ['listVersions']);
    templateSpy = jasmine.createSpyObj('TemplateService', ['list']);
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    coverSpy.list.and.returnValue(
      of({
        items: [
          {
            id: 5,
            jobDescriptionId: 11,
            generatedResumeId: 31,
            templateId: 1,
            templateName: 'Modern Professional',
            title: 'Siemens - Java Engineer [DE]',
            companyName: 'Siemens',
            jobTitle: 'Java Engineer',
            languageCode: 'de',
            tone: 'FORMAL',
            status: 'DRAFT',
            currentVersionNumber: 1,
            createdAt: new Date().toISOString(),
          },
        ],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
    );
    jobSpy.list.and.returnValue(
      of({
        items: [
          {
            id: 11,
            companyName: 'Siemens',
            jobTitle: 'Java Engineer',
            descriptionText: 'Java + Spring Boot',
            status: 'ACTIVE',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        page: 0,
        size: 50,
        totalElements: 1,
        totalPages: 1,
        first: true,
        last: true,
      })
    );
    resumeSpy.list.and.returnValue(
      of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0, first: true, last: true })
    );
    masterSpy.listVersions.and.returnValue(of([]));
    templateSpy.list.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [CoverLetterListComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CoverLetterService, useValue: coverSpy },
        { provide: JobService, useValue: jobSpy },
        { provide: ResumeService, useValue: resumeSpy },
        { provide: MasterResumeService, useValue: masterSpy },
        { provide: TemplateService, useValue: templateSpy },
        { provide: ToastService, useValue: toastSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ],
    }).compileComponents();
  });

  it('loads localized cover letters and dispatches German cover letter generation', () => {
    const fixture = TestBed.createComponent(CoverLetterListComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.letters().length).toBe(1);
    expect(comp.letters()[0].languageCode).toBe('de');

    coverSpy.generate.and.returnValue(
      of({
        id: 8,
        jobDescriptionId: 11,
        masterResumeVersionId: 1,
        activeVersionId: 1,
        currentVersionNumber: 1,
        templateId: 1,
        template: {
          id: 1,
          templateKey: 'modern-professional',
          name: 'Modern Professional',
          description: '',
          category: 'MODERN',
          atsFriendly: true,
          layoutConfig: {},
          displayOrder: 1,
        },
        title: 'Siemens - Java Engineer [DE]',
        companyName: 'Siemens',
        jobTitle: 'Java Engineer',
        languageCode: 'de',
        tone: 'FORMAL',
        status: 'DRAFT',
        contactInfo: { fullName: 'Lukas Weber', email: 'lukas@example.com' },
        subjectLine: 'Bewerbung als Java Engineer',
        salutation: 'Sehr geehrte Damen und Herren,',
        openingParagraph: 'Mit großem Interesse...',
        bodyParagraphs: ['Text'],
        closingParagraph: 'Vielen Dank...',
        signOff: 'Mit freundlichen Grüßen',
        signatureName: 'Lukas Weber',
        keywordsHighlighted: ['Java'],
        versions: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    );

    comp.selectedJobId = 11;
    comp.targetLanguage = 'de';
    comp.tone = 'FORMAL';
    comp.generate();

    expect(coverSpy.generate).toHaveBeenCalledWith(
      jasmine.objectContaining({
        jobDescriptionId: 11,
        targetLanguage: 'de',
        tone: 'FORMAL',
      })
    );
  });
});
