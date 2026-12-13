import { MockTestSetupForm } from './mock-test-setup-form';
import { JobDescription } from '../../core/models/api.models';

describe('MockTestSetupForm', () => {
  let form: MockTestSetupForm;

  beforeEach(() => (form = new MockTestSetupForm()));

  it('toggles skills case-insensitively', () => {
    expect(form.isSkillSelected('java')).toBeTrue();
    form.toggleSkill('JAVA');
    expect(form.isSkillSelected('Java')).toBeFalse();
    form.toggleSkill('Java');
    expect(form.isSkillSelected('Java')).toBeTrue();
  });

  it('adds comma-separated custom skills without duplicates', () => {
    form.customSkillInput = 'Kafka, rust,  , java';
    form.addCustomSkill();
    expect(form.presetSkills()).toContain('Kafka');
    expect(form.presetSkills().filter((s) => s.toLowerCase() === 'java').length).toBe(1);
    expect(form.selectedSkills()).toEqual(['Java', 'Spring Boot', 'Angular', 'SQL', 'Kafka', 'rust']);
    expect(form.customSkillInput).toBe('');
  });

  it('applies question count defaults and timer minutes', () => {
    form.selectQuestionCount(50, 4);
    expect(form.selectedQuestionCount).toBe(50);
    expect(form.selectedCodingCount).toBe(4);
    expect(form.minutesForCount(50)).toBe(75);
    expect(form.minutesForCount(7)).toBe(15);
  });

  it('pre-fills from a saved job and detects known skills', () => {
    form.applySavedJob({
      jobTitle: 'Backend Engineer',
      companyName: 'Acme',
      descriptionText: 'We use Python, Docker and PostgreSQL.',
    } as JobDescription);
    expect(form.jobPositionInput).toBe('Backend Engineer (Acme)');
    // Substring match: "PostgreSQL" also matches the SQL preset.
    expect(form.selectedSkills()).toEqual(['SQL', 'Python', 'Docker', 'PostgreSQL']);
  });

  it('keeps the current selection when a saved job mentions no known skills', () => {
    form.applySavedJob({ jobTitle: 'Chef', companyName: 'Bistro', descriptionText: 'Cooking.' } as JobDescription);
    expect(form.selectedSkills()).toEqual(['Java', 'Spring Boot', 'Angular', 'SQL']);
  });

  it('validates and builds the request', () => {
    form.jobPositionInput = '  Lead Dev  ';
    expect(form.validate()).toBeNull();
    expect(form.toRequest()).toEqual({
      jobDescriptionId: null,
      jobPosition: 'Lead Dev',
      skills: ['Java', 'Spring Boot', 'Angular', 'SQL'],
      difficulty: 'INTERMEDIATE',
      totalQuestions: 10,
      codingQuestionsCount: 2,
      instantFeedback: true,
    });

    form.jobPositionInput = '';
    form.selectedSkills.set([]);
    expect(form.validate()).not.toBeNull();
  });
});
