import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  Download,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { analyzeResumeText, parseResumeFile } from '../lib/api';
import {
  db,
  formatFirestoreDate,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { ResumeAnalysisRecord, ResumeRecord } from '../types/career';

interface ResumeAnalyzerPageProps {
  userId: string;
  targetRole?: string;
  resumes: ResumeRecord[];
  analyses: ResumeAnalysisRecord[];
}

export function ResumeAnalyzerPage({
  userId,
  targetRole,
  resumes,
  analyses,
}: ResumeAnalyzerPageProps) {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [roleOverride, setRoleOverride] = useState(targetRole || '');
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(null);

  const activeResume = useMemo(() => {
    if (selectedResumeId) {
      const found = resumes.find((r) => r.id === selectedResumeId);
      if (found) return found;
    }
    return resumes.find((r) => r.isActive) ?? resumes[0] ?? null;
  }, [resumes, selectedResumeId]);

  const displayedAnalysis = useMemo(() => {
    if (selectedAnalysisId) {
      const found = analyses.find((a) => a.id === selectedAnalysisId);
      if (found) return found;
    }
    if (activeResume) {
      const forActive = analyses.find((a) => a.resumeId === activeResume.id);
      if (forActive) return forActive;
    }
    return analyses[0] ?? null;
  }, [analyses, activeResume, selectedAnalysisId]);

  const saveResumeToFirestore = async (payload: {
    fileName: string;
    fileType: 'pdf' | 'docx' | 'text';
    fileSize: number;
    extractedText: string;
  }) => {
    const batch = writeBatch(db);
    for (const existing of resumes) {
      if (existing.isActive) {
        batch.update(doc(db, 'resumes', existing.id), {
          isActive: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
      const createdRef = await addDoc(collection(db, 'resumes'), {
        userId,
        fileName: payload.fileName.slice(0, 200),
        fileType: payload.fileType,
        fileSize: Math.min(payload.fileSize, 5242880),
        extractedText: payload.extractedText.slice(0, 39500),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedResumeId(createdRef.id);
      return createdRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'resumes');
    }
  };

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('File exceeds the 5 MB limit.');
      return;
    }
    setUploading(true);
    try {
      const parsed = await parseResumeFile(file);
      await saveResumeToFirestore(parsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process resume file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleSavePasted = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = pasteText.trim();
    if (trimmed.length < 30) {
      setErrorMsg('Please paste at least 30 characters of resume content.');
      return;
    }
    setUploading(true);
    try {
      await saveResumeToFirestore({
        fileName: (pasteTitle.trim() || 'Pasted Resume').slice(0, 180),
        fileType: 'text',
        fileSize: trimmed.length,
        extractedText: trimmed,
      });
      setPasteTitle('');
      setPasteText('');
      setInputMode('upload');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save resume.');
    } finally {
      setUploading(false);
    }
  };

  const handleSetActive = async (resumeId: string) => {
    setSelectedResumeId(resumeId);
    const batch = writeBatch(db);
    for (const r of resumes) {
      if (r.id === resumeId && !r.isActive) {
        batch.update(doc(db, 'resumes', r.id), { isActive: true, updatedAt: serverTimestamp() });
      } else if (r.id !== resumeId && r.isActive) {
        batch.update(doc(db, 'resumes', r.id), { isActive: false, updatedAt: serverTimestamp() });
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'resumes');
    }
  };

  const handleDeleteResume = async (resumeId: string) => {
    try {
      await deleteDoc(doc(db, 'resumes', resumeId));
      if (selectedResumeId === resumeId) {
        setSelectedResumeId(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `resumes/${resumeId}`);
    }
  };

  const handleRunAnalysis = async () => {
    if (!activeResume) return;
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const result = await analyzeResumeText({
        resumeText: activeResume.extractedText,
        targetRole: roleOverride.trim() || undefined,
      });

      const created = await addDoc(collection(db, 'analyses'), {
        userId,
        resumeId: activeResume.id,
        resumeName: activeResume.fileName.slice(0, 200),
        atsScore: Math.max(0, Math.min(100, Math.round(result.atsScore))),
        summary: result.summary.slice(0, 1950),
        technicalSkills: result.technicalSkills.slice(0, 40),
        softSkills: result.softSkills.slice(0, 25),
        missingSkills: result.missingSkills.slice(0, 30),
        strengths: result.strengths.slice(0, 15),
        weaknesses: result.weaknesses.slice(0, 15),
        suggestions: result.suggestions.slice(0, 20),
        sectionScores: result.sectionScores,
        createdAt: serverTimestamp(),
      });
      setSelectedAnalysisId(created.id);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        throw err;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadReport = () => {
    if (!displayedAnalysis) return;
    const md = [
      `# CareerPilot AI — ATS Resume Analysis Report`,
      `**Resume:** ${displayedAnalysis.resumeName}`,
      `**ATS Score:** ${displayedAnalysis.atsScore}/100`,
      `**Date:** ${formatFirestoreDate(displayedAnalysis.createdAt)}`,
      ``,
      `## Executive Summary`,
      displayedAnalysis.summary,
      ``,
      `## Section Scores`,
      `- Experience: ${displayedAnalysis.sectionScores.experience}/100`,
      `- Skills: ${displayedAnalysis.sectionScores.skills}/100`,
      `- Education: ${displayedAnalysis.sectionScores.education}/100`,
      `- Formatting: ${displayedAnalysis.sectionScores.formatting}/100`,
      ``,
      `## Technical Skills`,
      displayedAnalysis.technicalSkills.join(', ') || 'None detected',
      ``,
      `## Missing / Recommended Skills`,
      displayedAnalysis.missingSkills.join(', ') || 'None flagged',
      ``,
      `## Key Strengths`,
      ...displayedAnalysis.strengths.map((s) => `- ${s}`),
      ``,
      `## Areas to Improve`,
      ...displayedAnalysis.weaknesses.map((w) => `- ${w}`),
      ``,
      `## Actionable Suggestions`,
      ...displayedAnalysis.suggestions.map((s, i) => `${i + 1}. ${s}`),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${displayedAnalysis.resumeName.replace(/\s+/g, '_')}_ATS_Report.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const scoreColor =
    !displayedAnalysis
      ? 'text-slate-300'
      : displayedAnalysis.atsScore >= 75
        ? 'text-emerald-400'
        : displayedAnalysis.atsScore >= 55
          ? 'text-amber-400'
          : 'text-red-400';

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-950/30 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Upload & Resume Library */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-white">Add Resume</h2>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080C16] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    inputMode === 'upload'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  PDF / DOCX
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('paste')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    inputMode === 'paste'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {inputMode === 'upload' ? (
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`block border border-dashed rounded-xl p-7 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-indigo-400 bg-indigo-950/20'
                    : 'border-slate-700 hover:border-slate-500 bg-[#090E1A]'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                    e.target.value = '';
                  }}
                />
                <UploadCloud className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
                <div className="text-sm font-medium text-white">
                  {uploading ? 'Parsing document...' : 'Drop PDF or DOCX resume here'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Click to browse · Maximum 5 MB · Validated on server
                </p>
              </label>
            ) : (
              <form onSubmit={handleSavePasted} className="space-y-3">
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="Resume version label (e.g. Full-Stack v2)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={6}
                  placeholder="Paste your full resume text here..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  {uploading ? 'Saving Resume...' : 'Save Resume Text'}
                </button>
              </form>
            )}
          </div>

          {/* Saved Resumes */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-white">Saved Resumes</h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {resumes.length} total
              </span>
            </div>

            {resumes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No resumes uploaded yet. Upload a PDF or DOCX above to begin.
              </p>
            ) : (
              <div className="space-y-2.5">
                {resumes.map((resItem) => {
                  const isSelected = activeResume?.id === resItem.id;
                  return (
                    <div
                      key={resItem.id}
                      className={`p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-indigo-500/40 bg-indigo-950/20'
                          : 'border-slate-800/80 bg-[#090E1A] hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSetActive(resItem.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                          <span className="text-sm font-medium text-white truncate">
                            {resItem.fileName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                          <span className="font-mono uppercase">{resItem.fileType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatFirestoreDate(resItem.createdAt)}</span>
                          {resItem.isActive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400 inline-flex items-center gap-1">
                                <Check className="w-3 h-3" /> Active
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteResume(resItem.id)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
                        aria-label={`Delete ${resItem.fileName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activeResume && (
              <div className="pt-3 border-t border-slate-800/80 space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Target Role Context (optional)
                  </label>
                  <input
                    type="text"
                    value={roleOverride}
                    onChange={(e) => setRoleOverride(e.target.value)}
                    placeholder="e.g. Full-Stack Developer"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#090E1A] border border-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleRunAnalysis()}
                  disabled={analyzing}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? 'Analyzing with Gemini...' : 'Run ATS Resume Analysis'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: ATS Analysis Dashboard */}
        <div className="lg:col-span-7 space-y-6">
          {displayedAnalysis ? (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-mono text-slate-400">
                    Heuristic ATS Evaluation · {formatFirestoreDate(displayedAnalysis.createdAt)}
                  </div>
                  <h2 className="text-xl font-display font-bold text-white mt-1">
                    {displayedAnalysis.resumeName}
                  </h2>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className={`text-3xl font-mono font-bold tabular-nums ${scoreColor}`}>
                      {displayedAnalysis.atsScore}
                      <span className="text-base text-slate-500">/100</span>
                    </div>
                    <div className="text-xs text-slate-400">ATS Score</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Report
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{displayedAnalysis.summary}</p>

              {/* Section Scores */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {(
                  [
                    ['Experience', displayedAnalysis.sectionScores.experience],
                    ['Skills', displayedAnalysis.sectionScores.skills],
                    ['Education', displayedAnalysis.sectionScores.education],
                    ['Formatting', displayedAnalysis.sectionScores.formatting],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className="p-3.5 rounded-lg bg-[#090E1A] border border-slate-800/80 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">{label}</span>
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {val}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Skills Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-mono text-emerald-400">Detected Technical Skills</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedAnalysis.technicalSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 text-xs rounded-md bg-emerald-950/30 border border-emerald-800/40 text-emerald-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-mono text-amber-400">Missing / Recommended Skills</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {displayedAnalysis.missingSkills.map((skill) => (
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

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-800/80">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">Key Strengths</h3>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                    {displayedAnalysis.strengths.map((item, i) => (
                      <li key={i} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">Gaps & Weaknesses</h3>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                    {displayedAnalysis.weaknesses.map((item, i) => (
                      <li key={i} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Actionable Suggestions */}
              <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                <h3 className="text-sm font-semibold text-white">Actionable Improvements</h3>
                <ol className="space-y-2 text-xs text-slate-300 list-decimal pl-4">
                  {displayedAnalysis.suggestions.map((item, i) => (
                    <li key={i} className="leading-relaxed">
                      {item}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1320]/60 p-12 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-base font-display font-semibold text-white">
                No ATS Analysis Generated Yet
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Upload a PDF or DOCX resume on the left, then click Run ATS Resume Analysis to get
                section scores, detected skills, and concrete improvement suggestions.
              </p>
            </div>
          )}

          {/* Analysis History Switcher */}
          {analyses.length > 1 && (
            <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-3">
              <h3 className="text-sm font-display font-semibold text-white">
                Analysis Version History
              </h3>
              <div className="divide-y divide-slate-800/60">
                {analyses.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedAnalysisId(item.id)}
                    className={`w-full py-2.5 px-2 flex items-center justify-between text-left text-xs hover:bg-slate-800/30 rounded transition-colors cursor-pointer ${
                      displayedAnalysis?.id === item.id ? 'text-indigo-300' : 'text-slate-300'
                    }`}
                  >
                    <span className="truncate font-medium">{item.resumeName}</span>
                    <span className="font-mono tabular-nums shrink-0 ml-4">
                      {item.atsScore}/100 · {formatFirestoreDate(item.createdAt)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
