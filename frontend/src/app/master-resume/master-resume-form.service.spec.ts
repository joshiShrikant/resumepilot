import { TestBed } from '@angular/core/testing';
import { MasterResumeFormService } from './master-resume-form.service';
import { sampleMaster } from './master-resume.fixtures';

describe('MasterResumeFormService', () => {
  let svc: MasterResumeFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [MasterResumeFormService] });
    svc = TestBed.inject(MasterResumeFormService);
    svc.load(sampleMaster);
  });

  it('prepends blank experiences/projects with required dates, appends loaded ones', () => {
    svc.addExperience();
    expect(svc.experiencesArray.length).toBe(2);
    expect(svc.experiencesArray.at(0).get('companyName')?.value).toBe('');
    expect(svc.experiencesArray.at(1).get('companyName')?.value).toBe('CloudScale');
    expect(svc.experiencesArray.at(0).get('startDate')?.hasError('required')).toBeTrue();
    expect(svc.experiencesArray.at(0).get('endDate')?.hasError('required')).toBeTrue();

    svc.addProject({ projectName: 'Alpha', technologies: [], responsibilities: [], achievements: [], startDate: 'Jan 2024', endDate: 'Dec 2024', current: false }, false);
    svc.addProject();
    expect(svc.projectsArray.at(0).get('projectName')?.value).toBe('');
    expect(svc.projectsArray.at(1).get('projectName')?.value).toBe('Alpha');
  });

  it('ticking "current" sets Present and drops the end-date requirement; unticking restores it', () => {
    svc.addExperience();
    const row = svc.experiencesArray.at(0);
    row.get('current')?.setValue(true);
    expect(row.get('endDate')?.value).toBe('Present');
    expect(row.get('endDate')?.hasError('required')).toBeFalse();

    row.get('current')?.setValue(false);
    expect(row.get('endDate')?.value).toBe('');
    expect(row.get('endDate')?.hasError('required')).toBeTrue();
  });

  it('groups skills by category and removes only the chosen one', () => {
    svc.addSkill('Angular', 'FRONTEND');
    svc.addSkill('MySQL', 'DATABASES');
    svc.addSkill('Prolog', 'MADE_UP');

    expect(svc.getSkillsForCategory('BACKEND').map((c) => c.get('skillName')?.value)).toEqual(['Java']);
    expect(svc.getSkillsForCategory('OTHER').map((c) => c.get('skillName')?.value)).toEqual(['Prolog']);

    const angular = svc.getSkillsForCategory('FRONTEND')[0];
    expect(svc.removeSkill(angular)).toBe('Angular');
    expect(svc.skillsArray.controls.map((c) => c.get('skillName')?.value)).toEqual(['Java', 'MySQL', 'Prolog']);
    expect(svc.removeSkill(angular)).toBeNull();
  });

  it('merges skills case-insensitively and classifies them', () => {
    const added = svc.mergeSkills(['java', 'Docker', 'docker', 'React']);
    expect(added).toEqual(['Docker', 'React']);
    expect(svc.getSkillsForCategory('DEVOPS').length).toBe(1);
    expect(svc.getSkillsForCategory('FRONTEND').length).toBe(1);
  });

  it('appends only new notes', () => {
    expect(svc.appendNotes(['German B2', 'Clearance'])).toEqual(['German B2', 'Clearance']);
    expect(svc.appendNotes(['german b2', 'Visa'])).toEqual(['Visa']);
    expect(svc.form.get('otherText')?.value).toBe('German B2\nClearance\nVisa');
  });

  it('adds custom categories before OTHER and reuses existing ones', () => {
    const created = svc.addCustomCategory('AI & ML');
    expect(created).toEqual({ category: { value: 'AI_ML', label: 'AI & ML' }, existed: false });
    const values = svc.skillCategories.map((c) => c.value);
    expect(values.indexOf('AI_ML')).toBe(values.indexOf('OTHER') - 1);

    expect(svc.addCustomCategory('backend').existed).toBeTrue();
  });

  it('registers unknown categories found in loaded data', () => {
    svc.load({ ...sampleMaster, skills: [{ category: 'DATA_SCIENCE', skillName: 'Pandas', proficiencyLevel: 'ADVANCED' } as any] });
    expect(svc.skillCategories.find((c) => c.value === 'DATA_SCIENCE')?.label).toBe('Data Science');
  });

  it('builds a request with split lines/commas and Present for current roles', () => {
    const row = svc.experiencesArray.at(0);
    row.get('responsibilitiesText')?.setValue('One\n\n  Two  ');
    row.get('technologiesText')?.setValue('Java, , Go');
    const req = svc.toRequest(true);
    expect(req.createNewVersion).toBeTrue();
    expect(req.experiences[0]).toEqual(
      jasmine.objectContaining({ endDate: 'Present', current: true, responsibilities: ['One', 'Two'], technologies: ['Java', 'Go'] })
    );
    expect(req.personalDetails.phone).toBe('+1-555-0100');
    expect(req.personalDetails.linkedinUrl).toBeUndefined();
  });
});
