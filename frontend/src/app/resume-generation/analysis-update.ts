import { JobAnalysis } from '../core/models/api.models';

const norm = (s: string) => s.toLowerCase().trim();

/**
 * The analysis after `skills` were added to the Master Resume: they move from
 * missing to matching and keyword coverage is recomputed locally, so the page
 * updates without another AI call.
 */
export function withSkillsAddedToMaster(analysis: JobAnalysis, skills: string[]): JobAnalysis {
  const addedSet = new Set(skills.map(norm));
  const newMissing = analysis.missingSkills.filter((s) => !addedSet.has(norm(s)));
  const newlyMatched = skills.filter((s) => !analysis.matchingSkills.some((m) => norm(m) === norm(s)));
  const newMatching = [...analysis.matchingSkills, ...newlyMatched];
  const totalKeywords =
    analysis.importantAtsKeywords && analysis.importantAtsKeywords.length > 0
      ? analysis.importantAtsKeywords.length
      : newMatching.length + newMissing.length;
  const newCoverage =
    totalKeywords > 0 ? Math.min(100, Math.round((newMatching.length / totalKeywords) * 100)) : analysis.keywordCoveragePct;

  return {
    ...analysis,
    missingSkills: newMissing,
    matchingSkills: newMatching,
    keywordCoveragePct: newCoverage,
  };
}
