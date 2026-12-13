import { ResumeSection } from '../../core/models/api.models';
import {
  asComma,
  asGroups,
  asItems,
  asLines,
  mergeMasterExperiences,
  moveInArray,
  parseCommaList,
  parseLines,
  skillAdder,
} from './section-content';

function section(content: Record<string, unknown> = {}): ResumeSection {
  return { sectionType: 'X', sectionTitle: 'X', displayOrder: 0, visible: true, content };
}

describe('section-content helpers', () => {
  it('creates missing arrays so templates can bind into them', () => {
    const content: Record<string, unknown> = {};
    expect(asItems(content)).toEqual([]);
    expect(asGroups(content)).toEqual([]);
    expect(Array.isArray(content['items'])).toBeTrue();
  });

  it('formats and parses comma and line lists', () => {
    expect(asComma(['a', 1, null])).toBe('a, 1, ');
    expect(asLines('nope')).toBe('');
    expect(parseCommaList(' a, ,b ')).toEqual(['a', 'b']);
    expect(parseLines('a\r\n\n b ')).toEqual(['a', 'b']);
  });

  it('moves items in range only', () => {
    const arr = [1, 2, 3];
    expect(moveInArray(arr, 0, 1)).toBeTrue();
    expect(arr).toEqual([2, 1, 3]);
    expect(moveInArray(arr, 2, 1)).toBeFalse();
    expect(arr).toEqual([2, 1, 3]);
  });

  it('merges master experiences, skipping existing roles by company + title', () => {
    const sec = section({ items: [{ companyName: 'Acme, Inc.', jobTitle: 'Dev' }] });
    const added = mergeMasterExperiences(sec, [
      { companyName: 'acme inc', jobTitle: 'DEV', current: false, responsibilities: [], achievements: [], technologies: [] },
      {
        companyName: 'Globex',
        jobTitle: 'Lead',
        current: true,
        responsibilities: ['Led team', ' '],
        achievements: ['Shipped X'],
        technologies: ['Go'],
      },
      { companyName: 'Initech', jobTitle: 'QA', current: false, responsibilities: [], achievements: [], technologies: [] },
    ]);
    expect(added).toBe(2);
    const items = asItems(sec.content);
    expect(items[1]).toEqual(jasmine.objectContaining({ companyName: 'Globex', current: true, bullets: ['Shipped X', 'Led team'] }));
    expect(items[2]['bullets']).toEqual(['Key responsibility and achievements.']);
  });

  it('adds skills to matching category groups without duplicates', () => {
    const sec = section({ groups: [{ category: 'backend', skills: ['Java'] }] });
    const add = skillAdder(sec);
    expect(add('java', 'BACKEND')).toBeFalse();
    expect(add('Spring', 'BACKEND')).toBeTrue();
    expect(add('Docker', 'devops')).toBeTrue();
    expect(add('', 'X')).toBeFalse();
    expect(add('Docker', 'OTHER')).toBeFalse();
    expect(asGroups(sec.content)).toEqual([
      { category: 'backend', skills: ['Java', 'Spring'] },
      { category: 'DEVOPS', skills: ['Docker'] },
    ]);
  });
});
