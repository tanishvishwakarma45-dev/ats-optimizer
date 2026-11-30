import { Type } from '@google/genai';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import {
  extractJsonFromText,
  GEMINI_MODEL,
  getDefaultThinkingConfig,
  getGeminiClient,
} from './gemini.ts';
import { parseResumeBuffer } from './resumeParser.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg || 'AI processing failed.' };
}

// 1. Parse uploaded PDF/DOCX resume
router.post('/resumes/parse', requireAuth, (req: AuthenticatedRequest, res) => {
  upload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const errMsg =
        uploadErr instanceof Error ? uploadErr.message : 'File upload failed (max 5 MB PDF/DOCX).';
      res.status(400).json({ error: errMsg });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF or DOCX file to upload.' });
      return;
    }

    try {
      const parsed = await parseResumeBuffer(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname,
      );
      res.json({
        fileName: req.file.originalname.slice(0, 180),
        fileType: parsed.fileType,
        fileSize: req.file.size,
        extractedText: parsed.extractedText,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to parse file.' });
    }
  });
});

// 2. Analyze Resume (ATS Heuristic Score & Recommendations)
const analyzeSchema = z.object({
  resumeText: z.string().min(30).max(40000),
  targetRole: z.string().max(120).optional(),
});

const analysisOutputSchema = z.object({
  atsScore: z.number().min(0).max(100),
  summary: z.string().min(1).max(2000),
  technicalSkills: z.array(z.string()).max(40),
  softSkills: z.array(z.string()).max(25),
  missingSkills: z.array(z.string()).max(30),
  strengths: z.array(z.string()).max(15),
  weaknesses: z.array(z.string()).max(15),
  suggestions: z.array(z.string()).max(20),
  sectionScores: z.object({
    experience: z.number().min(0).max(100),
    skills: z.number().min(0).max(100),
    education: z.number().min(0).max(100),
    formatting: z.number().min(0).max(100),
  }),
});

router.post('/resumes/analyze', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = analyzeSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Resume text must be between 30 and 40,000 characters.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { resumeText, targetRole } = parsedBody.data;
    const roleContext = targetRole?.trim()
      ? `Target role context: ${targetRole.trim()}.`
      : 'Evaluate for modern software/technical & general professional roles based on the resume content.';

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Analyze this resume and return structured JSON only.\n${roleContext}\n\nResume:\n${resumeText}`,
      config: {
        systemInstruction:
          'You are an expert technical recruiter and ATS evaluator. Provide an honest, constructive heuristic ATS score (0-100) and section scores (experience, skills, education, formatting from 0-100). Be specific and concise. Never fabricate skills the candidate did not list in technicalSkills or softSkills.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            atsScore: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            sectionScores: {
              type: Type.OBJECT,
              properties: {
                experience: { type: Type.INTEGER },
                skills: { type: Type.INTEGER },
                education: { type: Type.INTEGER },
                formatting: { type: Type.INTEGER },
              },
              required: ['experience', 'skills', 'education', 'formatting'],
            },
          },
          required: [
            'atsScore',
            'summary',
            'technicalSkills',
            'softSkills',
            'missingSkills',
            'strengths',
            'weaknesses',
            'suggestions',
            'sectionScores',
          ],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = analysisOutputSchema.parse(json);
    res.json({
      ...validated,
      atsScore: Math.round(validated.atsScore),
      sectionScores: {
        experience: Math.round(validated.sectionScores.experience),
        skills: Math.round(validated.sectionScores.skills),
        education: Math.round(validated.sectionScores.education),
        formatting: Math.round(validated.sectionScores.formatting),
      },
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Job Matcher
const jobMatchInputSchema = z.object({
  resumeText: z.string().min(30).max(40000),
  jobTitle: z.string().min(2).max(150),
  company: z.string().max(150).optional().default(''),
  jobDescription: z.string().min(20).max(25000),
});

const jobMatchOutputSchema = z.object({
  matchScore: z.number().min(0).max(100),
  matchedSkills: z.array(z.string()).max(40),
  missingSkills: z.array(z.string()).max(40),
  recommendations: z.array(z.string()).max(15),
  fitSummary: z.string().min(1).max(2000),
});

router.post('/jobs/match', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = jobMatchInputSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please provide a valid job title, job description, and resume.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { resumeText, jobTitle, company, jobDescription } = parsedBody.data;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Compare the candidate's resume against the target job description.\nJob Title: ${jobTitle}\nCompany: ${company || 'Not specified'}\n\nJob Description:\n${jobDescription}\n\nCandidate Resume:\n${resumeText}`,
      config: {
        systemInstruction:
          'You are a talent matching specialist. Extract required skills from the job description, compare against the resume, compute an accurate matchScore (0-100) reflecting skill coverage and role alignment, and provide actionable tailoring recommendations.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matchScore: { type: Type.INTEGER },
            matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            fitSummary: { type: Type.STRING },
          },
          required: ['matchScore', 'matchedSkills', 'missingSkills', 'recommendations', 'fitSummary'],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = jobMatchOutputSchema.parse(json);
    res.json({
      ...validated,
      matchScore: Math.round(validated.matchScore),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Mock Interview - Start (Generate Questions)
const interviewStartSchema = z.object({
  role: z.string().min(2).max(150),
  interviewType: z.enum(['Technical', 'HR', 'Mixed']),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  questionCount: z.number().int().min(3).max(10),
  resumeText: z.string().max(15000).optional(),
});

const interviewQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(5).max(1000),
        idealPoints: z.string().min(5).max(1000),
      }),
    )
    .min(1)
    .max(10),
});

router.post('/interviews/start', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = interviewStartSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Invalid interview setup parameters.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { role, interviewType, difficulty, questionCount, resumeText } = parsedBody.data;
    const resumeHint = resumeText?.trim()
      ? `\nTailor relevant questions to this candidate background:\n${resumeText.slice(0, 6000)}`
      : '';

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Generate ${questionCount} realistic ${difficulty}-level ${interviewType} interview questions for a ${role} position.${resumeHint}`,
      config: {
        systemInstruction:
          'You are a senior hiring interviewer. Generate clear, practical, non-repetitive interview questions and a brief idealPoints rubric for what a strong answer covers.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  idealPoints: { type: Type.STRING },
                },
                required: ['question', 'idealPoints'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = interviewQuestionsSchema.parse(json);
    res.json(validated);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Mock Interview - Evaluate Answer
const evaluateAnswerSchema = z.object({
  role: z.string().min(2).max(150),
  interviewType: z.enum(['Technical', 'HR', 'Mixed']),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  question: z.string().min(5).max(1500),
  idealPoints: z.string().max(1500).optional(),
  answer: z.string().min(1).max(8000),
});

const evaluateOutputSchema = z.object({
  score: z.number().min(0).max(100),
  feedback: z.string().min(1).max(2000),
});

router.post('/interviews/evaluate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = evaluateAnswerSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please provide an answer before submitting.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { role, interviewType, difficulty, question, idealPoints, answer } = parsedBody.data;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Role: ${role} (${difficulty} ${interviewType})\nQuestion: ${question}\nEvaluation criteria: ${idealPoints || 'Technical accuracy, clarity, completeness'}\n\nCandidate Answer:\n${answer}`,
      config: {
        systemInstruction:
          'You are an experienced technical and behavioral interviewer. Score the answer fairly from 0 to 100 based on technical correctness, clarity, depth, and completeness. Provide concise, actionable feedback including what was strong and what to improve.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            feedback: { type: Type.STRING },
          },
          required: ['score', 'feedback'],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = evaluateOutputSchema.parse(json);
    res.json({
      score: Math.round(validated.score),
      feedback: validated.feedback,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. Mock Interview - Final Summary
const interviewSummarySchema = z.object({
  role: z.string().min(2).max(150),
  interviewType: z.enum(['Technical', 'HR', 'Mixed']),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  questions: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
        score: z.number(),
        feedback: z.string(),
      }),
    )
    .min(1)
    .max(15),
});

router.post('/interviews/summary', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = interviewSummarySchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Invalid interview data for summary.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { role, interviewType, difficulty, questions } = parsedBody.data;
    const avgScore = Math.round(
      questions.reduce((acc, q) => acc + q.score, 0) / Math.max(questions.length, 1),
    );

    const transcript = questions
      .map(
        (q, idx) =>
          `Q${idx + 1}: ${q.question}\nScore: ${q.score}/100\nFeedback: ${q.feedback}`,
      )
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Summarize this ${difficulty} ${interviewType} interview for ${role} (average score ${avgScore}/100):\n\n${transcript}`,
      config: {
        systemInstruction:
          'Write a crisp, encouraging executive interview debrief in 3-5 sentences covering overall readiness, top strengths demonstrated, and top 2 focus areas to practice next.',
        thinkingConfig: getDefaultThinkingConfig(),
      },
    });

    res.json({
      overallScore: avgScore,
      finalSummary: (response.text ?? 'Interview completed. Review each question feedback above.').slice(
        0,
        2800,
      ),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. Study Assistant - Streaming Chat (SSE)
const chatStreamSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(20000),
      }),
    )
    .min(1)
    .max(30),
  topic: z.string().max(150).optional(),
});

router.post('/chat/stream', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = chatStreamSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please enter a valid message.' });
    return;
  }

  const { messages, topic } = parsedBody.data;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  try {
    const ai = getGeminiClient();
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const topicInstruction = topic?.trim()
      ? `Current study focus topic: ${topic.trim()}. `
      : '';

    const stream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: `${topicInstruction}You are CareerPilot AI Study Assistant, a crisp, practical engineering tutor and career mentor. Explain concepts clearly with real-world examples, clean markdown code snippets when helpful, common pitfalls, and follow-up practice ideas.`,
        thinkingConfig: getDefaultThinkingConfig(),
      },
    });

    for await (const chunk of stream) {
      if (clientClosed || res.destroyed) break;
      if (chunk.text) {
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    }

    if (!clientClosed && !res.destroyed) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err) {
    const formatted = formatGeminiError(err);
    if (!res.destroyed) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: formatted.message })}\n\n`);
      res.end();
    }
  }
});

// 8. Learning Roadmap Generator
const roadmapInputSchema = z.object({
  targetRole: z.string().min(2).max(150),
  experienceLevel: z.string().max(60).optional(),
  timeframe: z.string().min(2).max(80),
  focusSkills: z.array(z.string()).max(20).optional(),
});

const roadmapOutputSchema = z.object({
  milestones: z
    .array(
      z.object({
        title: z.string().min(2).max(160),
        description: z.string().min(5).max(600),
        topics: z.array(z.string()).min(1).max(10),
      }),
    )
    .min(3)
    .max(10),
});

router.post('/roadmaps/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = roadmapInputSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please specify a target role and timeframe.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { targetRole, experienceLevel, timeframe, focusSkills } = parsedBody.data;
    const skillsNote = focusSkills?.length
      ? `Prioritize addressing these skill gaps: ${focusSkills.join(', ')}.`
      : '';

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Build a practical step-by-step learning roadmap for a ${experienceLevel || 'Mid-Level'} candidate targeting "${targetRole}" over ${timeframe}. ${skillsNote}`,
      config: {
        systemInstruction:
          'Generate 5 to 7 sequential, actionable learning milestones. Each milestone needs a clear title, concise description, and 3-6 specific study topics.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['title', 'description', 'topics'],
              },
            },
          },
          required: ['milestones'],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = roadmapOutputSchema.parse(json);
    res.json({
      milestones: validated.milestones.map((m, idx) => ({
        id: `m-${idx + 1}`,
        ...m,
        completed: false,
      })),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9. Practice Quiz Generator
const quizInputSchema = z.object({
  topic: z.string().min(2).max(150),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  questionCount: z.number().int().min(3).max(10),
});

const quizOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(5).max(800),
        options: z.array(z.string()).length(4),
        correctAnswer: z.string().min(1).max(400),
        explanation: z.string().min(5).max(800),
      }),
    )
    .min(1)
    .max(10),
});

router.post('/quizzes/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsedBody = quizInputSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please specify a valid quiz topic and question count.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { topic, difficulty, questionCount } = parsedBody.data;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Generate ${questionCount} multiple-choice practice questions on "${topic}" at ${difficulty} difficulty. Ensure correctAnswer matches one of the 4 options verbatim.`,
      config: {
        systemInstruction:
          'You are an engineering educator. Create clear, unambiguous multiple-choice questions with exactly 4 distinct options, the exact verbatim correctAnswer string from options, and a helpful explanation.',
        thinkingConfig: getDefaultThinkingConfig(),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['question', 'options', 'correctAnswer', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const json = extractJsonFromText(response.text);
    const validated = quizOutputSchema.parse(json);
    res.json(validated);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
