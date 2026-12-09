import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ResumePreviewComponent } from './resume-preview.component';

describe('ResumePreviewComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResumePreviewComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders German headings and labels when languageCode is de', () => {
    const fixture = TestBed.createComponent(ResumePreviewComponent);
    const comp = fixture.componentInstance;
    comp.languageCode = 'de';
    comp.contact = { fullName: 'Lukas Weber', email: 'lukas@example.com' };
    comp.professionalSummary = 'Erfahrener Java-Entwickler.';
    comp.sections = [
      {
        sectionType: 'SKILLS',
        sectionTitle: 'Technische Kompetenzen',
        displayOrder: 0,
        visible: true,
        content: { groups: [{ category: 'PROGRAMMING_LANGUAGES', skills: ['Java'] }] },
      },
      {
        sectionType: 'EXPERIENCE',
        sectionTitle: 'Berufserfahrung',
        displayOrder: 1,
        visible: true,
        content: {
          items: [
            {
              jobTitle: 'Senior Softwareentwickler',
              companyName: 'CloudScale',
              startDate: 'März 2021',
              endDate: '',
              current: true,
              bullets: ['Skalierbare Microservices entwickelt.'],
              technologies: ['Java', 'Spring Boot'],
            },
          ],
        },
      },
    ];
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('Berufliches Profil');
    expect(text).toContain('Programmiersprachen');
    expect(text).toContain('März 2021 - heute');
    expect(text).toContain('Technologien: Java, Spring Boot');
  });
});

