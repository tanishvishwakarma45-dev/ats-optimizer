import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { CheckCircle2, ChevronRight, MessageSquareCode, Trash2 } from 'lucide-react';
import {
  evaluateInterviewAnswer,
  generateInterviewQuestions,
  generateInterviewSummary,
} from '../lib/api';
import {
  db,
  formatFirestoreDate,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  InterviewQuestionItem,
  MockInterviewRecord,
  ResumeRecord,
} from '../types/career';

interface MockInterviewPageProps {
  userId: string;
  targetRole?: string;
  activeResume?: ResumeRecord;
  interviews: MockInterviewRecord[];
}

export function MockInterviewPage({
  userId,
  targetRole,
  activeResume,
  interviews,
}: MockInterviewPageProps) {
  const [role, setRole] = useState(targetRole || 'Full-Stack Developer');
  const [interviewType, setInterviewType] = useState<'Technical' | 'HR' | 'Mixed'>('Technical');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [useResumeContext, setUseResumeContext] = useState(true);

  const [starting, setStarting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState('');

  const activeInterview = useMemo(() => {
    if (activeInterviewId) {
      const found = interviews.find((i) => i.id === activeInterviewId);
      if (found) return found;
    }
    return interviews[0] ?? null;
  }, [interviews, activeInterviewId]);

  const currentQuestion = activeInterview?.questions[currentIndex] ?? null;

  const handleStartInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (role.trim().length < 2) {
      setErrorMsg('Please enter a target role.');
      return;
    }

    setStarting(true);
    try {
      const generated = await generateInterviewQuestions({
        role: role.trim(),
        interviewType,
        difficulty,
        questionCount,
        resumeText: useResumeContext && activeResume ? activeResume.extractedText : undefined,
      });

      const initialQuestions: InterviewQuestionItem[] = generated.questions.map((q) => ({
        question: q.question,
        idealPoints: q.idealPoints,
        answer: '',
        score: 0,
        feedback: '',
      }));

      const created = await addDoc(collection(db, 'interviews'), {
        userId,
        role: role.trim().slice(0, 150),
        interviewType,
        difficulty,
        status: 'in_progress',
        questions: initialQuestions,
        overallScore: 0,
        finalSummary: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setActiveInterviewId(created.id);
      setCurrentIndex(0);
      setDraftAnswer('');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start interview.');
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!activeInterview || !currentQuestion || activeInterview.status === 'completed') return;
    if (!draftAnswer.trim()) {
      setErrorMsg('Please write your response before submitting.');
      return;
    }

    setErrorMsg(null);
    setEvaluating(true);
    try {
      const evaluation = await evaluateInterviewAnswer({
        role: activeInterview.role,
        interviewType: activeInterview.interviewType,
        difficulty: activeInterview.difficulty,
        question: currentQuestion.question,
        idealPoints: currentQuestion.idealPoints,
        answer: draftAnswer.trim(),
      });

      const updatedQuestions = activeInterview.questions.map((q, idx) =>
        idx === currentIndex
          ? {
              ...q,
              answer: draftAnswer.trim(),
              score: evaluation.score,
              feedback: evaluation.feedback,
            }
          : q,
      );

      await updateDoc(doc(db, 'interviews', activeInterview.id), {
        questions: updatedQuestions,
        updatedAt: serverTimestamp(),
      });

      setDraftAnswer('');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Failed to evaluate answer.');
    } finally {
      setEvaluating(false);
    }
  };

  const handleCompleteInterview = async () => {
    if (!activeInterview || activeInterview.status === 'completed') return;
    setErrorMsg(null);
    setCompleting(true);
    try {
      const answered = activeInterview.questions.filter((q) => q.answer.trim().length > 0);
      const summary = await generateInterviewSummary({
        role: activeInterview.role,
        interviewType: activeInterview.interviewType,
        difficulty: activeInterview.difficulty,
        questions: answered.length > 0 ? answered : activeInterview.questions,
      });

      await updateDoc(doc(db, 'interviews', activeInterview.id), {
        questions: activeInterview.questions,
        overallScore: Math.max(0, Math.min(100, Math.round(summary.overallScore))),
        finalSummary: summary.finalSummary.slice(0, 2900),
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to finalize interview report.');
    } finally {
      setCompleting(false);
    }
  };

  const handleDeleteInterview = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'interviews', id));
      if (activeInterviewId === id) {
        setActiveInterviewId(null);
        setCurrentIndex(0);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `interviews/${id}`);
    }
  };

  const answeredCount = activeInterview
    ? activeInterview.questions.filter((q) => q.answer.trim().length > 0).length
    : 0;

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-950/30 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interview Setup & History */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleStartInterview}
            className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4"
          >
            <h2 className="text-base font-display font-semibold text-white">
              New Mock Interview
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Type</label>
                <select
                  value={interviewType}
                  onChange={(e) =>
                    setInterviewType(e.target.value as 'Technical' | 'HR' | 'Mixed')
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Technical">Technical</option>
                  <option value="HR">HR / Behavioral</option>
                  <option value="Mixed">Mixed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Questions</label>
              <div className="grid grid-cols-3 gap-2">
                {[3, 5, 8].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionCount(count)}
                    className={`py-2 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                      questionCount === count
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                        : 'bg-[#090E1A] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {count} Qs
                  </button>
                ))}
              </div>
            </div>

            {activeResume && (
              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useResumeContext}
                  onChange={(e) => setUseResumeContext(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-indigo-600"
                />
                <span>Tailor questions using {activeResume.fileName}</span>
              </label>
            )}

            <button
              type="submit"
              disabled={starting}
              className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {starting ? 'Generating Questions...' : 'Start Interview Session'}
            </button>
          </form>

          {/* Past Sessions */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-3">
            <h3 className="text-sm font-display font-semibold text-white">Interview Sessions</h3>
            {interviews.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No sessions recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {interviews.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                      activeInterview?.id === item.id
                        ? 'border-indigo-500/40 bg-indigo-950/20'
                        : 'border-slate-800/80 bg-[#090E1A] hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveInterviewId(item.id);
                        setCurrentIndex(0);
                        setDraftAnswer('');
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-sm font-medium text-white truncate">{item.role}</div>
                      <div className="text-xs text-slate-400 mt-0.5 font-mono">
                        {item.interviewType} · {item.difficulty} ·{' '}
                        {item.status === 'completed'
                          ? `${item.overallScore}/100`
                          : 'In Progress'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteInterview(item.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                      aria-label={`Delete interview ${item.role}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Interview Room or Report */}
        <div className="lg:col-span-8">
          {activeInterview ? (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    {activeInterview.interviewType} · {activeInterview.difficulty} ·{' '}
                    {formatFirestoreDate(activeInterview.createdAt)}
                  </div>
                  <h2 className="text-xl font-display font-bold text-white mt-1">
                    {activeInterview.role}
                  </h2>
                </div>

                {activeInterview.status === 'completed' ? (
                  <div className="text-right">
                    <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums">
                      {activeInterview.overallScore}/100
                    </div>
                    <div className="text-xs text-slate-400">Final Score</div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCompleteInterview()}
                    disabled={completing || answeredCount === 0}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {completing
                      ? 'Generating Debrief...'
                      : `Finish & Generate Report (${answeredCount}/${activeInterview.questions.length})`}
                  </button>
                )}
              </div>

              {activeInterview.status === 'completed' && activeInterview.finalSummary && (
                <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-950/15 space-y-1.5">
                  <div className="text-xs font-mono text-emerald-400 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Final Interview Debrief
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {activeInterview.finalSummary}
                  </p>
                </div>
              )}

              {/* Question Selector Tabs */}
              <div className="flex flex-wrap gap-2">
                {activeInterview.questions.map((q, idx) => {
                  const isAnswered = q.answer.trim().length > 0;
                  const isCurrent = idx === currentIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setDraftAnswer('');
                      }}
                      className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : isAnswered
                            ? 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300'
                            : 'bg-[#090E1A] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Q{idx + 1}
                      {isAnswered ? ` · ${q.score}` : ''}
                    </button>
                  );
                })}
              </div>

              {currentQuestion && (
                <div className="space-y-5">
                  <div className="p-5 rounded-xl bg-[#090E1A] border border-slate-800/80 space-y-2">
                    <div className="text-xs font-mono text-indigo-400">
                      Question {currentIndex + 1} of {activeInterview.questions.length}
                    </div>
                    <p className="text-base font-medium text-white leading-relaxed">
                      {currentQuestion.question}
                    </p>
                  </div>

                  {currentQuestion.answer ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-[#090E1A] border border-slate-800/80 space-y-1.5">
                        <div className="text-xs font-mono text-slate-400">Your Answer</div>
                        <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {currentQuestion.answer}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-indigo-950/20 border border-indigo-500/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-indigo-300">
                            AI Interviewer Evaluation
                          </span>
                          <span className="text-sm font-mono font-bold text-white tabular-nums">
                            {currentQuestion.score}/100
                          </span>
                        </div>
                        <p className="text-sm text-slate-200 leading-relaxed">
                          {currentQuestion.feedback}
                        </p>
                      </div>

                      {currentIndex < activeInterview.questions.length - 1 && (
                        <button
                          type="button"
                          onClick={() => setCurrentIndex((prev) => prev + 1)}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          Next Question
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : activeInterview.status === 'in_progress' ? (
                    <div className="space-y-3">
                      <textarea
                        value={draftAnswer}
                        onChange={(e) => setDraftAnswer(e.target.value)}
                        rows={6}
                        placeholder="Structure your answer clearly (e.g. STAR method for HR or trade-offs & complexity for technical questions)..."
                        className="w-full px-4 py-3 text-sm rounded-xl bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-xs text-slate-500">
                          Answers are evaluated immediately and saved to your session.
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSubmitAnswer()}
                          disabled={evaluating}
                          className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {evaluating ? 'Evaluating Answer...' : 'Submit Answer'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      This question was skipped before the interview was finalized.
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1320]/60 p-12 text-center space-y-3">
              <MessageSquareCode className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-base font-display font-semibold text-white">
                Ready for Interview Practice
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Configure your target role, round type, and difficulty on the left to start an
                AI-evaluated mock interview.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
