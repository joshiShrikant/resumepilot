import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ResumeEditorComponent } from './resume-editor.component';
import { ResumeService } from '../core/services/resume.service';
import { MasterResumeService } from '../core/services/master-resume.service';
import { AiService } from '../core/services/ai.service';
import { TemplateService } from '../core/services/template.service';
import { UserService } from '../core/services/user.service';
import { ToastService } from '../core/services/toast.service';
import { GeneratedResume } from '../core/models/api.models';

describe('ResumeEditorComponent', () => {
  const sampleResume: GeneratedResume = {
    id: 1,
    jobDescriptionId: 5,
    masterResumeVersionId: 1,
    activeVersionId: 10,
    currentVersionNumber: 1,
    templateId: 1,
    template: {
      id: 1,
      templateKey: 'modern-professional',
      name: 'Modern Professional',
      description: 'Clean executive layout',
      category: 'MODERN',
      atsFriendly: true,
      layoutConfig: { accentColor: '#1E3A8A' },
      displayOrder: 1,
    },
    title: 'Stripe - Java Engineer',
    companyName: 'Stripe',
    jobTitle: 'Java Engineer',
    status: 'DRAFT',
    estimatedAtsScore: 82,
    contactInfo: { fullName: 'Priya Nair', email: 'priya@example.com' },
    professionalSummary: 'Original summary text.',
    sections: [
      {
        id: 1,
        sectionType: 'SKILLS',
        sectionTitle: 'Technical Skills',
        displayOrder: 0,
        visible: true,
        content: { groups: [{ category: 'BACKEND', skills: ['Java', 'Spring Boot'] }] },
      },
      {
        id: 2,
        sectionType: 'EXPERIENCE',
        sectionTitle: 'Experience',
        displayOrder: 1,
        visible: true,
        content: { items: [{ companyName: 'CloudScale', jobTitle: 'Engineer', bullets: ['Built APIs'] }] },
      },
    ],
    versions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let resumeSpy: jasmine.SpyObj<ResumeService>;
  let templateSpy: jasmine.SpyObj<TemplateService>;
  let userSpy: jasmine.SpyObj<UserService>;
  let toastSpy: jasmine.SpyObj<ToastService>;
  let masterSpy: jasmine.SpyObj<MasterResumeService>;
  let aiSpy: jasmine.SpyObj<AiService>;

  beforeEach(async () => {
    resumeSpy = jasmine.createSpyObj('ResumeService', ['update', 'regenerateSection', 'evaluate', 'exportFile']);
    templateSpy = jasmine.createSpyObj('TemplateService', ['list']);
    userSpy = jasmine.createSpyObj('UserService', ['getAccount']);
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);
    masterSpy = jasmine.createSpyObj('MasterResumeService', ['getCurrent']);
    aiSpy = jasmine.createSpyObj('AiService', ['getLatestAnalysis']);

    templateSpy.list.and.returnValue(of([sampleResume.template]));
    masterSpy.getCurrent.and.returnValue(of({} as any));
    aiSpy.getLatestAnalysis.and.returnValue(of({} as any));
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
      imports: [ResumeEditorComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ResumeService, useValue: resumeSpy },
        { provide: TemplateService, useValue: templateSpy },
        { provide: UserService, useValue: userSpy },
        { provide: ToastService, useValue: toastSpy },
        { provide: MasterResumeService, useValue: masterSpy },
        { provide: AiService, useValue: aiSpy },
      ],
    }).compileComponents();
  });

  it('supports undo/redo, section reordering, and AI suggestion accept/reject flow', () => {
    const fixture = TestBed.createComponent(ResumeEditorComponent);
    const comp = fixture.componentInstance;
    comp.embedded = true;
    comp.resumeInput = JSON.parse(JSON.stringify(sampleResume));
    fixture.detectChanges();

    // Edit summary -> Undo -> Redo
    comp.draftSummary = 'Manually revised summary.';
    comp.recordMutation();
    expect(comp.session.undoCount).toBe(1);

    comp.undo();
    expect(comp.draftSummary).toBe('Original summary text.');
    comp.redo();
    expect(comp.draftSummary).toBe('Manually revised summary.');

    // Reorder sections
    comp.moveSection(0, 1);
    expect(comp.draftSections[0].sectionType).toBe('EXPERIENCE');

    // AI regenerate -> Reject leaves text unchanged
    resumeSpy.regenerateSection.and.returnValue(
      of({
        sectionType: 'SUMMARY',
        actionType: 'ALIGN_JD',
        suggestedText: 'AI polished summary aligned to JD.',
        suggestedBullets: [],
        rationale: 'Aligned keywords cleanly',
        keywordsAligned: ['Java'],
        modelUsed: 'gemini-2.5-flash',
        promptVersion: 'summary.v1',
      })
    );

    comp.regenerateSummary('ALIGN_JD');
    expect(comp.pendingAiReview()).not.toBeNull();
    comp.rejectAiSuggestion();
    expect(comp.draftSummary).toBe('Manually revised summary.');

    // AI regenerate -> Accept applies suggestion
    comp.regenerateSummary('ALIGN_JD');
    comp.acceptAiSuggestion();
    expect(comp.draftSummary).toBe('AI polished summary aligned to JD.');
  });

  function createEmbedded() {
    const fixture = TestBed.createComponent(ResumeEditorComponent);
    const comp = fixture.componentInstance;
    comp.embedded = true;
    comp.resumeInput = JSON.parse(JSON.stringify(sampleResume));
    fixture.detectChanges();
    return comp;
  }

  it('imports missing master experiences into a section and records an undo step', () => {
    masterSpy.getCurrent.and.returnValue(
      of({
        experiences: [{ companyName: 'Brand New Co', jobTitle: 'Architect', current: false, responsibilities: ['Designed'], achievements: [], technologies: [] }],
      } as any)
    );
    const comp = createEmbedded();
    const expSection = comp.draftSections.find((s) => s.sectionType === 'EXPERIENCE')!;
    const before = (expSection.content['items'] as unknown[]).length;

    comp.importAllExperiencesFromMaster(expSection);

    expect((expSection.content['items'] as unknown[]).length).toBe(before + 1);
    expect(comp.session.undoCount).toBe(1);
    expect(toastSpy.success).toHaveBeenCalledWith('Imported 1 experience(s) from Master Resume');
  });

  it('pulls master and JD skills into a skills section', () => {
    masterSpy.getCurrent.and.returnValue(of({ skills: [{ skillName: 'Kafka', category: 'BACKEND' }] } as any));
    aiSpy.getLatestAnalysis.and.returnValue(of({ matchingSkills: ['Redis'] } as any));
    const comp = createEmbedded();
    comp.resume.set({ ...comp.resume()!, jobDescriptionId: 5 });
    const skills = { sectionType: 'SKILLS', sectionTitle: 'Skills', displayOrder: 9, visible: true, content: {} as Record<string, unknown> };

    comp.pullAllSkillsFromMasterAndJd(skills);

    expect(aiSpy.getLatestAnalysis).toHaveBeenCalledWith(5);
    expect(skills.content['groups']).toEqual([{ category: 'BACKEND', skills: ['Kafka', 'Redis'] }]);
    expect(toastSpy.success).toHaveBeenCalledWith('Pulled 2 skill(s) from Master Resume & JD');
  });

  it('routes section item AI actions to the right regenerate call', () => {
    const comp = createEmbedded();
    spyOn(comp, 'regenerateExperience');
    spyOn(comp, 'regenerateProject');
    comp.onSectionAiAction(1, { itemType: 'EXPERIENCE', itemIndex: 0, actionType: 'ALIGN_JD' });
    comp.onSectionAiAction(2, { itemType: 'PROJECTS', itemIndex: 3, actionType: 'MAKE_CONCISE' });
    expect(comp.regenerateExperience).toHaveBeenCalledWith(1, 0, 'ALIGN_JD');
    expect(comp.regenerateProject).toHaveBeenCalledWith(2, 3, 'MAKE_CONCISE');
  });
});

