import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, FileText } from 'lucide-react';
import { formatFirestoreDate } from '../lib/firebase';
import type {
  JobMatchRecord,
  LearningRoadmapRecord,
  MockInterviewRecord,
  QuizAttemptRecord,
  ResumeAnalysisRecord,
  ResumeRecord,
  WorkspaceTab,
} from '../types/career';

interface OverviewPageProps {
  resumes: ResumeRecord[];
  analyses: ResumeAnalysisRecord[];
  jobMatches: JobMatchRecord[];
  interviews: MockInterviewRecord[];
  roadmaps: LearningRoadmapRecord[];
  quizzes: QuizAttemptRecord[];
  onNavigate: (tab: WorkspaceTab) => void;
}

export function OverviewPage({
  resumes,
  analyses,
  jobMatches,
  interviews,
  roadmaps,
  quizzes,
  onNavigate,
}: OverviewPageProps) {
  const activeResume = resumes.find((r) => r.isActive) ?? resumes[0];
  const latestAnalysis = analyses[0];
  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const completedQuizzes = quizzes.filter((q) => q.status === 'completed');

  const avgJobMatch =
    jobMatches.length > 0
      ? Math.round(jobMatches.reduce((acc, m) => acc + m.matchScore, 0) / jobMatches.length)
      : null;

  const avgInterviewScore =
    completedInterviews.length > 0
      ? Math.round(
          completedInterviews.reduce((acc, i) => acc + i.overallScore, 0) /
            completedInterviews.length,
        )
      : null;

  const avgQuizScore =
    completedQuizzes.length > 0
      ? Math.round(
          completedQuizzes.reduce((acc, q) => acc + q.score, 0) / completedQuizzes.length,
        )
      : null;

  const activeRoadmap = roadmaps[0];

  const trendData = [
    ...analyses
      .slice(0, 6)
      .reverse()
      .map((a, idx) => ({
        label: `ATS #${idx + 1}`,
        score: a.atsScore,
        type: 'ATS',
      })),
    ...completedInterviews
      .slice(0, 6)
      .reverse()
      .map((i, idx) => ({
        label: `Int #${idx + 1}`,
        score: i.overallScore,
        type: 'Interview',
      })),
  ];

  const sectionBreakdown = latestAnalysis
    ? [
        { section: 'Experience', score: latestAnalysis.sectionScores.experience },
        { section: 'Skills', score: latestAnalysis.sectionScores.skills },
        { section: 'Education', score: latestAnalysis.sectionScores.education },
        { section: 'Formatting', score: latestAnalysis.sectionScores.formatting },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Top Active Resume Context */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-indigo-400">Workspace Readiness</div>
          <h2 className="text-xl font-display font-semibold text-white">
            {activeResume
              ? `Active Resume: ${activeResume.fileName}`
              : 'Upload your resume to unlock personalized career metrics'}
          </h2>
          <p className="text-sm text-slate-400">
            {activeResume
              ? `${activeResume.fileType.toUpperCase()} · Updated ${formatFirestoreDate(activeResume.updatedAt)} · ${analyses.length} analyses logged`
              : 'Start by uploading a PDF or DOCX resume in the Resume Analyzer module.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            {activeResume ? 'Manage Resumes' : 'Upload First Resume'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('interview')}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Mock Interview
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Latest ATS Score</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {latestAnalysis ? `${latestAnalysis.atsScore}/100` : '--'}
          </div>
          <div className="text-xs text-slate-500">
            {latestAnalysis
              ? `${latestAnalysis.technicalSkills.length} technical skills detected`
              : 'Run an analysis to score your resume'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Average Job Match</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {avgJobMatch !== null ? `${avgJobMatch}%` : '--'}
          </div>
          <div className="text-xs text-slate-500">
            {jobMatches.length > 0
              ? `Across ${jobMatches.length} saved job comparisons`
              : 'Compare your resume with a job posting'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Mock Interview Average</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {avgInterviewScore !== null ? `${avgInterviewScore}/100` : '--'}
          </div>
          <div className="text-xs text-slate-500">
            {completedInterviews.length > 0
              ? `${completedInterviews.length} interviews completed`
              : 'Complete a mock interview session'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Roadmap Progress</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {activeRoadmap ? `${activeRoadmap.progress}%` : '--'}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {activeRoadmap ? activeRoadmap.targetRole : 'Generate a learning roadmap'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Practice Quiz Average</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {avgQuizScore !== null ? `${avgQuizScore}%` : '--'}
          </div>
          <div className="text-xs text-slate-500">
            {completedQuizzes.length > 0
              ? `${completedQuizzes.length} quizzes graded`
              : 'Test your knowledge in Study Assistant'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5 space-y-2">
          <div className="text-xs text-slate-400">Resumes Stored</div>
          <div className="text-3xl font-mono font-semibold text-white tabular-nums">
            {resumes.length}
          </div>
          <div className="text-xs text-slate-500">
            {analyses.length} total ATS evaluations saved
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                ATS & Interview Score Trajectory
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Real-time scores logged from your resume evaluations and mock interviews
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Full Analytics
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {trendData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A0F1C',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#6366F1"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#scoreGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg p-6">
              <p className="text-sm text-slate-300 font-medium">No score history recorded yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Analyze a resume or finish a mock interview to populate your score trajectory.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                Analyze Resume
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
          <div>
            <h3 className="text-base font-display font-semibold text-white">
              Latest Resume Section Scores
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Component breakdown from your most recent ATS evaluation
            </p>
          </div>

          {sectionBreakdown.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sectionBreakdown}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="section" stroke="#64748B" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A0F1C',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="score" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg p-6">
              <p className="text-sm text-slate-300 font-medium">No section scores yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Experience, Skills, Education, and Formatting metrics appear after analysis.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Grid */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-display font-semibold text-white">
            Recent Job Matches & Interviews
          </h3>
          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Job Matcher
            </button>
            <button
              type="button"
              onClick={() => onNavigate('interview')}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Interviews
            </button>
          </div>
        </div>

        {jobMatches.length === 0 && interviews.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Your recent job matches and interview sessions will appear here once created.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="pb-3 font-medium">Activity</th>
                  <th className="pb-3 font-medium">Target Role</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {jobMatches.slice(0, 4).map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/20">
                    <td className="py-3 text-slate-300">Job Match</td>
                    <td className="py-3 text-white font-medium">
                      {m.jobTitle}
                      {m.company ? ` · ${m.company}` : ''}
                    </td>
                    <td className="py-3 text-xs text-slate-400 font-mono">
                      {formatFirestoreDate(m.createdAt)}
                    </td>
                    <td className="py-3 text-right font-mono text-indigo-300 tabular-nums">
                      {m.matchScore}%
                    </td>
                  </tr>
                ))}
                {interviews.slice(0, 4).map((i) => (
                  <tr key={i.id} className="hover:bg-slate-800/20">
                    <td className="py-3 text-slate-300">
                      Mock Interview ({i.interviewType})
                    </td>
                    <td className="py-3 text-white font-medium">{i.role}</td>
                    <td className="py-3 text-xs text-slate-400 font-mono">
                      {formatFirestoreDate(i.createdAt)}
                    </td>
                    <td className="py-3 text-right font-mono text-emerald-300 tabular-nums">
                      {i.status === 'completed' ? `${i.overallScore}/100` : 'In Progress'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
