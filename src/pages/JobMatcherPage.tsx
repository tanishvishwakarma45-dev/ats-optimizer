import React, { useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Briefcase, CheckCircle2, Trash2 } from 'lucide-react';
import { matchResumeToJob } from '../lib/api';
import {
  db,
  formatFirestoreDate,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { JobMatchRecord, ResumeRecord } from '../types/career';

interface JobMatcherPageProps {
  userId: string;
  resumes: ResumeRecord[];
  jobMatches: JobMatchRecord[];
}

export function JobMatcherPage({ userId, resumes, jobMatches }: JobMatcherPageProps) {
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [matching, setMatching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);

  const effectiveResume = useMemo(() => {
    if (selectedResumeId) {
      const found = resumes.find((r) => r.id === selectedResumeId);
      if (found) return found;
    }
    return resumes.find((r) => r.isActive) ?? resumes[0] ?? null;
  }, [resumes, selectedResumeId]);

  const displayedMatch = useMemo(() => {
    if (activeMatchId) {
      const found = jobMatches.find((m) => m.id === activeMatchId);
      if (found) return found;
    }
    return jobMatches[0] ?? null;
  }, [jobMatches, activeMatchId]);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!effectiveResume) {
      setErrorMsg('Please upload or save a resume first in Resume Analyzer.');
      return;
    }
    if (jobTitle.trim().length < 2 || jobDescription.trim().length < 20) {
      setErrorMsg('Please provide both a Job Title and a detailed Job Description.');
      return;
    }

    setMatching(true);
    try {
      const result = await matchResumeToJob({
        resumeText: effectiveResume.extractedText,
        jobTitle: jobTitle.trim(),
        company: company.trim(),
        jobDescription: jobDescription.trim(),
      });

      const created = await addDoc(collection(db, 'jobMatches'), {
        userId,
        resumeId: effectiveResume.id,
        resumeName: effectiveResume.fileName.slice(0, 200),
        jobTitle: jobTitle.trim().slice(0, 150),
        company: company.trim().slice(0, 150),
        jobDescription: jobDescription.trim().slice(0, 24500),
        matchScore: Math.max(0, Math.min(100, Math.round(result.matchScore))),
        matchedSkills: result.matchedSkills.slice(0, 40),
        missingSkills: result.missingSkills.slice(0, 40),
        recommendations: result.recommendations.slice(0, 15),
        fitSummary: result.fitSummary.slice(0, 1950),
        createdAt: serverTimestamp(),
      });
      setActiveMatchId(created.id);
      setJobTitle('');
      setCompany('');
      setJobDescription('');
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Job matching failed.');
    } finally {
      setMatching(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'jobMatches', id));
      if (activeMatchId === id) setActiveMatchId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `jobMatches/${id}`);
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
        {/* Left: Input Form */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleMatch}
            className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4"
          >
            <h2 className="text-base font-display font-semibold text-white">
              Compare Resume to Job
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Select Resume</label>
              <select
                value={effectiveResume?.id || ''}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white focus:outline-none focus:border-indigo-500"
              >
                {resumes.length === 0 && <option value="">No resumes uploaded yet</option>}
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Job Title</label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Frontend Engineer"
                  required
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Company (optional)</label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Stripe"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Job Description</label>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={8}
                required
                placeholder="Paste the job requirements, responsibilities, and preferred skills..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={matching || resumes.length === 0}
              className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {matching ? 'Calculating Job Compatibility...' : 'Analyze Job Match'}
            </button>
          </form>

          {/* Match History */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-semibold text-white">Match History</h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {jobMatches.length} saved
              </span>
            </div>
            {jobMatches.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No job comparisons saved yet.</p>
            ) : (
              <div className="space-y-2">
                {jobMatches.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                      displayedMatch?.id === m.id
                        ? 'border-indigo-500/40 bg-indigo-950/20'
                        : 'border-slate-800/80 bg-[#090E1A] hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveMatchId(m.id)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-sm font-medium text-white truncate">
                        {m.jobTitle}
                        {m.company ? ` · ${m.company}` : ''}
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-0.5 tabular-nums">
                        {m.matchScore}% match · {formatFirestoreDate(m.createdAt)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-red-400 cursor-pointer shrink-0"
                      aria-label={`Delete match for ${m.jobTitle}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Match Results */}
        <div className="lg:col-span-7">
          {displayedMatch ? (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    Compared against {displayedMatch.resumeName}
                  </div>
                  <h2 className="text-xl font-display font-bold text-white mt-1">
                    {displayedMatch.jobTitle}
                    {displayedMatch.company ? ` — ${displayedMatch.company}` : ''}
                  </h2>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-3xl font-mono font-bold tabular-nums ${
                      displayedMatch.matchScore >= 75
                        ? 'text-emerald-400'
                        : displayedMatch.matchScore >= 55
                          ? 'text-amber-400'
                          : 'text-red-400'
                    }`}
                  >
                    {displayedMatch.matchScore}%
                  </div>
                  <div className="text-xs text-slate-400">Skill Match</div>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{displayedMatch.fitSummary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-mono text-emerald-400">
                    Matched Skills ({displayedMatch.matchedSkills.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedMatch.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 text-xs rounded-md bg-emerald-950/30 border border-emerald-800/40 text-emerald-200 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-mono text-amber-400">
                    Missing Skills ({displayedMatch.missingSkills.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedMatch.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 text-xs rounded-md bg-amber-950/30 border border-amber-800/40 text-amber-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">Tailoring Recommendations</h3>
                <ol className="space-y-2 text-xs text-slate-300 list-decimal pl-4">
                  {displayedMatch.recommendations.map((rec, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {rec}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1320]/60 p-12 text-center space-y-3">
              <Briefcase className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-base font-display font-semibold text-white">
                No Job Match Selected
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Paste a target job description on the left to evaluate keyword overlap, missing
                technical requirements, and tailored resume edits.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
