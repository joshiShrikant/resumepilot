import { signal } from '@angular/core';
import { CreateMockTestRequest, JobDescription } from '../../core/models/api.models';

export const POPULAR_SKILLS = [
  'Java',
  'Spring Boot',
  'Angular',
  'React',
  'SQL',
  'AWS',
  'TypeScript',
  'JavaScript',
  'Python',
  'Node.js',
  'Docker',
  'Kubernetes',
  'PostgreSQL',
  'Microservices',
  'System Design',
  'REST API',
];

export const DIFFICULTY_OPTIONS = [
  { value: 'BEGINNER', label: 'Beginner', sub: 'Junior / Core' },
  { value: 'INTERMEDIATE', label: 'Intermediate', sub: 'Mid-Level Prod' },
  { value: 'ADVANCED', label: 'Advanced', sub: 'Senior / System' },
  { value: 'MIXED', label: 'Mixed', sub: 'Progressive' },
];

export const QUESTION_COUNT_OPTIONS = [
  { count: 10, minutes: 15, defaultCoding: 2 },
  { count: 20, minutes: 30, defaultCoding: 3 },
  { count: 30, minutes: 45, defaultCoding: 3 },
  { count: 50, minutes: 75, defaultCoding: 4 },
];

const sameSkill = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * State and rules for the "Configure New AI Mock Test" form. Owned by the
 * mock-test page so choices survive switching to an exam and back.
 */
export class MockTestSetupForm {
  readonly difficultyOptions = DIFFICULTY_OPTIONS;
  readonly questionCountOptions = QUESTION_COUNT_OPTIONS;

  readonly presetSkills = signal<string[]>([...POPULAR_SKILLS]);
  readonly selectedSkills = signal<string[]>(['Java', 'Spring Boot', 'Angular', 'SQL']);

  selectedJobId: number | null = null;
  jobPositionInput = 'Senior Full-Stack Software Engineer';
  customSkillInput = '';
  selectedDifficulty = 'INTERMEDIATE';
  selectedQuestionCount = 10;
  selectedCodingCount = 2;
  instantFeedback = true;

  /** Pre-fills position and detected skills from a saved job description. */
  applySavedJob(job: JobDescription | undefined): void {
    if (!job) return;
    this.jobPositionInput = `${job.jobTitle} (${job.companyName})`;
    const textLower = (job.descriptionText || '').toLowerCase();
    const detected = this.presetSkills().filter((s) => textLower.includes(s.toLowerCase()));
    if (detected.length > 0) {
      this.selectedSkills.set(detected);
    }
  }

  isSkillSelected(skill: string): boolean {
    return this.selectedSkills().some((s) => sameSkill(s, skill));
  }

  toggleSkill(skill: string): void {
    const current = this.selectedSkills();
    if (this.isSkillSelected(skill)) {
      this.selectedSkills.set(current.filter((s) => !sameSkill(s, skill)));
    } else {
      this.selectedSkills.set([...current, skill]);
    }
  }

  /** Adds comma-separated custom skills to both the preset list and the selection. */
  addCustomSkill(): void {
    const raw = this.customSkillInput.trim();
    if (!raw) return;
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const presets = [...this.presetSkills()];
    const selected = [...this.selectedSkills()];
    for (const p of parts) {
      if (!presets.some((x) => sameSkill(x, p))) presets.push(p);
      if (!selected.some((x) => sameSkill(x, p))) selected.push(p);
    }
    this.presetSkills.set(presets);
    this.selectedSkills.set(selected);
    this.customSkillInput = '';
  }

  /** Replaces the selection with the given skills, adding any that are not presets yet. */
  preselectSkills(skills: string[]): void {
    this.presetSkills.set(Array.from(new Set([...this.presetSkills(), ...skills])));
    this.selectedSkills.set(skills);
  }

  selectQuestionCount(count: number, defaultCoding: number): void {
    this.selectedQuestionCount = count;
    this.selectedCodingCount = defaultCoding;
  }

  minutesForCount(count: number): number {
    return this.questionCountOptions.find((o) => o.count === count)?.minutes || 15;
  }

  /** Returns a user-facing error, or null when the form can be submitted. */
  validate(): string | null {
    if (!this.jobPositionInput.trim() && this.selectedSkills().length === 0) {
      return 'Please enter a Job Position or select at least one skill.';
    }
    return null;
  }

  toRequest(): CreateMockTestRequest {
    return {
      jobDescriptionId: this.selectedJobId,
      jobPosition: this.jobPositionInput.trim(),
      skills: this.selectedSkills(),
      difficulty: this.selectedDifficulty,
      totalQuestions: this.selectedQuestionCount,
      codingQuestionsCount: this.selectedCodingCount,
      instantFeedback: this.instantFeedback,
    };
  }
}
