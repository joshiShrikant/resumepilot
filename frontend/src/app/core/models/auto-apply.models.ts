export interface CustomQaPair {
  question: string;
  answer: string;
}

export interface AutoApplyProfile {
  id?: number | null;
  workAuthorization: string;
  requiresSponsorship: boolean;
  noticePeriod: string;
  salaryExpectation: string;
  willingToRelocate: boolean;
  remotePreference: string;
  yearsExperience: string;
  currentCompany: string;
  currentTitle: string;
  city: string;
  country: string;
  defaultCoverNote: string;
  customQaPairs: CustomQaPair[];
}

export interface ScrapedJobPreview {
  sourceUrl: string;
  applyUrl: string;
  atsPlatform: string;
  coPilotSupportNote: string;
  scrapeStatus: 'SCRAPED' | 'PARTIAL' | 'BLOCKED' | 'MANUAL_PASTE' | 'TAB_CAPTURED' | string;
  scrapeMessage: string;
  companyName: string;
  jobTitle: string;
  jobLocation: string;
  employmentType: string;
  descriptionText: string;
  detectedQuestions: string[];
}

export interface PrepareAutoApplyRequest {
  jobDescriptionId?: number | null;
  sourceUrl: string;
  applyUrl?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  jobLocation?: string | null;
  employmentType?: string | null;
  descriptionText?: string | null;
  scrapeStatus?: string | null;
  scrapeMessage?: string | null;
  generatedResumeId?: number | null;
  templateId?: number | null;
  targetLanguage?: string | null;
  includeCoverLetter?: boolean;
  reuseExistingResume?: boolean;
  screeningQuestions?: string[];
  additionalInstructions?: string | null;
}

export interface ScreeningQuestionAnswer {
  question: string;
  answer: string;
  confidence: 'HIGH' | 'MEDIUM' | 'VERIFY_MANUALLY' | string;
  sourceBasis: string;
}

export interface CoPilotCandidateFields {
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  location: string;
  city: string;
  country: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  headline: string;
  currentCompany: string;
  currentTitle: string;
  yearsExperience: string;
  workAuthorization: string;
  requiresSponsorship: boolean;
  noticePeriod: string;
  salaryExpectation: string;
  willingToRelocate: boolean;
  remotePreference: string;
  summary: string;
  defaultCoverNote: string;
}

export interface CoPilotDocuments {
  resumeId?: number | null;
  resumeTitle: string;
  resumePdfPath?: string | null;
  resumeDocxPath?: string | null;
  resumeFilename: string;
  coverLetterId?: number | null;
  coverLetterTitle: string;
  coverLetterPdfPath?: string | null;
  coverLetterDocxPath?: string | null;
  coverLetterFilename: string;
  coverLetterPlainText: string;
}

export interface CoPilotFillPayload {
  candidate: CoPilotCandidateFields;
  documents: CoPilotDocuments;
  customAnswersMap: Record<string, string>;
}

export interface AutoApplyApplication {
  id: number;
  jobDescriptionId?: number | null;
  generatedResumeId?: number | null;
  coverLetterId?: number | null;
  sourceUrl: string;
  applyUrl: string;
  atsPlatform: string;
  coPilotSupportNote: string;
  companyName: string;
  jobTitle: string;
  jobLocation?: string | null;
  estimatedAtsScore?: number | null;
  scrapeStatus: string;
  scrapeMessage?: string | null;
  status: 'PREPARING' | 'READY_TO_APPLY' | 'IN_BROWSER_REVIEW' | 'APPLIED' | 'NEEDS_MANUAL_ACTION' | 'FAILED' | string;
  fillPayload?: CoPilotFillPayload | null;
  screeningQa: ScreeningQuestionAnswer[];
  fieldsDetectedCount: number;
  fieldsFilledCount: number;
  notes?: string | null;
  appliedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutoApplySummaryStats {
  total: number;
  readyToApply: number;
  inReview: number;
  applied: number;
  needsAction: number;
}

export interface AutoApplyListResponse {
  items: AutoApplyApplication[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  stats: AutoApplySummaryStats;
}
