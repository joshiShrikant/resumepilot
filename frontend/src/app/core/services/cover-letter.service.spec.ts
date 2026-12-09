import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoverLetterService } from './cover-letter.service';

describe('CoverLetterService', () => {
  let service: CoverLetterService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CoverLetterService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('generates and translates cover letters via REST API', () => {
    service
      .generate({
        jobDescriptionId: 7,
        targetLanguage: 'de',
        tone: 'FORMAL',
      })
      .subscribe((cl) => {
        expect(cl.id).toBe(42);
        expect(cl.languageCode).toBe('de');
      });

    const genReq = httpMock.expectOne('/api/v1/cover-letters/generate');
    expect(genReq.request.method).toBe('POST');
    expect(genReq.request.body.targetLanguage).toBe('de');
    genReq.flush({
      success: true,
      data: {
        id: 42,
        jobDescriptionId: 7,
        activeVersionId: 1,
        currentVersionNumber: 1,
        templateId: 1,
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
        bodyParagraphs: ['CloudScale Systems'],
        closingParagraph: 'Vielen Dank...',
        signOff: 'Mit freundlichen Grüßen',
        signatureName: 'Lukas Weber',
        keywordsHighlighted: ['Java'],
        versions: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
    });

    service
      .translate(42, { targetLanguage: 'fr', mode: 'NEW_COPY', preserveTechTermsAndCompanyNames: true })
      .subscribe((fr) => {
        expect(fr.languageCode).toBe('fr');
      });

    const trReq = httpMock.expectOne('/api/v1/cover-letters/42/translate');
    expect(trReq.request.method).toBe('POST');
    trReq.flush({
      success: true,
      data: { id: 43, languageCode: 'fr' },
      timestamp: new Date().toISOString(),
    });
  });

  it('requests DOCX and PDF blob exports', () => {
    service.exportFile(42, 'pdf', 10).subscribe((resp) => {
      expect(resp.body).toBeTruthy();
    });

    const req = httpMock.expectOne('/api/v1/cover-letters/42/export/pdf?versionId=10');
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['%PDF-1.4']));
  });
});

