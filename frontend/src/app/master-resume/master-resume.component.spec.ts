import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MasterResumeComponent } from './master-resume.component';
import { MasterResumeService } from '../core/services/master-resume.service';
import { ToastService } from '../core/services/toast.service';
import { sampleMaster } from './master-resume.fixtures';

describe('MasterResumeComponent', () => {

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

  function create() {
    const fixture = TestBed.createComponent(MasterResumeComponent);
    fixture.detectChanges();
    return { fixture, comp: fixture.componentInstance };
  }

  it('loads the master resume into the form and saves the full payload', () => {
    const { comp } = create();
    expect(comp.form.get('personalDetails.fullName')?.value).toBe('Priya Nair');
    expect(comp.masterForm.skillsArray.length).toBe(1);
    expect(comp.masterForm.experiencesArray.at(0).get('endDate')?.value).toBe('Present');

    comp.masterForm.addSkill('Angular', 'FRONTEND');
    comp.save();

    expect(masterSpy.saveMasterResume).toHaveBeenCalled();
    const payload = masterSpy.saveMasterResume.calls.mostRecent().args[0];
    expect(payload.skills.map((s) => s.skillName)).toEqual(['Java', 'Angular']);
    expect(payload.experiences[0].current).toBeTrue();
    expect(payload.createNewVersion).toBeFalse();
  });

  it('refuses to save while required fields are empty', () => {
    const { comp } = create();
    comp.masterForm.addExperience();
    comp.save();
    expect(masterSpy.saveMasterResume).not.toHaveBeenCalled();
    expect(toastSpy.error).toHaveBeenCalled();
  });

  it('deletes a master resume version after confirmation', () => {
    const dialogSpy = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;
    dialogSpy.open.and.returnValue({ afterClosed: () => of(true) } as any);
    const { comp } = create();

    comp.deleteVersion(comp.versions()[0]);
    expect(masterSpy.deleteVersion).toHaveBeenCalledWith(10);
  });

  it('processes addSkills and addNotes from query parameters and auto-persists to backend', () => {
    const route = TestBed.inject(ActivatedRoute);
    spyOn(route.snapshot.queryParamMap, 'get').and.callFake((param: string) => {
      if (param === 'addSkills') return 'Docker, Integration Testing, java';
      if (param === 'addNotes') return 'Fluent German B2||Security clearance';
      return null;
    });

    const { comp } = create();

    expect(comp.masterForm.skillsArray.length).toBe(3); // Java + Docker + Integration Testing
    expect(masterSpy.addSkills).toHaveBeenCalledWith(['Docker', 'Integration Testing']);
    expect(comp.selectedTabIndex()).toBe(1);
    expect(comp.form.get('otherText')?.value).toContain('Fluent German B2');
    expect(masterSpy.addNotes).toHaveBeenCalledWith(['Fluent German B2', 'Security clearance']);
  });

  it('opens the tab named in ?tab=', () => {
    const route = TestBed.inject(ActivatedRoute);
    spyOn(route.snapshot.queryParamMap, 'get').and.callFake((param: string) => (param === 'tab' ? 'Projects' : null));
    const { comp } = create();
    expect(comp.selectedTabIndex()).toBe(3);
  });
});
