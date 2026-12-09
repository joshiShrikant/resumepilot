import { TestBed } from '@angular/core/testing';
import { AtsAnalysisPanelComponent } from './ats-analysis-panel.component';
import { JobAnalysis } from '../../core/models/api.models';

describe('AtsAnalysisPanelComponent', () => {
  const sampleAnalysis: JobAnalysis = {
    id: 1,
    jobDescriptionId: 7,
    masterResumeVersionId: 1,
    estimatedAtsScore: 78,
    scoreDisclaimer: 'Estimated compatibility indicator, not an external ATS score.',
    keywordCoveragePct: 75,
    matchingSkills: ['Java', 'Spring Boot', 'Angular'],
    missingSkills: ['Kubernetes'],
    partialMatchingSkills: ['Docker'],
    relevantExperiences: ['CloudScale Senior Engineer'],
    relevantProjects: ['LedgerFlow API'],
    importantAtsKeywords: ['Java', 'REST API'],
    softSkills: ['Mentorship'],
    domainKnowledge: ['FinTech'],
    responsibilities: ['Architect APIs'],
    leadershipRequirements: [],
    potentialGaps: ['No Kubernetes experience recorded in master resume'],
    improvementSuggestions: ['Highlight REST throughput benchmarks from CloudScale'],
    requiredSkillsBreakdown: [],
    aiModel: 'gemini-2.5-flash',
    promptVersion: 'jd-analysis.v1',
    createdAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AtsAnalysisPanelComponent],
    }).compileComponents();
  });

  it('displays estimated ATS compatibility score, explicit disclaimer, matching and missing skills', () => {
    const fixture = TestBed.createComponent(AtsAnalysisPanelComponent);
    fixture.componentInstance.analysis = sampleAnalysis;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(text).toContain('78%');
    expect(text).toContain('Estimated compatibility indicator, not an external ATS score.');
    expect(text).toContain('Spring Boot');
    expect(text).toContain('Kubernetes');
  });
});

