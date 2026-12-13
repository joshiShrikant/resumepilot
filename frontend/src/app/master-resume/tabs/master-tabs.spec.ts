import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideNativeDateAdapter } from '@angular/material/core';
import { of } from 'rxjs';
import { MasterResumeFormService } from '../master-resume-form.service';
import { MasterSkillsTabComponent } from './master-skills-tab.component';
import { MasterExperienceTabComponent } from './master-experience-tab.component';
import { MonthYearFieldComponent } from '../month-year-field/month-year-field.component';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { sampleMaster } from '../master-resume.fixtures';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, MasterSkillsTabComponent, MasterExperienceTabComponent],
  providers: [MasterResumeFormService, provideNativeDateAdapter()],
  template: `<form [formGroup]="svc.form"><app-master-skills-tab /><app-master-experience-tab /></form>`,
})
class HostComponent {
  readonly svc = inject(MasterResumeFormService);
}

describe('Master resume tabs', () => {
  let toastSpy: jasmine.SpyObj<ToastService>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;

  beforeEach(async () => {
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirm']);
    await TestBed.configureTestingModule({
      imports: [HostComponent, NoopAnimationsModule],
      providers: [
        { provide: ToastService, useValue: toastSpy },
        { provide: ConfirmService, useValue: confirmSpy },
      ],
    }).compileComponents();
  });

  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.svc.load(sampleMaster);
    fixture.detectChanges();
    const skills = fixture.debugElement.query(By.directive(MasterSkillsTabComponent)).componentInstance as MasterSkillsTabComponent;
    const experience = fixture.debugElement.query(By.directive(MasterExperienceTabComponent))
      .componentInstance as MasterExperienceTabComponent;
    return { fixture, svc: fixture.componentInstance.svc, skills, experience };
  }

  it('skills tab quick-adds comma-separated skills to the chosen category', () => {
    const { fixture, svc, skills } = setup();
    skills.newSkillCategory = 'FRONTEND';
    skills.newSkillName = 'Angular, TypeScript';
    skills.addQuickSkills();
    fixture.detectChanges();

    expect(svc.getSkillsForCategory('FRONTEND').map((c) => c.get('skillName')?.value)).toEqual(['Angular', 'TypeScript']);
    expect(skills.newSkillName).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Frontend');
  });

  it('skills tab selects a newly created category', () => {
    const { skills } = setup();
    skills.newCategoryName = 'Data Science';
    skills.addCustomCategory();
    expect(skills.newSkillCategory).toBe('DATA_SCIENCE');
    expect(toastSpy.success).toHaveBeenCalledWith('Category "Data Science" added successfully');
  });

  it('experience tab renders month pickers bound to each row and removes after confirm', () => {
    const { fixture, svc, experience } = setup();
    const fields = fixture.debugElement.queryAll(By.directive(MonthYearFieldComponent));
    expect(fields.length).toBe(2);
    expect(fields[1].componentInstance.disabled()).toBeTrue(); // sample role is current

    confirmSpy.confirm.and.returnValue(of(undefined));
    experience.removeExperience(0);
    expect(svc.experiencesArray.length).toBe(0);
    expect(toastSpy.success).toHaveBeenCalledWith('Work experience removed');
  });

  it('month picker writes Mon YYYY to the control', () => {
    const { fixture, svc } = setup();
    svc.addExperience();
    fixture.detectChanges();
    const startField = fixture.debugElement.queryAll(By.directive(MonthYearFieldComponent))[0]
      .componentInstance as MonthYearFieldComponent;
    startField.onMonthSelected(new Date(2023, 1, 1), { close: () => undefined } as any);
    expect(svc.experiencesArray.at(0).get('startDate')?.value).toBe('Feb 2023');
  });
});
