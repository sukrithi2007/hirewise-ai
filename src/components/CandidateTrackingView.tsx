import { useMemo, useState } from 'react';
import { Clock, Search, User } from 'lucide-react';
import { api } from '../api';
import type { ATSStatus, CandidateProfile } from '../types';

interface CandidateTrackingViewProps {
  candidates: CandidateProfile[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const STATUSES: ATSStatus[] = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
  'Not Selected',
];

export function CandidateTrackingView({ candidates, onRefresh, onNotify }: CandidateTrackingViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id || '');
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return candidates.filter((c) => {
      const matchStatus = statusFilter === 'All' || c.ats_status === statusFilter;
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [candidates, search, statusFilter]);

  const active = candidates.find((c) => c.id === selectedId) || filtered[0] || null;

  const handleStatusUpdate = async (cand: CandidateProfile, newStatus: ATSStatus) => {
    setSaving(true);
    try {
      await api.updateCandidateTracking(cand.id, newStatus, noteInput || cand.recruiter_notes);
      await onRefresh();
      onNotify('success', `${cand.name} moved to "${newStatus}"`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or skill..."
              className="w-full rounded-xl border border-slate-700 bg-[#0B1020] py-2 pl-9 pr-3 text-sm text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
              No candidates match your search/filter.
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setSelectedId(c.id);
                  setNoteInput(c.recruiter_notes || '');
                }}
                className={`glass-card cursor-pointer rounded-2xl p-4 transition ${
                  active?.id === c.id ? 'border-cyan-400/60 ring-1 ring-cyan-400/30' : 'hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-white">{c.name}</h4>
                    <p className="text-xs text-slate-400">
                      {c.email || 'No email'} • {c.years_of_experience} yrs exp
                    </p>
                  </div>
                  <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
                    {c.ats_status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="lg:col-span-5">
        {!active ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            Select a candidate to manage pipeline status and notes.
          </div>
        ) : (
          <div className="glass-card space-y-5 rounded-2xl p-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="rounded-xl bg-cyan-500/15 p-2.5 text-cyan-400">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{active.name}</h3>
                <p className="text-xs text-slate-400">Current Stage: {active.ats_status}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400">Update Pipeline Status</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {STATUSES.map((st) => (
                  <button
                    key={st}
                    disabled={saving}
                    onClick={() => handleStatusUpdate(active, st)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active.ats_status === st
                        ? 'btn-gradient text-white'
                        : 'border border-slate-700 bg-[#0B1020] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400">Recruiter Notes</label>
              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add interview feedback or shortlisting notes..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
              />
              <button
                onClick={() => handleStatusUpdate(active, active.ats_status)}
                disabled={saving}
                className="mt-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
              >
                Save Notes
              </button>
            </div>

            <div>
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
                <Clock className="h-3.5 w-3.5" /> Status Change History
              </h4>
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                {[...active.status_history].reverse().map((h, i) => (
                  <div key={i} className="rounded-lg border border-slate-800 bg-[#0B1020]/70 p-2.5 text-xs">
                    <div className="flex justify-between font-semibold text-white">
                      <span>{h.status}</span>
                      <span className="text-[11px] text-slate-500">{h.changed_at.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    {h.note && <p className="mt-1 text-slate-400">{h.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
