export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  fieldErrors?: Record<string, string>;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface UserSummary {
  id: number;
  email: string;
  fullName: string;
  role: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: UserSummary;
}

export interface ForgotPasswordResponse {
  message: string;
  devResetToken?: string;
}

export interface UserProfile {
  fullName: string;
  email: string;
  headline?: string | null;
  phone?: string | null;
  location?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
}

export interface UserSettings {
  defaultTemplateId: number | null;
  autosaveEnabled: boolean;
  autosaveIntervalSec: number;
  preferredAiTone: string;
  includeAtsWarnings: boolean;
}

export interface UserAccount {
  id: number;
  email: string;
  fullName: string;
  role: string;
  profile: UserProfile;
  settings: UserSettings;
}

export interface PersonalDetails {
  fullName: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  photoUrl?: string | null;
  includePhoto?: boolean;
}

export interface MasterSkill {
  id?: number | null;
  category: string;
  skillName: string;
  proficiencyLevel?: string | null;
  yearsOfExperience?: number | null;
  displayOrder?: number | null;
}

export interface MasterExperience {
  id?: number | null;
  companyName: string;
  jobTitle: string;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  current: boolean;
  responsibilities: string[];
  achievements: string[];
  technologies: string[];
  displayOrder?: number | null;
}

export interface MasterProject {
  id?: number | null;
  projectName: string;
  role?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  current?: boolean;
  technologies: string[];
  responsibilities: string[];
  achievements: string[];
  projectUrl?: string | null;
  displayOrder?: number | null;
}

export interface MasterEducation {
  id?: number | null;
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  gpa?: string | null;
  honors?: string | null;
  displayOrder?: number | null;
}

export interface MasterCertification {
  id?: number | null;
  name: string;
  issuingOrganization?: string | null;
  issueDate?: string | null;
  expirationDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  displayOrder?: number | null;
}

export interface MasterResume {
  id: number | null;
  activeVersionId: number | null;
  currentVersionNumber: number;
  versionLabel: string | null;
  originalFileName?: string | null;
  lastExtractedAt?: string | null;
  personalDetails: PersonalDetails;
  professionalSummary: string;
  skills: MasterSkill[];
  experiences: MasterExperience[];
  projects: MasterProject[];
  education: MasterEducation[];
  certifications: MasterCertification[];
  awardsAndAchievements: string[];
  otherInformation: string[];
  sourceType: string;
  updatedAt?: string | null;
}

export interface UpdateMasterResumeRequest {
  versionLabel?: string | null;
  createNewVersion?: boolean;
  personalDetails: PersonalDetails;
  professionalSummary: string;
  skills: MasterSkill[];
  experiences: MasterExperience[];
  projects: MasterProject[];
  education: MasterEducation[];
  certifications: MasterCertification[];
  awardsAndAchievements: string[];
  otherInformation: string[];
}

export interface MasterResumeVersionSummary {
  id: number;
  versionNumber: number;
  versionLabel: string | null;
  current: boolean;
  sourceType: string;
  createdAt: string;
  updatedAt: string;
}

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

export interface ResumeTemplate {
  id: number;
  templateKey: string;
  name: string;
  description: string;
  category: string;
  atsFriendly: boolean;
  layoutConfig: Record<string, unknown>;
  displayOrder: number;
}

export interface CreateTemplateRequest {
  name: string;
  category: string;
  description: string;
  atsFriendly: boolean;
  layoutConfig: {
    accentColor: string;
    secondaryColor: string;
    fontFamily: string;
    headerAlignment: string;
    sectionDivider: string;
    headingSizePt: number;
    bodySizePt: number;
    marginInches: number;
  };
}

export interface ResumeSection {
  id?: number | null;
  sectionType: 'SKILLS' | 'EXPERIENCE' | 'PROJECTS' | 'EDUCATION' | 'CERTIFICATIONS' | 'AWARDS' | 'OTHER' | string;
  sectionTitle: string;
  displayOrder: number;
  visible: boolean;
  content: Record<string, unknown>;
}

export interface SupportedLanguage {
  code: string;
  englishName: string;
  nativeName: string;
  euPriority: boolean;
  summaryHeading: string;
  presentLabel: string;
  technologiesLabel: string;
  techStackLabel: string;
  gpaLabel: string;
  degreeConnector: string;
  subjectPrefix: string;
  defaultSalutation: string;
  defaultSignOff: string;
  sectionTitles: Record<string, string>;
  skillCategories: Record<string, string>;
}

export interface TranslateDocumentRequest {
  targetLanguage: string;
  mode?: 'NEW_COPY' | 'NEW_VERSION';
  preserveTechTermsAndCompanyNames?: boolean;
}

export interface GeneratedResumeVersionSummary {
  id: number;
  versionNumber: number;
  versionNote?: string | null;
  templateId: number;
  languageCode?: string;
  estimatedAtsScore?: number | null;
  createdAt: string;
}

export interface GeneratedResumeSummary {
  id: number;
  jobDescriptionId: number;
  templateId: number;
  templateName: string;
  title: string;
  companyName: string;
  jobTitle: string;
  languageCode?: string;
  status: string;
  estimatedAtsScore?: number | null;
  currentVersionNumber: number;
  lastEditedAt?: string | null;
  createdAt: string;
}

export interface GeneratedResume {
  id: number;
  jobDescriptionId: number;
  masterResumeVersionId?: number | null;
  activeVersionId: number;
  currentVersionNumber: number;
  templateId: number;
  template: ResumeTemplate;
  title: string;
  companyName: string;
  jobTitle: string;
  languageCode?: string;
  status: string;
  estimatedAtsScore?: number | null;
  contactInfo: PersonalDetails;
  professionalSummary: string;
  tailoringNotes?: string | null;
  sections: ResumeSection[];
  versions: GeneratedResumeVersionSummary[];
  lastEditedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateResumeRequest {
  jobDescriptionId: number;
  templateId?: number | null;
  masterResumeVersionId?: number | null;
  additionalInstructions?: string | null;
  title?: string | null;
  targetLanguage?: string | null;
}

export interface UpdateResumeRequest {
  title?: string | null;
  templateId?: number | null;
  status?: string | null;
  contactInfo?: PersonalDetails | null;
  professionalSummary?: string | null;
  sections?: ResumeSection[];
  createNewVersion?: boolean;
  versionNote?: string | null;
  languageCode?: string | null;
}

export interface RegenerateSectionRequest {
  sectionType: string;
  itemIndex?: number | null;
  actionType: string;
  additionalInstructions?: string | null;
  currentText?: string | null;
  currentItem?: Record<string, unknown> | null;
}

export interface RegenerateSectionResponse {
  sectionType: string;
  actionType: string;
  suggestedText: string;
  suggestedBullets: string[];
  rationale: string;
  keywordsAligned: string[];
  modelUsed: string;
  promptVersion: string;
}

export interface ResumeEvaluationResult {
  estimatedAtsScore: number;
  factualAlignmentScore: number;
  strengths: string[];
  warnings: string[];
  suggestions: string[];
  modelUsed: string;
  promptVersion: string;
}

export interface DocumentExportRecord {
  id: number;
  generatedResumeId: number;
  generatedResumeVersionId: number;
  templateId: number;
  languageCode?: string;
  exportFormat: 'DOCX' | 'PDF' | string;
  fileName: string;
  fileSizeBytes: number;
  createdAt: string;
}

export type CoverLetterTone = 'PROFESSIONAL' | 'FORMAL' | 'CONCISE' | 'ENTHUSIASTIC' | string;

export interface CoverLetterVersionSummary {
  id: number;
  versionNumber: number;
  versionNote?: string | null;
  templateId: number;
  languageCode: string;
  tone: CoverLetterTone;
  aiModel?: string | null;
  createdAt: string;
}

export interface CoverLetterSummary {
  id: number;
  jobDescriptionId: number;
  generatedResumeId?: number | null;
  templateId: number;
  templateName: string;
  title: string;
  companyName: string;
  jobTitle: string;
  languageCode: string;
  tone: CoverLetterTone;
  status: string;
  currentVersionNumber: number;
  lastEditedAt?: string | null;
  createdAt: string;
}

export interface CoverLetter {
  id: number;
  jobDescriptionId: number;
  masterResumeVersionId: number;
  generatedResumeId?: number | null;
  activeVersionId: number;
  currentVersionNumber: number;
  templateId: number;
  template: ResumeTemplate;
  title: string;
  companyName: string;
  jobTitle: string;
  languageCode: string;
  tone: CoverLetterTone;
  status: string;
  contactInfo: PersonalDetails;
  recipientName?: string | null;
  recipientTitle?: string | null;
  companyAddress?: string | null;
  letterDate?: string | null;
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
  signatureName: string;
  keywordsHighlighted: string[];
  tailoringNotes?: string | null;
  aiModel?: string | null;
  promptVersion?: string | null;
  versions: CoverLetterVersionSummary[];
  lastEditedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateCoverLetterRequest {
  jobDescriptionId: number;
  generatedResumeId?: number | null;
  masterResumeVersionId?: number | null;
  templateId?: number | null;
  targetLanguage?: string | null;
  tone?: CoverLetterTone | null;
  recipientName?: string | null;
  recipientTitle?: string | null;
  companyAddress?: string | null;
  additionalInstructions?: string | null;
  title?: string | null;
}

export interface UpdateCoverLetterRequest {
  title?: string | null;
  templateId?: number | null;
  status?: string | null;
  languageCode?: string | null;
  tone?: CoverLetterTone | null;
  contactInfo?: PersonalDetails | null;
  recipientName?: string | null;
  recipientTitle?: string | null;
  companyAddress?: string | null;
  letterDate?: string | null;
  subjectLine?: string | null;
  salutation?: string | null;
  openingParagraph?: string | null;
  bodyParagraphs?: string[];
  closingParagraph?: string | null;
  signOff?: string | null;
  signatureName?: string | null;
  createNewVersion?: boolean;
  versionNote?: string | null;
}

export interface ImproveCoverLetterRequest {
  actionType:
    | 'IMPROVE_WRITING'
    | 'MAKE_CONCISE'
    | 'MORE_FORMAL'
    | 'ALIGN_JD'
    | 'REGENERATE_OPENING'
    | 'REGENERATE_BODY'
    | 'REGENERATE_CLOSING'
    | 'REGENERATE_FULL'
    | string;
  tone?: CoverLetterTone | null;
  additionalInstructions?: string | null;
}

export interface CoverLetterRefinementResult {
  actionType: string;
  subjectLine: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraphs: string[];
  closingParagraph: string;
  signOff: string;
  rationale: string;
  keywordsAligned: string[];
  modelUsed: string;
  promptVersion: string;
}

export interface CoverLetterExportRecord {
  id: number;
  coverLetterId: number;
  coverLetterVersionId: number;
  templateId: number;
  languageCode: string;
  exportFormat: 'DOCX' | 'PDF' | string;
  fileName: string;
  fileSizeBytes: number;
  createdAt: string;
}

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

export function formatPersonNameForFilename(rawName?: string | null): string {
  if (!rawName || !rawName.trim()) {
    return 'Candidate';
  }
  let clean = rawName.trim().replace(/\s+/g, ' ');
  if (clean === clean.toUpperCase()) {
    clean = clean.split(' ').map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '')).join(' ');
  }
  return clean.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'Candidate';
}

export function buildDownloadFilename(rawName?: string | null, target?: string | null, format = 'pdf'): string {
  const cleanName = formatPersonNameForFilename(rawName);
  const targetClean = target
    ? target.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
    : '';
  const ext = (format || 'pdf').toLowerCase().replace('.', '');
  return targetClean ? `${cleanName}_${targetClean}.${ext}` : `${cleanName}.${ext}`;
}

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

export type MockTestDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'MIXED' | string;

export interface CreateMockTestRequest {
  jobDescriptionId?: number | null;
  jobPosition?: string | null;
  skills: string[];
  difficulty: MockTestDifficulty;
  totalQuestions: 10 | 20 | 30 | 50 | number;
  codingQuestionsCount?: number | null;
  instantFeedback?: boolean;
}

export interface MockTestQuestion {
  id: number;
  questionOrder: number;
  questionType: 'MCQ' | 'CODING' | string;
  topicSkill: string;
  difficulty: string;
  questionText: string;
  options: string[];
  correctOptionIndex?: number | null;
  explanation?: string | null;
  programmingLanguage?: string | null;
  starterCode?: string | null;
  sampleInput?: string | null;
  expectedOutput?: string | null;
  referenceSolution?: string | null;
  userSelectedOption?: number | null;
  userCode?: string | null;
  answered: boolean;
  isCorrect?: boolean | null;
  codingScore?: number | null;
  aiFeedback?: string | null;
}

export interface SkillBreakdown {
  topicSkill: string;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalCount: number;
  accuracyPct: number;
  status: 'STRONG' | 'AVERAGE' | 'NEEDS_IMPROVEMENT' | string;
}

export interface MockTestImprovementReport {
  overallVerdict: string;
  skillBreakdown: SkillBreakdown[];
  strengths: string[];
  weakTopics: string[];
  improvementSuggestions: string[];
  recommendedPracticePlan: string[];
}

export interface MockTestSummary {
  id: number;
  jobDescriptionId?: number | null;
  title: string;
  jobPosition: string;
  skills: string[];
  difficulty: string;
  totalQuestions: number;
  codingQuestionsCount: number;
  mcqQuestionsCount: number;
  durationSeconds: number;
  remainingSeconds: number;
  instantFeedback: boolean;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED' | string;
  aiModel?: string | null;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  answeredCount: number;
  scorePercentage: number;
  codingScoreAvg: number;
  improvementSummary?: string | null;
  startedAt: string;
  expiresAt: string;
  submittedAt?: string | null;
  timeSpentSeconds: number;
  createdAt: string;
}

export interface MockTestDetail {
  test: MockTestSummary;
  questions: MockTestQuestion[];
  improvementReport?: MockTestImprovementReport | null;
}

export interface MockTestListResponse {
  items: MockTestSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  totalTests: number;
  completedTests: number;
  averageScorePct: number;
  bestScorePct: number;
}

