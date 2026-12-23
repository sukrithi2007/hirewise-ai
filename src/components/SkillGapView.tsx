import { useState } from 'react';
import { BookOpen, CheckCircle2, Loader2, Target, XCircle } from 'lucide-react';
import { api } from '../api';
import type { CandidateProfile, JobDescription, SkillGapResponse } from '../types';

interface SkillGapViewProps {
  jobs: JobDescription[];
  candidates: CandidateProfile[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SkillGapView({ jobs, candidates, onNotify }: SkillGapViewProps) {
  const [candidateId, setCandidateId] = useState(candidates[0]?.id || '');
  const [jobId, setJobId] = useState(jobs[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<SkillGapResponse | null>(null);

  const effCand = candidateId || candidates[0]?.id || '';
  const effJob = jobId || jobs[0]?.id || '';

  const handleAnalyze = async () => {
    if (!effCand || !effJob) return;
    setLoading(true);
    try {
      const res = await api.analyzeSkillGap(effCand, effJob);
      setReport(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Skill gap analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card flex flex-wrap items-end justify-between gap-4 rounded-2xl p-6">
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-slate-400">Select Candidate</label>
          <select
            value={effCand}
            onChange={(e) => setCandidateId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-slate-400">Select Job Description</label>
          <select
            value={effJob}
            onChange={(e) => setJobId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={handleAnalyze}
          disabled={loading || !effCand || !effJob}
          className="btn-gradient flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
          {loading ? 'Analyzing...' : 'Run Skill Gap Analysis'}
        </button>
      </div>

      {!report ? (
        <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-400">
          Select a candidate and a job description to visualize matching skills, missing skills, and upskilling recommendations.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {report.candidate_name} → {report.job_title}
                </h3>
                <p className="mt-1 text-sm text-slate-300">{report.explanation}</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-extrabold text-cyan-400">{report.match_percentage}%</span>
                <p className="text-xs text-slate-400">Required Skill Coverage</p>
              </div>
            </div>

            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full btn-gradient" style={{ width: `${report.match_percentage}%` }} />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="glass-card rounded-2xl p-5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Matching Skills ({report.matching_skills.length})
              </h4>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {report.matching_skills.map((s) => (
                  <span key={s} className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-rose-400">
                <XCircle className="h-4 w-4" /> Missing Required ({report.missing_skills.length})
              </h4>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {report.missing_skills.map((s) => (
                  <span key={s} className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs text-rose-300">
                    {s}
                  </span>
                ))}
                {report.missing_skills.length === 0 && <span className="text-xs text-slate-400">None</span>}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h4 className="text-xs font-semibold uppercase text-amber-400">
                Underrepresented / Preferred ({report.underrepresented_skills.length})
              </h4>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {report.underrepresented_skills.map((s) => (
                  <span key={s} className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs text-amber-300">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-cyan-400" /> Suggested Learning Topics
            </h4>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {report.learning_suggestions.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-slate-800 bg-[#0B1020]/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{item.skill}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        item.priority === 'High'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-cyan-500/15 text-cyan-300'
                      }`}
                    >
                      {item.priority} Priority
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">{item.topic}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
