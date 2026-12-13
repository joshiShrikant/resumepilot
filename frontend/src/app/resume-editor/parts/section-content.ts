import { MasterExperience, ResumeSection } from '../../core/models/api.models';

/**
 * Helpers for the loosely typed `ResumeSection.content` objects edited in
 * place by the resume editor. The as* readers create missing arrays so
 * templates can bind straight into them.
 */

export type ContentItem = Record<string, unknown>;

export function asGroups(content: ContentItem): ContentItem[] {
  if (!Array.isArray(content['groups'])) content['groups'] = [];
  return content['groups'] as ContentItem[];
}

export function asItems(content: ContentItem): ContentItem[] {
  if (!Array.isArray(content['items'])) content['items'] = [];
  return content['items'] as ContentItem[];
}

export function asStrings(val: unknown): string[] {
  return Array.isArray(val) ? val.map((v) => String(v ?? '')) : [];
}

export function asComma(val: unknown): string {
  return asStrings(val).join(', ');
}

export function asLines(val: unknown): string {
  return asStrings(val).join('\n');
}

export function parseCommaList(raw: string): string[] {
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

export function parseLines(raw: string): string[] {
  return raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

/** Moves arr[idx] by delta in place. Returns false (no change) when out of range. */
export function moveInArray<T>(arr: T[], idx: number, delta: number): boolean {
  const next = idx + delta;
  if (next < 0 || next >= arr.length) return false;
  const [item] = arr.splice(idx, 1);
  arr.splice(next, 0, item);
  return true;
}

export function newExperienceItem(): ContentItem {
  return {
    companyName: '',
    jobTitle: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    bullets: [''],
    technologies: [],
  };
}

export function newProjectItem(): ContentItem {
  return {
    projectName: '',
    role: '',
    description: '',
    bullets: [],
    technologies: [],
    projectUrl: '',
  };
}

export function newCustomSection(displayOrder: number): ResumeSection {
  return {
    sectionType: 'CUSTOM',
    sectionTitle: 'Custom Section',
    displayOrder,
    visible: true,
    content: { items: ['Enter custom item here'] },
  };
}

/**
 * Appends master-resume experiences that are not already in the section
 * (matched on company + title, ignoring case and punctuation).
 * Returns how many were added.
 */
export function mergeMasterExperiences(section: ResumeSection, experiences: MasterExperience[]): number {
  const items = asItems(section.content);
  const norm = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let added = 0;
  for (const exp of experiences) {
    const exists = items.some(
      (e) => norm(e['companyName'] as string) === norm(exp.companyName) && norm(e['jobTitle'] as string) === norm(exp.jobTitle)
    );
    if (exists) continue;
    const bullets = [...(exp.achievements || []), ...(exp.responsibilities || [])].filter(
      (b) => !!b && b.trim().length > 0
    );
    items.push({
      companyName: exp.companyName,
      jobTitle: exp.jobTitle,
      location: exp.location || '',
      startDate: exp.startDate || '',
      endDate: exp.endDate || '',
      current: !!exp.current,
      bullets: bullets.length > 0 ? bullets : ['Key responsibility and achievements.'],
      technologies: [...(exp.technologies || [])],
    });
    added++;
  }
  return added;
}

/**
 * Returns a function that adds a skill to the matching category group of a
 * SKILLS section (creating the group if needed), skipping skills already
 * present anywhere in the section. The function returns true if it added.
 */
export function skillAdder(section: ResumeSection): (skillName: string, category?: string | null) => boolean {
  const groups = asGroups(section.content);
  const norm = (s: string) => (s || '').toLowerCase().trim();
  const existing = new Set<string>();
  for (const grp of groups) {
    for (const sk of (grp['skills'] as string[]) || []) existing.add(norm(sk));
  }
  return (skillName, category) => {
    if (!skillName || existing.has(norm(skillName))) return false;
    const cat = (category || 'OTHER').toUpperCase();
    let group = groups.find((g) => ((g['category'] as string) || '').toUpperCase() === cat);
    if (!group) {
      group = { category: cat, skills: [] };
      groups.push(group);
    }
    if (!group['skills']) group['skills'] = [];
    (group['skills'] as string[]).push(skillName);
    existing.add(norm(skillName));
    return true;
  };
}
