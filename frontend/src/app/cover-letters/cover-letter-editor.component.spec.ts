import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { CoverLetterEditorComponent } from './cover-letter-editor.component';
import { CoverLetterService } from '../core/services/cover-letter.service';
import { TemplateService } from '../core/services/template.service';
import { UserService } from '../core/services/user.service';
import { ToastService } from '../core/services/toast.service';
import { CoverLetter } from '../core/models/api.models';

describe('CoverLetterEditorComponent', () => {
  const letter = {
    id: 4,
    jobDescriptionId: 2,
    masterResumeVersionId: 1,
    activeVersionId: 10,
    currentVersionNumber: 1,
    templateId: 1,
    template: { id: 1, name: 'Classic', layoutConfig: {} },
    title: 'Acme letter',
    companyName: 'Acme',
    jobTitle: 'Dev',
    languageCode: 'en',
    tone: 'PROFESSIONAL',
    status: 'DRAFT',
    contactInfo: { fullName: 'Priya Nair', email: 'p@example.com' },
    subjectLine: 'Application',
    salutation: 'Dear team,',
    openingParagraph: 'Opening',
    bodyParagraphs: ['First', 'Second'],
    closingParagraph: 'Closing',
    signOff: 'Regards,',
    signatureName: 'Priya',
    keywordsHighlighted: [],
    versions: [],
  } as unknown as CoverLetter;

  let letterSpy: jasmine.SpyObj<CoverLetterService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    letterSpy = jasmine.createSpyObj('CoverLetterService', ['getById', 'update', 'improve', 'exportFile']);
    letterSpy.getById.and.returnValue(of(JSON.parse(JSON.stringify(letter))));
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);
    const templateSpy = jasmine.createSpyObj('TemplateService', ['list']);
    templateSpy.list.and.returnValue(of([letter.template]));
    const userSpy = jasmine.createSpyObj('UserService', ['getAccount']);
    userSpy.getAccount.and.returnValue(of({ settings: { autosaveEnabled: false, autosaveIntervalSec: 15 } }));

    await TestBed.configureTestingModule({
      imports: [CoverLetterEditorComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: '4' })), snapshot: { queryParamMap: convertToParamMap({}) } },
        },
        { provide: CoverLetterService, useValue: letterSpy },
        { provide: TemplateService, useValue: templateSpy },
        { provide: UserService, useValue: userSpy },
        { provide: ToastService, useValue: toastSpy },
      ],
    }).compileComponents();
  });

  function create() {
    const fixture = TestBed.createComponent(CoverLetterEditorComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('loads the letter from the route and edits body paragraphs with undo', () => {
    const comp = create();
    expect(letterSpy.getById).toHaveBeenCalledWith(4, undefined);
    expect(comp.draft.bodyParagraphs).toEqual(['First', 'Second']);

    comp.moveBodyParagraph(0, 1);
    comp.addBodyParagraph();
    expect(comp.draft.bodyParagraphs).toEqual(['Second', 'First', '']);
    expect(comp.dirty()).toBeTrue();

    comp.undo();
    comp.undo();
    expect(comp.draft.bodyParagraphs).toEqual(['First', 'Second']);

    comp.removeBodyParagraph(0);
    comp.removeBodyParagraph(0);
    expect(comp.draft.bodyParagraphs).toEqual(['Second']);
  });

  it('applies only the parts an AI refinement returned', () => {
    const comp = create();
    letterSpy.improve.and.returnValue(of({ openingParagraph: 'Sharper opening', bodyParagraphs: [] } as any));
    comp.runAiRefine('IMPROVE_WRITING');
    comp.acceptAiRefinement();

    expect(comp.draft.openingParagraph).toBe('Sharper opening');
    expect(comp.draft.bodyParagraphs).toEqual(['First', 'Second']);
    expect(comp.pendingAi()).toBeNull();
    expect(comp.session.undoCount).toBe(1);
  });

  it('saves the draft and clears the dirty flag', () => {
    const comp = create();
    letterSpy.update.and.returnValue(of({ ...letter, currentVersionNumber: 2 }));
    comp.draft.subjectLine = 'New subject';
    comp.recordMutation();

    comp.save(true);

    expect(letterSpy.update).toHaveBeenCalledWith(
      4,
      jasmine.objectContaining({ subjectLine: 'New subject', createNewVersion: true, versionNote: 'Saved snapshot v2' })
    );
    expect(comp.dirty()).toBeFalse();
    expect(toastSpy.success).toHaveBeenCalledWith('Saved as v2');
  });
});
