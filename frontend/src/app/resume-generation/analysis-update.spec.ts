import { JobAnalysis } from '../core/models/api.models';
import { withSkillsAddedToMaster } from './analysis-update';

describe('withSkillsAddedToMaster', () => {
  const base = {
    matchingSkills: ['Java'],
    missingSkills: ['Kafka', 'Docker'],
    importantAtsKeywords: ['Java', 'Kafka', 'Docker', 'AWS'],
    keywordCoveragePct: 25,
  } as unknown as JobAnalysis;

  it('moves added skills from missing to matching and recomputes coverage against ATS keywords', () => {
    const next = withSkillsAddedToMaster(base, [' kafka ', 'java']);
    expect(next.missingSkills).toEqual(['Docker']);
    expect(next.matchingSkills).toEqual(['Java', ' kafka ']);
    expect(next.keywordCoveragePct).toBe(50);
    expect(base.missingSkills.length).toBe(2);
  });

  it('falls back to matching + missing when there are no ATS keywords', () => {
    const next = withSkillsAddedToMaster({ ...base, importantAtsKeywords: [] }, ['Docker']);
    expect(next.keywordCoveragePct).toBe(67);
  });
});
