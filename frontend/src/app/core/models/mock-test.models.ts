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
