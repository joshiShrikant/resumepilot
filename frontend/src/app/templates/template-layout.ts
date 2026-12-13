import { PersonalDetails, ResumeSection, ResumeTemplate } from '../core/models/api.models';

function layoutValue(tpl: ResumeTemplate | null | undefined, key: string): string | null {
  const value = tpl?.layoutConfig ? (tpl.layoutConfig as Record<string, string>)[key] : null;
  return value ? String(value) : null;
}

export function accentColorOf(tpl?: ResumeTemplate | null): string {
  return layoutValue(tpl, 'accentColor') ?? '#1e3a8a';
}

export function fontFamilyOf(tpl?: ResumeTemplate | null): string {
  return layoutValue(tpl, 'fontFamily') ?? 'Helvetica';
}

export function headerAlignmentOf(tpl?: ResumeTemplate | null): string {
  return layoutValue(tpl, 'headerAlignment') ?? 'LEFT';
}

/** Fictional resume used to preview templates. */
export const SAMPLE_RESUME: { contact: PersonalDetails; summary: string; sections: ResumeSection[] } = {
  contact: {
    fullName: 'Priya Nair',
    email: 'priya.nair@example.com',
    phone: '+1-555-0199',
    location: 'Seattle, WA',
    linkedinUrl: 'https://linkedin.com/in/priyanair',
    githubUrl: 'https://github.com/priyanair',
  },
  summary:
    'Senior Full-Stack Engineer specializing in Java 21, Spring Boot 3, Angular 20, and MySQL performance architecture.',
  sections: [
    {
      sectionType: 'SKILLS',
      sectionTitle: 'Technical Skills',
      displayOrder: 0,
      visible: true,
      content: {
        groups: [
          { category: 'BACKEND', skills: ['Java 21', 'Spring Boot 3', 'Spring Security', 'MySQL', 'Liquibase'] },
          { category: 'FRONTEND', skills: ['Angular', 'TypeScript', 'RxJS', 'Angular Material'] },
        ],
      },
    },
    {
      sectionType: 'EXPERIENCE',
      sectionTitle: 'Professional Experience',
      displayOrder: 1,
      visible: true,
      content: {
        items: [
          {
            jobTitle: 'Senior Software Engineer',
            companyName: 'CloudScale Systems',
            location: 'Seattle, WA',
            startDate: 'Jan 2022',
            endDate: 'Present',
            current: true,
            bullets: [
              'Architected high-throughput Spring Boot REST services backed by indexed MySQL schemas.',
              'Built reactive Angular dashboard workflows with live split-pane previews and role isolation.',
            ],
            technologies: ['Java', 'Spring Boot', 'Angular', 'MySQL'],
          },
        ],
      },
    },
  ],
};
