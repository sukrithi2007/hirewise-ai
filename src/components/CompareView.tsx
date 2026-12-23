import { useState } from 'react';
import { GitCompare } from 'lucide-react';
import type { CandidateProfile, CompareResponse, JobDescription } from '../types';

interface CompareViewProps {
  jobs: JobDescription[];
  candidates: CandidateProfile[];
  onCompare: (jobId: string, candidateIds: string[]) => Promise<CompareResponse>;
}

export function CompareView({ jobs, candidates, onCompare }: CompareViewProps) {
  const [jobId, setJobId] = useState(jobs[0]?.id || '');
  const [selectedIds, setSelectedIds] = useState<string[]>(candidates.slice(0, 3).map((c) => c.id));
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const effectiveJobId = jobId || jobs[0]?.id || '';

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev,
    );
  };

  const handleCompare = async () => {
    if (!effectiveJobId || selectedIds.length < 2) return;
    setLoading(true);
    try {
      const data = await onCompare(effectiveJobId, selectedIds);
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[240px] flex-1">
            <label className="block text-xs font-medium text-slate-600">Target Job Opening</label>
            <select
              value={effectiveJobId}
              onChange={(e) => setJobId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleCompare}
            disabled={loading || !effectiveJobId || selectedIds.length < 2}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <GitCompare className="h-4 w-4" />
            {loading ? 'Comparing...' : `Compare Selected (${selectedIds.length})`}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {candidates.map((c) => {
            const checked = selectedIds.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggleCandidate(c.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  checked
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {c.name} ({c.years_of_experience}y)
              </button>
            );
          })}
        </div>
      </div>

      {result && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {result.entries.map((entry, idx) => (
            <div
              key={entry.candidate_id}
              className={`rounded-xl border bg-white p-5 shadow-sm ${
                idx === 0 ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold text-indigo-600">Rank #{idx + 1}</span>
                  <h3 className="text-lg font-bold text-slate-900">{entry.candidate_name}</h3>
                  <p className="text-xs text-slate-500">{entry.years_of_experience} years exp</p>
                </div>
                <div className="text-2xl font-extrabold text-indigo-700">{entry.overall_score}%</div>
              </div>

              <div className="mt-4 space-y-2 text-xs">
                {[
                  { label: 'Skills', val: entry.skills_score },
                  { label: 'Experience', val: entry.experience_score },
                  { label: 'Education', val: entry.education_score },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-slate-600">
                      <span>{bar.label}</span>
                      <span className="font-semibold">{bar.val}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-indigo-600" style={{ width: `${bar.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                  {entry.recommendation}
                </span>
                <span className="text-slate-500">
                  {entry.matched_required_count} matched / {entry.missing_required_count} missing
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
