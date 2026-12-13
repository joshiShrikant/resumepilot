import type { PersonalDetails } from './master-resume.models';
import type { ResumeTemplate } from './resume.models';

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
