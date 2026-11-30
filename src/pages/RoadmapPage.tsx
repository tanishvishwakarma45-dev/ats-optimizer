import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { CheckSquare, Map, Square, Trash2 } from 'lucide-react';
import { generateLearningRoadmap } from '../lib/api';
import {
  db,
  formatFirestoreDate,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  JobMatchRecord,
  LearningRoadmapRecord,
  ResumeAnalysisRecord,
} from '../types/career';

interface RoadmapPageProps {
  userId: string;
  defaultRole?: string;
  experienceLevel?: string;
  analyses: ResumeAnalysisRecord[];
  jobMatches: JobMatchRecord[];
  roadmaps: LearningRoadmapRecord[];
}

export function RoadmapPage({
  userId,
  defaultRole,
  experienceLevel,
  analyses,
  jobMatches,
  roadmaps,
}: RoadmapPageProps) {
  const [targetRole, setTargetRole] = useState(defaultRole || 'Full-Stack Developer');
  const [timeframe, setTimeframe] = useState('8 Weeks');
  const [includeSkillGaps, setIncludeSkillGaps] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const suggestedGaps = useMemo(() => {
    const gapSet = new Set<string>();
    analyses.slice(0, 2).forEach((a) => a.missingSkills.forEach((s) => gapSet.add(s)));
    jobMatches.slice(0, 3).forEach((m) => m.missingSkills.forEach((s) => gapSet.add(s)));
    return Array.from(gapSet).slice(0, 12);
  }, [analyses, jobMatches]);

  const activeRoadmap = useMemo(() => {
    if (selectedId) {
      const found = roadmaps.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return roadmaps[0] ?? null;
  }, [roadmaps, selectedId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (targetRole.trim().length < 2) {
      setErrorMsg('Please enter a target role.');
      return;
    }

    setGenerating(true);
    try {
      const result = await generateLearningRoadmap({
        targetRole: targetRole.trim(),
        experienceLevel,
        timeframe,
        focusSkills: includeSkillGaps ? suggestedGaps : undefined,
      });

      const created = await addDoc(collection(db, 'roadmaps'), {
        userId,
        targetRole: targetRole.trim().slice(0, 150),
        timeframe,
        milestones: result.milestones,
        progress: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedId(created.id);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleMilestone = async (milestoneId: string) => {
    if (!activeRoadmap) return;
    const updated = activeRoadmap.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m,
    );
    const doneCount = updated.filter((m) => m.completed).length;
    const progress = Math.round((doneCount / Math.max(updated.length, 1)) * 100);

    try {
      await updateDoc(doc(db, 'roadmaps', activeRoadmap.id), {
        milestones: updated,
        progress,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `roadmaps/${activeRoadmap.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'roadmaps', id));
      if (selectedId === id) setSelectedId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `roadmaps/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-950/30 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4"
          >
            <h2 className="text-base font-display font-semibold text-white">
              Build Learning Roadmap
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target Role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                required
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Study Timeframe</label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="4 Weeks">4 Weeks (Sprint)</option>
                <option value="8 Weeks">8 Weeks (Standard)</option>
                <option value="12 Weeks">12 Weeks (Comprehensive)</option>
              </select>
            </div>

            {suggestedGaps.length > 0 && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSkillGaps}
                    onChange={(e) => setIncludeSkillGaps(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-indigo-600"
                  />
                  <span>Prioritize your {suggestedGaps.length} detected skill gaps</span>
                </label>
                <div className="text-[11px] text-slate-500 leading-relaxed">
                  {suggestedGaps.slice(0, 6).join(' · ')}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white cursor-pointer"
            >
              {generating ? 'Building Milestones...' : 'Generate Learning Roadmap'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-3">
            <h3 className="text-sm font-display font-semibold text-white">Saved Roadmaps</h3>
            {roadmaps.length === 0 ? (
              <p className="text-xs text-slate-500">No roadmaps created yet.</p>
            ) : (
              <div className="space-y-2">
                {roadmaps.map((rm) => (
                  <div
                    key={rm.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                      activeRoadmap?.id === rm.id
                        ? 'border-indigo-500/40 bg-indigo-950/20'
                        : 'border-slate-800/80 bg-[#090E1A]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(rm.id)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-sm font-medium text-white truncate">
                        {rm.targetRole}
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-0.5 tabular-nums">
                        {rm.progress}% complete · {rm.timeframe}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(rm.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                      aria-label={`Delete roadmap ${rm.targetRole}`}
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
          {activeRoadmap ? (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    {activeRoadmap.timeframe} Plan · Created{' '}
                    {formatFirestoreDate(activeRoadmap.createdAt)}
                  </div>
                  <h2 className="text-xl font-display font-bold text-white mt-1">
                    {activeRoadmap.targetRole}
                  </h2>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-mono font-bold text-indigo-400 tabular-nums">
                    {activeRoadmap.progress}%
                  </div>
                  <div className="text-xs text-slate-400">Milestone Completion</div>
                </div>
              </div>

              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${activeRoadmap.progress}%` }}
                />
              </div>

              <div className="space-y-3">
                {activeRoadmap.milestones.map((m, idx) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border transition-colors ${
                      m.completed
                        ? 'border-emerald-500/30 bg-emerald-950/10'
                        : 'border-slate-800/80 bg-[#090E1A]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleMilestone(m.id)}
                        className="mt-0.5 text-slate-400 hover:text-indigo-400 cursor-pointer shrink-0"
                        aria-label={`Mark milestone ${m.title} as ${
                          m.completed ? 'incomplete' : 'complete'
                        }`}
                      >
                        {m.completed ? (
                          <CheckSquare className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Square className="w-5 h-5" />
                        )}
                      </button>

                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={`text-sm font-semibold ${
                              m.completed ? 'text-slate-400 line-through' : 'text-white'
                            }`}
                          >
                            {String(idx + 1).padStart(2, '0')}. {m.title}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">{m.description}</p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {m.topics.map((topic) => (
                            <span
                              key={topic}
                              className="px-2 py-0.5 text-[11px] rounded bg-slate-900 border border-slate-800 text-slate-300"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1320]/60 p-12 text-center space-y-3">
              <Map className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-base font-display font-semibold text-white">
                No Roadmap Generated Yet
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Generate a milestone plan tailored to your target role and any skill gaps detected
                across your resume and job match history.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
