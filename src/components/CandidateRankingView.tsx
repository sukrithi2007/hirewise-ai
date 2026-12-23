import { ArrowUpDown, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CandidateProfile, HumanDecision, JobDescription, ScreeningResult } from '../types';

interface CandidateRankingViewProps {
  jobs: JobDescription[];
  candidates: CandidateProfile[];
  screenings: ScreeningResult[];
  onRunScreening: (candidateId: string, jobId: string) => Promise<ScreeningResult>;
  onUpdateDecision: (screeningId: string, decision: HumanDecision, notes: string) => Promise<void>;
}

type SortKey = 'overall_score' | 'skills_score' | 'experience_score';

export function CandidateRankingView({
  jobs,
  candidates,
  screenings,
  onRunScreening,
  onUpdateDecision,
}: CandidateRankingViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(jobs[0]?.id || 'all');
  const [sortKey, setSortKey] = useState<SortKey>('overall_score');
  const [sortAsc, setSortAsc] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list =
      selectedJobId === 'all' ? screenings : screenings.filter((s) => s.job_id === selectedJobId);
    return [...list].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortAsc ? diff : -diff;
    });
  }, [screenings, selectedJobId, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleScreenAll = async () => {
    const jobId = selectedJobId === 'all' ? jobs[0]?.id : selectedJobId;
    if (!jobId) return;
    setBusyId('all');
    try {
      for (const c of candidates) {
        const exists = screenings.some((s) => s.candidate_id === c.id && s.job_id === jobId);
        if (!exists) await onRunScreening(c.id, jobId);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <h2 className="text-xl font-bold text-white">Smart Candidate Ranking</h2>
          <p className="mt-1 text-sm text-slate-400">
            Compare candidates by AI match scores, skills, and experience. Candidates are never auto-rejected—recruiters manually shortlist.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            <option value="all">All Jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          <button
            onClick={handleScreenAll}
            disabled={busyId === 'all' || jobs.length === 0 || candidates.length === 0}
            className="btn-gradient rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busyId === 'all' ? 'Screening...' : 'Evaluate Unscreened Candidates'}
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
            No ranked candidates for this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Rank</th>
                  <th className="pb-3 pr-4">Candidate</th>
                  <th className="pb-3 pr-4">
                    <button onClick={() => toggleSort('overall_score')} className="flex items-center gap-1 hover:text-white">
                      Match <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="pb-3 pr-4">
                    <button onClick={() => toggleSort('skills_score')} className="flex items-center gap-1 hover:text-white">
                      Skills <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="pb-3 pr-4">Matching Skills</th>
                  <th className="pb-3 pr-4">Missing Skills</th>
                  <th className="pb-3">Manual Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-bold text-violet-400">#{idx + 1}</td>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{s.candidate_name}</div>
                      <div className="text-xs text-slate-400">{s.job_title}</div>
                    </td>
                    <td className="py-3 pr-4 font-extrabold text-cyan-400">{s.overall_score}%</td>
                    <td className="py-3 pr-4 text-slate-300">{s.skills_score}%</td>
                    <td className="py-3 pr-4">
                      <div className="flex max-w-xs flex-wrap gap-1">
                        {s.skill_breakdown.matched_required.map((sk) => (
                          <span key={sk} className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] text-emerald-300">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex max-w-xs flex-wrap gap-1">
                        {s.skill_breakdown.missing_required.map((sk) => (
                          <span key={sk} className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] text-rose-300">
                            {sk}
                          </span>
                        ))}
                        {s.skill_breakdown.missing_required.length === 0 && (
                          <span className="text-xs text-slate-500">None</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3">
                      {s.human_decision === 'Shortlisted' ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Shortlisted
                        </span>
                      ) : (
                        <button
                          onClick={async () => {
                            setBusyId(s.id);
                            try {
                              await onUpdateDecision(s.id, 'Shortlisted', 'Manually shortlisted from ranking');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          disabled={busyId === s.id}
                          className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/30"
                        >
                          Shortlist
                        </button>
                      )}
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
