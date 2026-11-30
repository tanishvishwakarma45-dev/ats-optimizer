import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  JobMatchRecord,
  MockInterviewRecord,
  QuizAttemptRecord,
  ResumeAnalysisRecord,
} from '../types/career';

interface AnalyticsPageProps {
  analyses: ResumeAnalysisRecord[];
  jobMatches: JobMatchRecord[];
  interviews: MockInterviewRecord[];
  quizzes: QuizAttemptRecord[];
}

export function AnalyticsPage({
  analyses,
  jobMatches,
  interviews,
  quizzes,
}: AnalyticsPageProps) {
  const atsSeries = analyses
    .slice(0, 10)
    .reverse()
    .map((a, idx) => ({
      name: `v${idx + 1}`,
      score: a.atsScore,
    }));

  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const interviewSeries = completedInterviews
    .slice(0, 10)
    .reverse()
    .map((i, idx) => ({
      name: `#${idx + 1} ${i.difficulty}`,
      score: i.overallScore,
    }));

  // Aggregate top recurring missing skills
  const gapFrequency = new Map<string, number>();
  analyses.forEach((a) =>
    a.missingSkills.forEach((s) => gapFrequency.set(s, (gapFrequency.get(s) || 0) + 1)),
  );
  jobMatches.forEach((m) =>
    m.missingSkills.forEach((s) => gapFrequency.set(s, (gapFrequency.get(s) || 0) + 1)),
  );

  const topGaps = Array.from(gapFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([skill, count]) => ({ skill, count }));

  const completedQuizzes = quizzes.filter((q) => q.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5">
          <div className="text-xs text-slate-400">ATS Analyses</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1 tabular-nums">
            {analyses.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5">
          <div className="text-xs text-slate-400">Job Comparisons</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1 tabular-nums">
            {jobMatches.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5">
          <div className="text-xs text-slate-400">Completed Interviews</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1 tabular-nums">
            {completedInterviews.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-5">
          <div className="text-xs text-slate-400">Completed Quizzes</div>
          <div className="text-2xl font-mono font-semibold text-white mt-1 tabular-nums">
            {completedQuizzes.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
          <h3 className="text-base font-display font-semibold text-white">
            ATS Score Progression
          </h3>
          {atsSeries.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={atsSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A0F1C',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#6366F1"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#6366F1' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">
              Analyze at least one resume to view ATS score history.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
          <h3 className="text-base font-display font-semibold text-white">
            Mock Interview Performance
          </h3>
          {interviewSeries.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={interviewSeries}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A0F1C',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '8px',
                      color: '#F1F5F9',
                    }}
                  />
                  <Bar dataKey="score" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">
              Complete a mock interview to track performance across difficulty levels.
            </p>
          )}
        </div>
      </div>

      {/* Top Skill Gaps */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0D1320] p-6 space-y-4">
        <div>
          <h3 className="text-base font-display font-semibold text-white">
            Most Frequent Missing Skills
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Aggregated across your ATS analyses and job description matches
          </p>
        </div>

        {topGaps.length === 0 ? (
          <p className="text-sm text-slate-500 py-6">
            No missing skills aggregated yet. Run resume analyses or job matches to surface gaps.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {topGaps.map((g) => (
              <div
                key={g.skill}
                className="p-3.5 rounded-lg bg-[#090E1A] border border-slate-800/80 flex items-center justify-between gap-2"
              >
                <span className="text-sm text-slate-200 truncate">{g.skill}</span>
                <span className="text-xs font-mono text-amber-400 tabular-nums shrink-0">
                  {g.count}x
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
