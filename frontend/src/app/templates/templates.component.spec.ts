import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { TemplatesComponent } from './templates.component';
import { TemplateCreatorComponent } from './creator/template-creator.component';
import { TemplateService } from '../core/services/template.service';
import { ToastService } from '../core/services/toast.service';
import { ResumeTemplate } from '../core/models/api.models';

const classic = { id: 1, name: 'Classic', category: 'PROFESSIONAL', layoutConfig: {} } as unknown as ResumeTemplate;

describe('TemplatesComponent', () => {
  let templateSpy: jasmine.SpyObj<TemplateService>;

  beforeEach(async () => {
    templateSpy = jasmine.createSpyObj('TemplateService', ['list', 'create']);
    templateSpy.list.and.returnValue(of([classic]));
    await TestBed.configureTestingModule({
      imports: [TemplatesComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TemplateService, useValue: templateSpy },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success']) },
      ],
    }).compileComponents();
  });

  it('adds and selects a template saved in the inline creator, then closes it', () => {
    const fixture = TestBed.createComponent(TemplatesComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    expect(comp.selected()).toEqual(classic);

    comp.showCreator.set(true);
    fixture.detectChanges();
    const creator = fixture.debugElement.query(By.directive(TemplateCreatorComponent)).componentInstance as TemplateCreatorComponent;

    const saved = { ...classic, id: 9, name: 'Mine' } as ResumeTemplate;
    templateSpy.create.and.returnValue(of(saved));
    creator.createForm.patchValue({ name: ' Mine ', headingSizePt: 0 as unknown as number });
    creator.createTemplate();

    expect(templateSpy.create).toHaveBeenCalledWith(jasmine.objectContaining({ name: 'Mine', layoutConfig: jasmine.objectContaining({ headingSizePt: 11 }) }));
    expect(comp.templates().map((t) => t.id)).toEqual([1, 9]);
    expect(comp.selected()).toEqual(saved);
    expect(comp.showCreator()).toBeFalse();
  });

  it('does not save an invalid template', () => {
    const fixture = TestBed.createComponent(TemplatesComponent);
    fixture.componentInstance.showCreator.set(true);
    fixture.detectChanges();
    const creator = fixture.debugElement.query(By.directive(TemplateCreatorComponent)).componentInstance as TemplateCreatorComponent;
    creator.createForm.patchValue({ name: '' });
    creator.createTemplate();
    expect(templateSpy.create).not.toHaveBeenCalled();
  });
});
