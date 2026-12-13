import { classifySkill, toCategoryValue } from './skill-taxonomy';

describe('skill taxonomy', () => {
  it('classifies common skills', () => {
    expect(classifySkill('Spring Boot')).toBe('BACKEND');
    expect(classifySkill('Angular 19')).toBe('FRONTEND');
    expect(classifySkill('MySQL')).toBe('DATABASES');
    expect(classifySkill('AWS')).toBe('CLOUD');
    expect(classifySkill('Docker')).toBe('DEVOPS');
    expect(classifySkill('Jasmine / Karma')).toBe('TESTING');
    expect(classifySkill('TypeScript')).toBe('PROGRAMMING_LANGUAGES');
    expect(classifySkill('Rust')).toBe('PROGRAMMING_LANGUAGES');
    expect(classifySkill('Agile Scrum')).toBe('OTHER');
    expect(classifySkill('')).toBe('OTHER');
  });

  it('prefers earlier categories when several match', () => {
    expect(classifySkill('Integration Testing in Java')).toBe('TESTING');
  });

  it('turns labels into category values', () => {
    expect(toCategoryValue('  AI & Machine Learning ')).toBe('AI_MACHINE_LEARNING');
  });
});
