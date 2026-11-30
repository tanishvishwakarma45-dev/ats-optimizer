import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  FileSearch,
  GraduationCap,
  Map,
  MessageSquareCode,
  ShieldCheck,
} from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export function LandingPage() {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed. Please try again.';
      setAuthError(msg.includes('popup-closed') ? 'Sign-in window was closed.' : msg);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-architectural-grid text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CareerPilot AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a
              href="#modules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#workflow"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#architecture"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#security"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                  <span>Personal AI Career Coach</span>
                  <span aria-hidden="true">/</span>
                  <span>Five Connected Modules</span>
                </div>

                <h1 className="text-4xl sm:text-5xl font-display font-bold tracking-tight text-white leading-[1.1] [text-wrap:balance]">
                  Turn your resume, job targets, and practice into measurable career readiness.
                </h1>

                <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                  CareerPilot AI combines PDF and DOCX resume parsing, ATS heuristic scoring,
                  job description matching, adaptive mock interviews, and real-time streaming
                  study coaching inside one persistent workspace.
                </p>

                {authError && (
                  <div className="p-3.5 rounded-lg border border-red-500/30 bg-red-950/30 text-sm text-red-200">
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={signingIn}
                    className="px-6 py-3 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white transition-colors inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {signingIn ? 'Connecting Google Account...' : 'Launch Career Workspace'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#modules"
                    className="px-5 py-3 text-sm font-medium rounded-lg border border-slate-800 bg-[#0D1320] hover:border-slate-700 text-slate-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Modules
                  </a>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-800/80 grid grid-cols-3 gap-6">
                <div>
                  <div className="text-xl font-mono font-semibold text-white tabular-nums">
                    PDF & DOCX
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Server-validated parsing</div>
                </div>
                <div>
                  <div className="text-xl font-mono font-semibold text-white tabular-nums">
                    SSE Stream
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Word-by-word AI tutor</div>
                </div>
                <div>
                  <div className="text-xl font-mono font-semibold text-white tabular-nums">
                    Cloud Sync
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Persistent Firestore data</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-800 bg-[#0D1320]">
                <img
                  src="/src/assets/images/hero_career_workspace_1796063609731.jpg"
                  alt="CareerPilot AI engineering workspace"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/35 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-indigo-300">
                      Unified Preparation Loop
                    </div>
                    <p className="text-sm text-slate-200 max-w-md">
                      Parse a resume, benchmark against a job description, rehearse weak areas in
                      an interview, and close gaps with a tailored roadmap.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column capability strip below Hero */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-800/90 rounded-xl bg-[#0C1220] divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80">
            <div className="p-6 space-y-2">
              <div className="text-xs font-mono text-slate-400">01. Resume Analyzer</div>
              <div className="text-sm font-semibold text-white">ATS Score & Breakdown</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Extract text from PDF or DOCX resumes and receive section-by-section scoring with
                actionable edits.
              </p>
            </div>
            <div className="p-6 space-y-2">
              <div className="text-xs font-mono text-slate-400">02. Job Matcher</div>
              <div className="text-sm font-semibold text-white">Skill Gap Precision</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Compare your active resume against any job posting to surface matched vs. missing
                requirements.
              </p>
            </div>
            <div className="p-6 space-y-2">
              <div className="text-xs font-mono text-slate-400">03. Mock Interview</div>
              <div className="text-sm font-semibold text-white">Evaluated Practice</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Answer Technical, HR, or Mixed questions tailored to your role and receive rubric
                feedback per answer.
              </p>
            </div>
            <div className="p-6 space-y-2">
              <div className="text-xs font-mono text-slate-400">04. Study & Roadmap</div>
              <div className="text-sm font-semibold text-white">Streaming Coaching</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Learn concepts via real-time SSE streaming chat, generate quizzes, and track
                milestone roadmaps.
              </p>
            </div>
          </div>
        </section>

        {/* Modules Showcase */}
        <section id="modules" className="border-t border-slate-800/70 bg-[#090E1A]/60 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-mono text-indigo-400">Platform Capabilities</div>
              <h2 className="text-3xl font-display font-bold text-white [text-wrap:balance]">
                Five integrated modules built around your actual documents and progress
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Every score, match comparison, interview debrief, and completed milestone is saved
                to your private Firestore workspace so your progress persists across sessions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
              <div className="md:col-span-3 rounded-xl border border-slate-800 bg-[#0D1320] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <FileSearch className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-mono text-slate-400">Module 01</span>
                </div>
                <h3 className="text-lg font-display font-semibold text-white">
                  AI Resume Analyzer
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Upload PDF or DOCX files up to 5 MB with server-side magic-byte checks. Gemini
                  evaluates Experience, Skills, Education, and Formatting on a 0–100 scale and
                  exports downloadable Markdown reports.
                </p>
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span>PDF & DOCX Parsing</span>
                  <span aria-hidden="true">·</span>
                  <span>Section Scoring</span>
                  <span aria-hidden="true">·</span>
                  <span>Version History</span>
                </div>
              </div>

              <div className="md:col-span-3 rounded-xl border border-slate-800 bg-[#0D1320] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <Briefcase className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-mono text-slate-400">Module 02</span>
                </div>
                <h3 className="text-lg font-display font-semibold text-white">AI Job Matcher</h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Paste any job description and compare it against your stored resume. View exact
                  overlap percentages, missing keywords, and specific bullet-point tailoring advice
                  before applying.
                </p>
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span>Skill Gap Extraction</span>
                  <span aria-hidden="true">·</span>
                  <span>Fit Percentage</span>
                  <span aria-hidden="true">·</span>
                  <span>Saved Match Log</span>
                </div>
              </div>

              <div className="md:col-span-2 rounded-xl border border-slate-800 bg-[#0D1320] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <MessageSquareCode className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-mono text-slate-400">Module 03</span>
                </div>
                <h3 className="text-lg font-display font-semibold text-white">
                  AI Mock Interview
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Configure Technical, HR, or Mixed rounds at Easy, Medium, or Hard difficulty.
                  Every answer receives an individual rubric score and final debrief.
                </p>
              </div>

              <div className="md:col-span-2 rounded-xl border border-slate-800 bg-[#0D1320] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <GraduationCap className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-mono text-slate-400">Module 04</span>
                </div>
                <h3 className="text-lg font-display font-semibold text-white">
                  Streaming Study & Quizzes
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Ask complex technical questions with real-time Server-Sent Events streaming and
                  generate instant multiple-choice quizzes with explanations.
                </p>
              </div>

              <div className="md:col-span-2 rounded-xl border border-slate-800 bg-[#0D1320] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <BarChart3 className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-mono text-slate-400">Module 05</span>
                </div>
                <h3 className="text-lg font-display font-semibold text-white">
                  Roadmaps & Analytics
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Track milestone completion on custom learning roadmaps and visualize ATS and
                  interview trends on your live dashboard.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow & Architecture */}
        <section id="workflow" className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0D1320] aspect-square max-w-md mx-auto">
                <img
                  src="/src/assets/images/emblem_career_pilot_1796063610972.jpg"
                  alt="CareerPilot AI precision compass emblem"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8" id="architecture">
              <div className="space-y-3">
                <div className="text-xs font-mono text-indigo-400">End-to-End Architecture</div>
                <h2 className="text-3xl font-display font-bold text-white [text-wrap:balance]">
                  Built for persistent live hosting from day one
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Unlike fragile browser-only demos, CareerPilot AI runs a unified Express API for
                  file parsing, Gemini inference, and SSE streaming alongside authenticated
                  Firestore cloud persistence.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-800/80 bg-[#0C1220]">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Server-Side Gemini & File Validation
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      All AI calls, Zod JSON validation, and PDF/DOCX magic-byte checks run on
                      the Express backend after verifying your Firebase ID token.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-800/80 bg-[#0C1220]">
                  <Map className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Cross-Module Intelligence
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Skills flagged as missing in Resume Analyzer and Job Matcher automatically
                      seed your Learning Roadmap and Mock Interview focus areas.
                    </p>
                  </div>
                </div>

                <div
                  id="security"
                  className="flex items-start gap-4 p-4 rounded-xl border border-slate-800/80 bg-[#0C1220]"
                >
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Owner-Scoped Firestore Security Rules
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Every resume, analysis, interview, chat thread, and quiz is isolated to your
                      verified account UID with strict schema enforcement.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-[#070B14] py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-slate-300">CareerPilot AI</span>
            <span aria-hidden="true">·</span>
            <span>Personal AI Career Coach</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#modules" className="hover:text-slate-300 transition-colors">
              Modules
            </a>
            <a href="#architecture" className="hover:text-slate-300 transition-colors">
              Architecture
            </a>
            <a href="#security" className="hover:text-slate-300 transition-colors">
              Security
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
