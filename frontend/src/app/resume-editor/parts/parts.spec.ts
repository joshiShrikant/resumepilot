import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { ResumeSectionEditorComponent } from './section-editor.component';
import { ExperienceItemEditorComponent } from './experience-item-editor.component';
import { ResumeContactEditorComponent } from './contact-editor.component';
import { ToastService } from '../../core/services/toast.service';
import { ResumeSection } from '../../core/models/api.models';

describe('Resume editor parts', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResumeSectionEditorComponent, ResumeContactEditorComponent, NoopAnimationsModule],
      providers: [{ provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error', 'info']) }],
    }).compileComponents();
  });

  function experienceSection(): ResumeSection {
    return {
      sectionType: 'EXPERIENCE',
      sectionTitle: 'Experience',
      displayOrder: 0,
      visible: true,
      content: { items: [{ jobTitle: 'Dev', companyName: 'A', bullets: ['one', 'two'] }, { jobTitle: 'QA', companyName: 'B', bullets: [] }] },
    };
  }

  it('section editor renders an item editor per role and bubbles changes and AI actions', () => {
    const fixture = TestBed.createComponent(ResumeSectionEditorComponent);
    const comp = fixture.componentInstance;
    comp.sec = experienceSection();
    fixture.detectChanges();

    const changed = jasmine.createSpy('changed');
    const aiAction = jasmine.createSpy('aiAction');
    comp.changed.subscribe(changed);
    comp.aiAction.subscribe(aiAction);

    const items = fixture.debugElement.queryAll(By.directive(ExperienceItemEditorComponent));
    expect(items.length).toBe(2);
    const second = items[1].componentInstance as ExperienceItemEditorComponent;
    expect(second.isFirst()).toBeFalse();
    expect(second.isLast()).toBeTrue();

    second.aiAction.emit('REWRITE_BULLETS');
    expect(aiAction).toHaveBeenCalledWith({ itemType: 'EXPERIENCE', itemIndex: 1, actionType: 'REWRITE_BULLETS' });

    second.move.emit(-1);
    expect((comp.sec.content['items'] as any[])[0]['jobTitle']).toBe('QA');
    expect(changed).toHaveBeenCalledTimes(1);

    comp.addExperienceItem(comp.sec);
    expect((comp.sec.content['items'] as any[]).length).toBe(3);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('experience item edits bullets in place', () => {
    const fixture = TestBed.createComponent(ExperienceItemEditorComponent);
    const comp = fixture.componentInstance;
    comp.item = { bullets: ['a', 'b'] };
    fixture.detectChanges();
    const changed = jasmine.createSpy('changed');
    comp.changed.subscribe(changed);

    comp.moveBullet(0, 1);
    comp.updateBullet(0, 'B');
    comp.addBullet();
    comp.removeBullet(1);
    comp.setComma('technologies', 'Go, Rust');
    expect(comp.item).toEqual({ bullets: ['B', ''], technologies: ['Go', 'Rust'] });
    expect(changed).toHaveBeenCalledTimes(5);

    comp.moveBullet(0, -1);
    expect(changed).toHaveBeenCalledTimes(5);
  });

  it('contact editor removes the photo and reports the change', () => {
    const fixture = TestBed.createComponent(ResumeContactEditorComponent);
    const comp = fixture.componentInstance;
    comp.contact = { fullName: 'A', email: 'a@b.c', photoUrl: 'data:x', includePhoto: true };
    fixture.detectChanges();
    const changed = jasmine.createSpy('changed');
    comp.changed.subscribe(changed);

    comp.removeEditorPhoto();
    expect(comp.contact.photoUrl).toBeUndefined();
    expect(comp.contact.includePhoto).toBeFalse();
    expect(changed).toHaveBeenCalled();
  });
});
