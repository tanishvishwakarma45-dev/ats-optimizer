export type ExperienceLevel = 'Student' | 'Junior' | 'Mid-Level' | 'Senior' | 'Staff';

export type WorkspaceTab =
  | 'overview'
  | 'resume'
  | 'jobs'
  | 'interview'
  | 'study'
  | 'roadmap'
  | 'analytics'
  | 'settings';

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  photoURL?: string;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  education?: string;
  skills?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeRecord {
  id: string;
  userId: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'text';
  fileSize: number;
  extractedText: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SectionScores {
  experience: number;
  skills: number;
  education: number;
  formatting: number;
}

export interface ResumeAnalysisRecord {
  id: string;
  userId: string;
  resumeId: string;
  resumeName: string;
  atsScore: number;
  summary: string;
  technicalSkills: string[];
  softSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  sectionScores: SectionScores;
  createdAt?: unknown;
}

export interface JobMatchRecord {
  id: string;
  userId: string;
  resumeId: string;
  resumeName: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendations: string[];
  fitSummary: string;
  createdAt?: unknown;
}

export interface InterviewQuestionItem {
  question: string;
  idealPoints: string;
  answer: string;
  score: number;
  feedback: string;
}

export interface MockInterviewRecord {
  id: string;
  userId: string;
  role: string;
  interviewType: 'Technical' | 'HR' | 'Mixed';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  status: 'in_progress' | 'completed';
  questions: InterviewQuestionItem[];
  overallScore: number;
  finalSummary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyChatRecord {
  id: string;
  userId: string;
  title: string;
  topic: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: unknown;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  description: string;
  topics: string[];
  completed: boolean;
}

export interface LearningRoadmapRecord {
  id: string;
  userId: string;
  targetRole: string;
  timeframe: string;
  milestones: RoadmapMilestone[];
  progress: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  selectedAnswer: string;
}

export interface QuizAttemptRecord {
  id: string;
  userId: string;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: QuizQuestionItem[];
  score: number;
  status: 'in_progress' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}
