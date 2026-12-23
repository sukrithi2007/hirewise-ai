import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { CalendarCheck, CheckCircle2, Sparkles, UserCheck, Users } from 'lucide-react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import type { AnalyticsResponse, ScreeningResult } from '../types';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend);

interface DashboardViewProps {
  analytics: AnalyticsResponse | null;
  screenings: ScreeningResult[];
  onSeedDemo: () => Promise<void>;
  onNavigateScreening: () => void;
  seeding: boolean;
}

export function DashboardView({
  analytics,
  screenings,
  onSeedDemo,
  onNavigateScreening,
  seeding,
}: DashboardViewProps) {
  const kpis = [
    {
      label: 'Total Applicants',
      value: analytics?.total_applicants ?? 0,
      icon: Users,
      accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      label: 'Shortlisted Candidates',
      value: analytics?.shortlisted_candidates ?? 0,
      icon: UserCheck,
      accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
    {
      label: 'Interviews Scheduled',
      value: analytics?.interviews_scheduled ?? 0,
      icon: CalendarCheck,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Selected Candidates',
      value: analytics?.selected_candidates ?? 0,
      icon: CheckCircle2,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  const jobLabels = analytics?.job_stats.map((j) => j.job_title) ?? [];
  const jobBarData = {
    labels: jobLabels.length ? jobLabels : ['No Jobs Yet'],
    datasets: [
      {
        label: 'Applicants',
        data: analytics?.job_stats.length ? analytics.job_stats.map((j) => j.applicants) : [0],
        backgroundColor: '#8B5CF6',
        borderRadius: 6,
      },
      {
        label: 'Shortlisted',
        data: analytics?.job_stats.length ? analytics.job_stats.map((j) => j.shortlisted) : [0],
        backgroundColor: '#22D3EE',
        borderRadius: 6,
      },
    ],
  };

  const trendData = {
    labels: analytics?.application_trends.length
      ? analytics.application_trends.map((t) => t.date)
      : ['No Data'],
    datasets: [
      {
        label: 'Applications',
        data: analytics?.application_trends.length ? analytics.application_trends.map((t) => t.count) : [0],
        borderColor: '#22D3EE',
        backgroundColor: 'rgba(34, 211, 238, 0.2)',
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const statusEntries = Object.entries(analytics?.status_distribution ?? {});
  const doughnutData = {
    labels: statusEntries.map(([k]) => k),
    datasets: [
      {
        data: statusEntries.map(([, v]) => v),
        backgroundColor: ['#64748B', '#38BDF8', '#8B5CF6', '#F59E0B', '#10B981', '#F43F5E'],
        borderWidth: 0,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#CBD5E1', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(148,163,184,0.08)' } },
      y: { ticks: { color: '#94A3B8', precision: 0 }, grid: { color: 'rgba(148,163,184,0.08)' } },
    },
  };

  return (
    <div className="space-y-6">
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> Recruitment Analytics &amp; Overview
          </span>
          <h2 className="mt-2 text-2xl font-bold text-white">HireWise AI Command Center</h2>
          <p className="mt-1 text-sm text-slate-400">
            Live recruitment metrics powered by SQLite database records, LangGraph screening agents, and Google Gemini.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={onSeedDemo}
            disabled={seeding}
            className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-60"
          >
            {seeding ? 'Loading...' : 'Load Demo Dataset'}
          </button>
          <button
            onClick={onNavigateScreening}
            className="btn-gradient rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition"
          >
            Screen New Resume
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <div key={label} className="glass-card rounded-2xl p-5 transition hover:border-violet-500/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</span>
              <span className={`rounded-xl border p-2 ${accent}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-white">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-white">Job-wise Applicant Statistics</h3>
          <div className="mt-4 h-64">
            <Bar data={jobBarData} options={chartOptions} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-white">Candidate Application Trends</h3>
          <div className="mt-4 h-64">
            <Line data={trendData} options={chartOptions} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 lg:col-span-3">
          <h3 className="text-sm font-semibold text-white">ATS Pipeline Breakdown</h3>
          <div className="mt-4 h-64">
            {(analytics?.total_applicants ?? 0) === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No applicants yet
              </div>
            ) : (
              <Doughnut
                data={doughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom', labels: { color: '#CBD5E1', font: { size: 10 } } } },
                }}
              />
            )}
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6">
        <h3 className="mb-4 text-base font-semibold text-white">Recent AI Screening Evaluations</h3>
        {screenings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
            No screening records in database yet. Upload a PDF/DOCX resume or click <strong>Load Demo Dataset</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Candidate</th>
                  <th className="pb-3 pr-4">Role</th>
                  <th className="pb-3 pr-4">Match Score</th>
                  <th className="pb-3 pr-4">AI Recommendation</th>
                  <th className="pb-3">Human Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {screenings.slice(0, 8).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-medium text-white">{s.candidate_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{s.job_title}</td>
                    <td className="py-3 pr-4 font-bold text-cyan-400">{s.overall_score}%</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-medium text-violet-300">
                        {s.recommendation}
                      </span>
                    </td>
                    <td className="py-3 text-slate-300">{s.human_decision}</td>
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
