import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MasterResumeComponent } from './master-resume.component';
import { MasterResumeService } from '../core/services/master-resume.service';
import { ToastService } from '../core/services/toast.service';
import { MasterResume } from '../core/models/api.models';

describe('MasterResumeComponent', () => {
  const sampleMaster: MasterResume = {
    id: 1,
    activeVersionId: 10,
    currentVersionNumber: 1,
    versionLabel: 'Master v1',
    originalFileName: 'cv.pdf',
    personalDetails: {
      fullName: 'Priya Nair',
      email: 'priya@example.com',
      phone: '+1-555-0100',
      location: 'Seattle, WA',
    },
    professionalSummary: 'Java & Angular Engineer',
    skills: [{ id: 1, category: 'BACKEND', skillName: 'Java', proficiencyLevel: 'EXPERT', displayOrder: 0 }],
    experiences: [
      {
        id: 1,
        companyName: 'CloudScale',
        jobTitle: 'Senior Engineer',
        location: 'Seattle',
        startDate: '2022',
        endDate: 'Present',
        current: true,
        responsibilities: ['Built Spring Boot APIs'],
        achievements: [],
        technologies: ['Java', 'Spring Boot'],
      },
    ],
    projects: [],
    education: [],
    certifications: [],
    awardsAndAchievements: [],
    otherInformation: [],
    sourceType: 'UPLOAD',
  };

  let masterSpy: jasmine.SpyObj<MasterResumeService>;
  let toastSpy: jasmine.SpyObj<ToastService>;

  beforeEach(async () => {
    masterSpy = jasmine.createSpyObj('MasterResumeService', [
      'getCurrent',
      'listVersions',
      'saveMasterResume',
      'uploadResume',
      'deleteVersion',
      'addSkills',
      'addNotes',
    ]);
    masterSpy.getCurrent.and.returnValue(of(sampleMaster));
    masterSpy.listVersions.and.returnValue(of([
      { id: 10, versionNumber: 1, versionLabel: 'Master v1', current: false, sourceType: 'UPLOAD', createdAt: '', updatedAt: '' },
      { id: 11, versionNumber: 2, versionLabel: 'Master v2', current: true, sourceType: 'MANUAL', createdAt: '', updatedAt: '' },
    ]));
    masterSpy.saveMasterResume.and.returnValue(of(sampleMaster));
    masterSpy.deleteVersion.and.returnValue(of(sampleMaster));
    masterSpy.addSkills.and.returnValue(of(sampleMaster));
    masterSpy.addNotes.and.returnValue(of(sampleMaster));
    toastSpy = jasmine.createSpyObj('ToastService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [MasterResumeComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: MasterResumeService, useValue: masterSpy },
        { provide: ToastService, useValue: toastSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
      ],
    }).compileComponents();
  });

  it('loads master resume into reactive form and adds quick skills', () => {
    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.form.get('personalDetails.fullName')?.value).toBe('Priya Nair');
    expect(comp.skillsArray.length).toBe(1);

    comp.newSkillCategory = 'FRONTEND';
    comp.newSkillName = 'Angular, TypeScript';
    comp.addQuickSkills();

    expect(comp.skillsArray.length).toBe(3);

    comp.save();
    expect(masterSpy.saveMasterResume).toHaveBeenCalled();
    const payload = masterSpy.saveMasterResume.calls.mostRecent().args[0];
    expect(payload.skills.length).toBe(3);
  });

  it('prepends new experiences and projects at top with required month/year fields', () => {
    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.addExperience();
    expect(comp.experiencesArray.length).toBe(2);
    expect(comp.experiencesArray.at(0).get('companyName')?.value).toBe('');
    expect(comp.experiencesArray.at(1).get('companyName')?.value).toBe('CloudScale');
    expect(comp.experiencesArray.at(0).get('startDate')?.hasError('required')).toBeTrue();
    expect(comp.experiencesArray.at(0).get('endDate')?.hasError('required')).toBeTrue();

    comp.experiencesArray.at(0).get('current')?.setValue(true);
    expect(comp.experiencesArray.at(0).get('endDate')?.value).toBe('Present');
    expect(comp.experiencesArray.at(0).get('endDate')?.hasError('required')).toBeFalse();

    comp.addProject({ projectName: 'Alpha', technologies: [], responsibilities: [], achievements: [], startDate: 'Jan 2024', endDate: 'Dec 2024', current: false }, false);
    comp.addProject();
    expect(comp.projectsArray.length).toBe(2);
    expect(comp.projectsArray.at(0).get('projectName')?.value).toBe('');
    expect(comp.projectsArray.at(1).get('projectName')?.value).toBe('Alpha');
    expect(comp.projectsArray.at(0).get('startDate')?.hasError('required')).toBeTrue();
    expect(comp.projectsArray.at(0).get('endDate')?.hasError('required')).toBeTrue();
  });

  it('deletes a master resume version after confirmation', () => {
    const dialogSpy = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;
    dialogSpy.open.and.returnValue({ afterClosed: () => of(true) } as any);

    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.deleteVersion(comp.versions()[0]);
    expect(masterSpy.deleteVersion).toHaveBeenCalledWith(10);
  });

  it('correctly classifies skill names into standard categories', () => {
    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.classifySkill('Spring Boot')).toBe('BACKEND');
    expect(comp.classifySkill('Angular 19')).toBe('FRONTEND');
    expect(comp.classifySkill('MySQL')).toBe('DATABASES');
    expect(comp.classifySkill('AWS')).toBe('CLOUD');
    expect(comp.classifySkill('Docker')).toBe('DEVOPS');
    expect(comp.classifySkill('Jasmine / Karma')).toBe('TESTING');
    expect(comp.classifySkill('TypeScript')).toBe('PROGRAMMING_LANGUAGES');
    expect(comp.classifySkill('Rust')).toBe('PROGRAMMING_LANGUAGES');
    expect(comp.classifySkill('Agile Scrum')).toBe('OTHER');
  });

  it('groups skills by category and deletes only the selected skill without deleting the last skill', () => {
    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    // sampleMaster has 1 BACKEND skill: Java
    comp.newSkillCategory = 'FRONTEND';
    comp.newSkillName = 'Angular';
    comp.addQuickSkills();

    comp.newSkillCategory = 'DATABASES';
    comp.newSkillName = 'MySQL';
    comp.addQuickSkills();

    expect(comp.skillsArray.length).toBe(3);
    const backendSkills = comp.getSkillsForCategory('BACKEND');
    const frontendSkills = comp.getSkillsForCategory('FRONTEND');
    const dbSkills = comp.getSkillsForCategory('DATABASES');

    expect(backendSkills.length).toBe(1);
    expect(backendSkills[0].get('skillName')?.value).toBe('Java');
    expect(frontendSkills.length).toBe(1);
    expect(frontendSkills[0].get('skillName')?.value).toBe('Angular');
    expect(dbSkills.length).toBe(1);
    expect(dbSkills[0].get('skillName')?.value).toBe('MySQL');

    // Remove the middle skill (Angular)
    comp.removeSkill(frontendSkills[0]);

    expect(comp.skillsArray.length).toBe(2);
    // Crucial check: MySQL (the last skill) must STILL be present, only Angular was deleted!
    const remainingNames = comp.skillsArray.controls.map((c) => c.get('skillName')?.value);
    expect(remainingNames).toEqual(['Java', 'MySQL']);
  });

  it('processes addSkills and addNotes from query parameters and auto-persists to backend', () => {
    const route = TestBed.inject(ActivatedRoute);
    spyOn(route.snapshot.queryParamMap, 'get').and.callFake((param: string) => {
      if (param === 'addSkills') return 'Docker, Integration Testing';
      if (param === 'addNotes') return 'Fluent German B2||Security clearance';
      return null;
    });

    const fixture = TestBed.createComponent(MasterResumeComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.skillsArray.length).toBe(3); // Java + Docker + Integration Testing
    expect(masterSpy.addSkills).toHaveBeenCalledWith(['Docker', 'Integration Testing']);
    expect(comp.selectedTabIndex()).toBe(1); // Technical Skills tab selected
    expect(comp.form.get('otherText')?.value).toContain('Fluent German B2');
    expect(comp.form.get('otherText')?.value).toContain('Security clearance');
  });
});

