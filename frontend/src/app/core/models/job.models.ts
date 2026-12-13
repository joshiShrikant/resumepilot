export interface JobDescription {
  id: number;
  companyName: string;
  jobTitle: string;
  jobLocation?: string | null;
  jobUrl?: string | null;
  employmentType?: string | null;
  descriptionText: string;
  additionalInstructions?: string | null;
  sourceFileName?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobDescriptionRequest {
  companyName: string;
  jobTitle: string;
  jobLocation?: string | null;
  jobUrl?: string | null;
  employmentType?: string | null;
  descriptionText: string;
  additionalInstructions?: string | null;
}

export interface UpdateJobDescriptionRequest extends CreateJobDescriptionRequest {
  status?: string | null;
}

export interface JobRequiredSkill {
  skillName: string;
  category: string;
  requirementLevel: string;
  matchStatus: 'MATCHED' | 'PARTIAL' | 'MISSING' | string;
}

export interface JobAnalysis {
  id: number;
  jobDescriptionId: number;
  masterResumeVersionId: number | null;
  estimatedAtsScore: number;
  scoreDisclaimer: string;
  requiredExperienceSummary?: string | null;
  preferredExperienceSummary?: string | null;
  educationRequirements?: string | null;
  experienceAlignmentSummary?: string | null;
  keywordCoveragePct: number;
  matchingSkills: string[];
  missingSkills: string[];
  partialMatchingSkills: string[];
  relevantExperiences: string[];
  relevantProjects: string[];
  importantAtsKeywords: string[];
  softSkills: string[];
  domainKnowledge: string[];
  responsibilities: string[];
  leadershipRequirements: string[];
  potentialGaps: string[];
  improvementSuggestions: string[];
  requiredSkillsBreakdown: JobRequiredSkill[];
  aiModel: string;
  promptVersion: string;
  createdAt: string;
}

export interface AiProviderStatus {
  activeProvider: string;
  configuredModel: string;
  mockMode: boolean;
}
