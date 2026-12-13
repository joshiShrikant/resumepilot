import type { JobDescription } from './job.models';
import type { GeneratedResumeSummary } from './resume.models';
import type { CoverLetterSummary } from './cover-letter.models';

export interface DashboardSummary {
  totalGeneratedResumes: number;
  totalCoverLetters?: number;
  totalJobApplications: number;
  averageEstimatedAtsScore: number;
  scoreDisclaimer: string;
  masterResumeReadiness: {
    hasMasterResume: boolean;
    currentVersionNumber: number;
    skillsCount: number;
    experiencesCount: number;
    lastUpdatedAt?: string | null;
  };
  topTargetedSkills: { skillName: string; count: number }[];
  recentJobApplications: JobDescription[];
  recentlyEditedResumes: GeneratedResumeSummary[];
  recentCoverLetters?: CoverLetterSummary[];
}

export interface RecentActivityItem {
  activityType: string;
  title: string;
  subtitle: string;
  status: string;
  timestamp: string;
}
