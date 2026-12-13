import type { PersonalDetails } from './master-resume.models';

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
