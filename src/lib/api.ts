import { auth } from './firebase';
import type {
  InterviewQuestionItem,
  QuizQuestionItem,
  RoadmapMilestone,
  SectionScores,
} from '../types/career';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to run AI actions.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function parseResumeFile(file: File): Promise<{
  fileName: string;
  fileType: 'pdf' | 'docx';
  fileSize: number;
  extractedText: string;
}> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/resumes/parse', {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Failed to parse resume file.');
  }
  return data;
}

export async function analyzeResumeText(payload: {
  resumeText: string;
  targetRole?: string;
}): Promise<{
  atsScore: number;
  summary: string;
  technicalSkills: string[];
  softSkills: string[];
  missingSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  sectionScores: SectionScores;
}> {
  return postJson('/api/resumes/analyze', payload);
}

export async function matchResumeToJob(payload: {
  resumeText: string;
  jobTitle: string;
  company?: string;
  jobDescription: string;
}): Promise<{
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  recommendations: string[];
  fitSummary: string;
}> {
  return postJson('/api/jobs/match', payload);
}

export async function generateInterviewQuestions(payload: {
  role: string;
  interviewType: 'Technical' | 'HR' | 'Mixed';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questionCount: number;
  resumeText?: string;
}): Promise<{
  questions: { question: string; idealPoints: string }[];
}> {
  return postJson('/api/interviews/start', payload);
}

export async function evaluateInterviewAnswer(payload: {
  role: string;
  interviewType: 'Technical' | 'HR' | 'Mixed';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  question: string;
  idealPoints?: string;
  answer: string;
}): Promise<{ score: number; feedback: string }> {
  return postJson('/api/interviews/evaluate', payload);
}

export async function generateInterviewSummary(payload: {
  role: string;
  interviewType: 'Technical' | 'HR' | 'Mixed';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questions: InterviewQuestionItem[];
}): Promise<{ overallScore: number; finalSummary: string }> {
  return postJson('/api/interviews/summary', payload);
}

export async function generateLearningRoadmap(payload: {
  targetRole: string;
  experienceLevel?: string;
  timeframe: string;
  focusSkills?: string[];
}): Promise<{ milestones: RoadmapMilestone[] }> {
  return postJson('/api/roadmaps/generate', payload);
}

export async function generatePracticeQuiz(payload: {
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questionCount: number;
}): Promise<{
  questions: Omit<QuizQuestionItem, 'selectedAnswer'>[];
}> {
  return postJson('/api/quizzes/generate', payload);
}

export async function streamStudyChat(
  payload: {
    messages: { role: 'user' | 'assistant'; content: string }[];
    topic?: string;
  },
  callbacks: {
    onChunk: (text: string) => void;
    onDone: () => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal,
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || 'Failed to connect to AI stream.');
  }

  if (!res.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        currentEvent = 'message';
        continue;
      }
      if (line.startsWith('event:')) {
        currentEvent = line.slice('event:'.length).trim();
        continue;
      }
      if (line.startsWith('data:')) {
        const dataStr = line.slice('data:'.length).trim();
        if (dataStr === '[DONE]') {
          callbacks.onDone();
          return;
        }
        try {
          const parsed = JSON.parse(dataStr) as { text?: string; error?: string };
          if (currentEvent === 'error' || parsed.error) {
            callbacks.onError(parsed.error || 'AI stream encountered an error.');
            return;
          }
          if (parsed.text) {
            callbacks.onChunk(parsed.text);
          }
        } catch {
          // Ignore incomplete JSON line fragments until next read
        }
      }
    }
  }

  callbacks.onDone();
}
