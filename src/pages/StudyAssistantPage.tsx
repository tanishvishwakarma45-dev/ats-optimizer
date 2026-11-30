import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  GraduationCap,
  Plus,
  Send,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { generatePracticeQuiz, streamStudyChat } from '../lib/api';
import {
  db,
  formatFirestoreDate,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  ChatMessageRecord,
  QuizAttemptRecord,
  QuizQuestionItem,
  StudyChatRecord,
} from '../types/career';

interface StudyAssistantPageProps {
  userId: string;
  chats: StudyChatRecord[];
  quizzes: QuizAttemptRecord[];
}

function getTimestampSeconds(ts: unknown): number {
  if (!ts) return Date.now() / 1000;
  if (ts instanceof Timestamp) return ts.seconds + ts.nanoseconds / 1e9;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return 0;
}

const QUICK_PROMPTS = [
  'Explain JWT authentication with refresh tokens and a Node.js example',
  'Compare SQL vs NoSQL indexing trade-offs for high-write workloads',
  'Walk through React reconciliation and how to prevent unnecessary re-renders',
  'Explain system design for a rate limiter using token bucket',
];

export function StudyAssistantPage({ userId, chats, quizzes }: StudyAssistantPageProps) {
  const [subMode, setSubMode] = useState<'chat' | 'quiz'>('chat');

  // Chat state
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Quiz state
  const [quizTopic, setQuizTopic] = useState('React Hooks & State Management');
  const [quizDifficulty, setQuizDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [quizCount, setQuizCount] = useState(5);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [quizError, setQuizError] = useState<string | null>(null);

  const selectedChatId = activeChatId ?? chats[0]?.id ?? null;

  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }
    const path = `chats/${selectedChatId}/messages`;
    const q = query(collection(db, path), where('userId', '==', userId));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items: ChatMessageRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessageRecord, 'id'>),
        }));
        items.sort((a, b) => getTimestampSeconds(a.createdAt) - getTimestampSeconds(b.createdAt));
        setMessages(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path),
    );
    return () => unsub();
  }, [selectedChatId, userId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamedText]);

  const activeQuiz = useMemo(() => {
    if (activeQuizId) {
      const found = quizzes.find((q) => q.id === activeQuizId);
      if (found) return found;
    }
    return quizzes[0] ?? null;
  }, [quizzes, activeQuizId]);

  const handleNewChat = () => {
    if (streaming) return;
    setActiveChatId('__new__');
    setMessages([]);
    setStreamedText('');
    setChatError(null);
  };

  const handleDeleteChat = async (chatId: string) => {
    try {
      await deleteDoc(doc(db, 'chats', chatId));
      if (activeChatId === chatId) {
        setActiveChatId(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `chats/${chatId}`);
    }
  };

  const handleStopStream = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const handleSendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? promptInput).trim();
    if (!content || streaming) return;

    setChatError(null);
    setPromptInput('');
    setStreamedText('');

    let targetChatId = activeChatId === '__new__' ? null : selectedChatId;

    try {
      if (!targetChatId) {
        const createdChat = await addDoc(collection(db, 'chats'), {
          userId,
          title: content.slice(0, 75),
          topic: 'General Study',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        targetChatId = createdChat.id;
        setActiveChatId(createdChat.id);
      } else {
        await updateDoc(doc(db, 'chats', targetChatId), {
          updatedAt: serverTimestamp(),
        });
      }

      const messagesPath = `chats/${targetChatId}/messages`;
      await addDoc(collection(db, messagesPath), {
        userId,
        role: 'user',
        content: content.slice(0, 29000),
        createdAt: serverTimestamp(),
      });

      const historyForApi = [
        ...messages.slice(-12).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: 'user' as const, content },
      ];

      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      let fullReply = '';
      await streamStudyChat(
        { messages: historyForApi },
        {
          onChunk: (chunk) => {
            fullReply += chunk;
            setStreamedText(fullReply);
          },
          onDone: async () => {
            setStreaming(false);
            if (fullReply.trim() && targetChatId) {
              await addDoc(collection(db, `chats/${targetChatId}/messages`), {
                userId,
                role: 'assistant',
                content: fullReply.trim().slice(0, 29000),
                createdAt: serverTimestamp(),
              });
            }
            setStreamedText('');
          },
          onError: (errMsg) => {
            setStreaming(false);
            setChatError(errMsg);
          },
        },
        controller.signal,
      );
    } catch (err) {
      setStreaming(false);
      if (err instanceof Error && err.name === 'AbortError') {
        if (streamedText.trim() && targetChatId) {
          await addDoc(collection(db, `chats/${targetChatId}/messages`), {
            userId,
            role: 'assistant',
            content: streamedText.trim().slice(0, 29000),
            createdAt: serverTimestamp(),
          });
        }
        setStreamedText('');
        return;
      }
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setChatError(err instanceof Error ? err.message : 'Unable to stream response.');
    }
  };

  // Quiz handlers
  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuizError(null);
    if (quizTopic.trim().length < 2) {
      setQuizError('Please enter a study topic.');
      return;
    }
    setGeneratingQuiz(true);
    try {
      const result = await generatePracticeQuiz({
        topic: quizTopic.trim(),
        difficulty: quizDifficulty,
        questionCount: quizCount,
      });

      const formattedQuestions: QuizQuestionItem[] = result.questions.map((q) => ({
        ...q,
        selectedAnswer: '',
      }));

      const created = await addDoc(collection(db, 'quizzes'), {
        userId,
        topic: quizTopic.trim().slice(0, 150),
        difficulty: quizDifficulty,
        questions: formattedQuestions,
        score: 0,
        status: 'in_progress',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActiveQuizId(created.id);
      setSelectedAnswers({});
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setQuizError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || activeQuiz.status === 'completed') return;
    const total = activeQuiz.questions.length;
    let correct = 0;

    const updatedQuestions = activeQuiz.questions.map((q, idx) => {
      const chosen = selectedAnswers[idx] || '';
      if (chosen === q.correctAnswer) correct += 1;
      return {
        ...q,
        selectedAnswer: chosen,
      };
    });

    const score = Math.round((correct / Math.max(total, 1)) * 100);
    try {
      await updateDoc(doc(db, 'quizzes', activeQuiz.id), {
        questions: updatedQuestions,
        score,
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quizzes/${activeQuiz.id}`);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'quizzes', id));
      if (activeQuizId === id) setActiveQuizId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quizzes/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Submode Toggle */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0D1320] border border-slate-800">
          <button
            type="button"
            onClick={() => setSubMode('chat')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subMode === 'chat'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Streaming AI Tutor
          </button>
          <button
            type="button"
            onClick={() => setSubMode('quiz')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subMode === 'quiz'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Practice Quiz Lab
          </button>
        </div>

        <span className="text-xs text-slate-400 font-mono">
          {subMode === 'chat'
            ? 'Real-time Server-Sent Events (SSE) Streaming'
            : 'Adaptive Multiple-Choice Assessment'}
        </span>
      </div>

      {subMode === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Chat Sidebar */}
          <div className="lg:col-span-3 rounded-xl border border-slate-800/90 bg-[#0D1320] p-4 flex flex-col gap-4 h-[640px]">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Study Thread
            </button>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {chats.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No saved threads yet. Ask a question to begin.
                </p>
              ) : (
                chats.map((c) => {
                  const isSelected = activeChatId !== '__new__' && selectedChatId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-indigo-500/40 bg-indigo-950/20'
                          : 'border-transparent hover:bg-slate-800/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!streaming) setActiveChatId(c.id);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-xs font-medium text-slate-200 truncate">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {formatFirestoreDate(c.updatedAt)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChat(c.id)}
                        className="p-1 text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                        aria-label={`Delete thread ${c.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Chat Stream Area */}
          <div className="lg:col-span-9 rounded-xl border border-slate-800/90 bg-[#0D1320] flex flex-col h-[640px]">
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-5">
              {messages.length === 0 && !streamedText ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-xl mx-auto">
                  <div className="space-y-2">
                    <GraduationCap className="w-10 h-10 text-indigo-400 mx-auto" />
                    <h3 className="text-lg font-display font-semibold text-white">
                      Ask Anything Technical or Career-Focused
                    </h3>
                    <p className="text-sm text-slate-400">
                      Responses stream word-by-word via Server-Sent Events and save automatically
                      to your study history.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void handleSendMessage(q)}
                        className="p-3 rounded-lg border border-slate-800 bg-[#090E1A] hover:border-indigo-500/40 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer leading-relaxed"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                          m.role === 'user'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[#090E1A] border border-slate-800/90 text-slate-200 study-markdown'
                        }`}
                      >
                        {m.role === 'user' ? (
                          <div className="whitespace-pre-wrap">{m.content}</div>
                        ) : (
                          <ReactMarkdown>{m.content}</ReactMarkdown>
                        )}
                      </div>
                    </div>
                  ))}

                  {streaming && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-xl px-4 py-3 text-sm bg-[#090E1A] border border-indigo-500/30 text-slate-200 study-markdown">
                        {streamedText ? (
                          <ReactMarkdown>{streamedText}</ReactMarkdown>
                        ) : (
                          <span className="text-xs font-mono text-indigo-300">
                            Generating explanation...
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {chatError && (
              <div className="mx-6 mb-3 p-3 rounded-lg border border-red-500/30 bg-red-950/30 text-xs text-red-200">
                {chatError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="p-4 border-t border-slate-800/80 flex items-end gap-3"
            >
              <textarea
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                rows={2}
                placeholder="Ask about system design, algorithms, React, Node.js, or interview topics..."
                className="flex-1 px-4 py-2.5 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={handleStopStream}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!promptInput.trim()}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              )}
            </form>
          </div>
        </div>
      ) : (
        /* Practice Quiz Lab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-6">
            <form
              onSubmit={handleCreateQuiz}
              className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4"
            >
              <h2 className="text-base font-display font-semibold text-white">Generate Quiz</h2>

              {quizError && (
                <div className="p-3 rounded-lg border border-red-500/30 bg-red-950/30 text-xs text-red-200">
                  {quizError}
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Topic</label>
                <input
                  type="text"
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Difficulty</label>
                  <select
                    value={quizDifficulty}
                    onChange={(e) =>
                      setQuizDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Questions</label>
                  <select
                    value={quizCount}
                    onChange={(e) => setQuizCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value={3}>3 Questions</option>
                    <option value={5}>5 Questions</option>
                    <option value={8}>8 Questions</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={generatingQuiz}
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
              >
                {generatingQuiz ? 'Generating Quiz...' : 'Create Practice Quiz'}
              </button>
            </form>

            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-3">
              <h3 className="text-sm font-display font-semibold text-white">Quiz History</h3>
              {quizzes.length === 0 ? (
                <p className="text-xs text-slate-500">No quizzes attempted yet.</p>
              ) : (
                <div className="space-y-2">
                  {quizzes.map((qz) => (
                    <div
                      key={qz.id}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                        activeQuiz?.id === qz.id
                          ? 'border-indigo-500/40 bg-indigo-950/20'
                          : 'border-slate-800/80 bg-[#090E1A]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveQuizId(qz.id);
                          setSelectedAnswers({});
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-sm font-medium text-white truncate">{qz.topic}</div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">
                          {qz.difficulty} ·{' '}
                          {qz.status === 'completed' ? `${qz.score}%` : 'In Progress'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteQuiz(qz.id)}
                        className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                        aria-label={`Delete quiz ${qz.topic}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-8">
            {activeQuiz ? (
              <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
                  <div>
                    <div className="text-xs font-mono text-slate-400">
                      {activeQuiz.difficulty} · {activeQuiz.questions.length} Questions
                    </div>
                    <h2 className="text-xl font-display font-bold text-white mt-1">
                      {activeQuiz.topic}
                    </h2>
                  </div>
                  {activeQuiz.status === 'completed' && (
                    <div className="text-right">
                      <div className="text-2xl font-mono font-bold text-emerald-400 tabular-nums">
                        {activeQuiz.score}%
                      </div>
                      <div className="text-xs text-slate-400">Score</div>
                    </div>
                  )}
                </div>

                <div className="space-y-6">
                  {activeQuiz.questions.map((q, idx) => {
                    const isCompleted = activeQuiz.status === 'completed';
                    const chosen = isCompleted ? q.selectedAnswer : selectedAnswers[idx] || '';

                    return (
                      <div
                        key={idx}
                        className="p-4 rounded-xl bg-[#090E1A] border border-slate-800/80 space-y-3"
                      >
                        <div className="text-sm font-medium text-white">
                          {idx + 1}. {q.question}
                        </div>

                        <div className="space-y-2">
                          {q.options.map((opt) => {
                            const isSelected = chosen === opt;
                            const isCorrect = opt === q.correctAnswer;
                            let style =
                              'border-slate-800 bg-[#0D1320] text-slate-300 hover:border-slate-700';

                            if (isCompleted) {
                              if (isCorrect) {
                                style = 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200';
                              } else if (isSelected && !isCorrect) {
                                style = 'border-red-500/50 bg-red-950/30 text-red-200';
                              }
                            } else if (isSelected) {
                              style = 'border-indigo-500 bg-indigo-950/30 text-white';
                            }

                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={isCompleted}
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [idx]: opt }))
                                }
                                className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${style} ${
                                  isCompleted ? 'cursor-default' : 'cursor-pointer'
                                }`}
                              >
                                <span>{opt}</span>
                                {isCompleted && isCorrect && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                )}
                                {isCompleted && isSelected && !isCorrect && (
                                  <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {isCompleted && (
                          <p className="text-xs text-slate-400 pt-1 leading-relaxed">
                            <span className="text-slate-200 font-medium">Explanation: </span>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activeQuiz.status === 'in_progress' && (
                  <button
                    type="button"
                    onClick={() => void handleSubmitQuiz()}
                    className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    Submit & Grade Quiz
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1320]/60 p-12 text-center space-y-2">
                <h3 className="text-base font-display font-semibold text-white">
                  No Practice Quiz Selected
                </h3>
                <p className="text-sm text-slate-400">
                  Create a quiz on the left to test your mastery of any technical concept.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
