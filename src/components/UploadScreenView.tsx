import { useState, type ChangeEvent } from 'react';
import { CheckCircle2, FileText, GraduationCap, Loader2, Mail, Sparkles, UploadCloud, XCircle } from 'lucide-react';
import type { CandidateProfile, HumanDecision, JobDescription, ScreeningResult } from '../types';

interface UploadScreenViewProps {
  jobs: JobDescription[];
  candidates: CandidateProfile[];
  screenings: ScreeningResult[];
  onUploadResume: (file: File) => Promise<CandidateProfile>;
  onRunScreening: (candidateId: string, jobId: string) => Promise<ScreeningResult>;
  onUpdateDecision: (screeningId: string, decision: HumanDecision, notes: string) => Promise<void>;
}

export function UploadScreenView({
  jobs,
  candidates,
  screenings,
  onUploadResume,
  onRunScreening,
  onUpdateDecision,
}: UploadScreenViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(jobs[0]?.id || '');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(candidates[0]?.id || '');
  const [uploading, setUploading] = useState(false);
  const [screening, setScreening] = useState(false);
  const [activeResult, setActiveResult] = useState<ScreeningResult | null>(screenings[0] || null);
  const [notes, setNotes] = useState('');

  const effectiveJobId = selectedJobId || jobs[0]?.id || '';
  const effectiveCandId = selectedCandidateId || candidates[0]?.id || '';
  const selectedCandidate = candidates.find((c) => c.id === effectiveCandId);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const cand = await onUploadResume(file);
      setSelectedCandidateId(cand.id);
      if (effectiveJobId) {
        const res = await onRunScreening(cand.id, effectiveJobId);
        setActiveResult(res);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRun = async () => {
    if (!effectiveCandId || !effectiveJobId) return;
    setScreening(true);
    try {
      const res = await onRunScreening(effectiveCandId, effectiveJobId);
      setActiveResult(res);
      setNotes(res.recruiter_notes || '');
    } finally {
      setScreening(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <div className="glass-card rounded-2xl p-5">
          <h2 className="text-base font-semibold text-white">1. Upload Resume (PDF / DOCX)</h2>
          <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-violet-500/40 bg-violet-500/5 p-6 text-center transition hover:border-cyan-400 hover:bg-violet-500/10">
            {uploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
            ) : (
              <UploadCloud className="h-8 w-8 text-violet-400" />
            )}
            <span className="mt-2 text-sm font-medium text-white">
              {uploading ? 'Extracting candidate profile...' : 'Click to upload PDF or DOCX resume'}
            </span>
            <span className="mt-1 text-xs text-slate-400">
              Extracts name, email, education, experience &amp; skills
            </span>
            <input type="file" accept=".pdf,.docx" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        <div className="glass-card space-y-3 rounded-2xl p-5">
          <h2 className="text-base font-semibold text-white">2. Analyze Against Job Description</h2>
          <div>
            <label className="block text-xs font-medium text-slate-400">Candidate</label>
            <select
              value={effectiveCandId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            >
              {candidates.length === 0 && <option value="">No candidates uploaded</option>}
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.years_of_experience} yrs)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400">Target Job Description</label>
            <select
              value={effectiveJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            >
              {jobs.length === 0 && <option value="">No jobs created yet</option>}
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleRun}
            disabled={screening || !effectiveCandId || !effectiveJobId}
            className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
          >
            {screening ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {screening ? 'Analyzing with LangGraph...' : 'Run AI Resume Screening'}
          </button>
        </div>

        {selectedCandidate && (
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Extracted Candidate Card</h3>
              </div>
              <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
                {selectedCandidate.file_type.toUpperCase()}
              </span>
            </div>
            <p className="mt-3 text-base font-bold text-white">{selectedCandidate.name}</p>
            <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-violet-400" /> {selectedCandidate.email || 'Not provided'}
              </span>
              <span>• {selectedCandidate.years_of_experience} yrs exp</span>
            </div>
            {selectedCandidate.education.length > 0 && (
              <div className="mt-2 flex items-start gap-1.5 text-xs text-slate-300">
                <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span>{selectedCandidate.education.map((e) => e.degree).join(', ')}</span>
              </div>
            )}
            <p className="mt-2 text-xs leading-relaxed text-slate-400">{selectedCandidate.summary}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selectedCandidate.skills.map((s) => (
                <span key={s} className="rounded-lg border border-slate-700 bg-[#0B1020] px-2 py-0.5 text-xs text-slate-200">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-7">
        {!activeResult ? (
          <div className="glass-card flex h-full min-h-[380px] items-center justify-center rounded-2xl p-8 text-center text-sm text-slate-400">
            Upload a PDF/DOCX resume or select a candidate &amp; job to inspect the explainable AI match score.
          </div>
        ) : (
          <div className="glass-card space-y-5 rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  {activeResult.job_title}
                </span>
                <h2 className="mt-0.5 text-xl font-bold text-white">{activeResult.candidate_name}</h2>
                <p className="mt-1 text-sm text-slate-300">{activeResult.explanation}</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-extrabold text-cyan-400">{activeResult.overall_score}%</div>
                <span className="mt-1 inline-block rounded-full bg-violet-500/20 px-2.5 py-0.5 text-xs font-semibold text-violet-300">
                  {activeResult.recommendation}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Skills Match', score: activeResult.skills_score },
                { label: 'Experience Fit', score: activeResult.experience_score },
                { label: 'Education Fit', score: activeResult.education_score },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-800 bg-[#0B1020]/70 p-3">
                  <div className="text-xs text-slate-400">{m.label}</div>
                  <div className="mt-1 text-lg font-bold text-white">{m.score}%</div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full btn-gradient" style={{ width: `${m.score}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Matched Required Skills
                </h4>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeResult.skill_breakdown.matched_required.map((s) => (
                    <span key={s} className="rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-rose-400">
                  <XCircle className="h-4 w-4" /> Missing Required Skills
                </h4>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeResult.skill_breakdown.missing_required.map((s) => (
                    <span key={s} className="rounded-lg bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300">
                      {s}
                    </span>
                  ))}
                  {activeResult.skill_breakdown.missing_required.length === 0 && (
                    <span className="text-xs text-slate-400">None missing</span>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1020]/70 p-3">
              <h4 className="text-xs font-semibold uppercase text-slate-300">LangGraph Agent Trace</h4>
              <ol className="mt-1.5 space-y-1 text-xs text-slate-400">
                {activeResult.agent_trace.map((step, i) => (
                  <li key={i}>{i + 1}. {step}</li>
                ))}
              </ol>
            </div>

            <div className="border-t border-slate-800 pt-4">
              <h4 className="text-xs font-semibold uppercase text-slate-300">Human-in-the-Loop Decision</h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['Shortlisted', 'Hold', 'Rejected', 'Pending Review'] as HumanDecision[]).map((dec) => (
                  <button
                    key={dec}
                    onClick={async () => {
                      await onUpdateDecision(activeResult.id, dec, notes);
                      setActiveResult({ ...activeResult, human_decision: dec, recruiter_notes: notes });
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activeResult.human_decision === dec
                        ? 'btn-gradient text-white'
                        : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {dec}
                  </button>
                ))}
              </div>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Recruiter review notes..."
                className="mt-2 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
