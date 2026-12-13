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
