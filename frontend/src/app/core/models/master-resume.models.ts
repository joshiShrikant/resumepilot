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
