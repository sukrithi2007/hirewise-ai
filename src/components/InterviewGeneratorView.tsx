import { useState } from 'react';
import { Loader2, MessageSquareText, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { CandidateProfile, JobDescription, SavedInterviewSet } from '../types';

interface InterviewGeneratorViewProps {
  jobs: JobDescription[];
  candidates: CandidateProfile[];
  interviewSets: SavedInterviewSet[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function InterviewGeneratorView({
  jobs,
  candidates,
  interviewSets,
  onRefresh,
  onNotify,
}: InterviewGeneratorViewProps) {
  const [candidateId, setCandidateId] = useState(candidates[0]?.id || '');
  const [jobId, setJobId] = useState(jobs[0]?.id || '');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [categories, setCategories] = useState<('Technical' | 'HR' | 'Behavioral')[]>([
    'Technical',
    'HR',
    'Behavioral',
  ]);
  const [generating, setGenerating] = useState(false);

  const toggleCategory = (cat: 'Technical' | 'HR' | 'Behavioral') => {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat],
    );
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const saved = await api.generateInterviews({
        candidate_id: candidateId || undefined,
        job_id: jobId || undefined,
        role_title: jobs.find((j) => j.id === jobId)?.title || 'Software Engineer',
        difficulty,
        categories,
      });
      await onRefresh();
      onNotify('success', `Generated & saved ${saved.questions.length} interview questions`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate questions');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="glass-card space-y-4 rounded-2xl p-6 lg:col-span-4 h-fit">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">Interview Question Generator</h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400">Candidate Resume (Optional)</label>
          <select
            value={candidateId}
            onChange={(e) => setCandidateId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            <option value="">Any / Role-based only</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400">Target Job Description</label>
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          >
            <option value="">General Engineering</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400">Difficulty Level</label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {(['Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setDifficulty(lvl)}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  difficulty === lvl
                    ? 'btn-gradient text-white'
                    : 'border border-slate-700 bg-[#0B1020] text-slate-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400">Question Categories</label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(['Technical', 'HR', 'Behavioral'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  categories.includes(cat)
                    ? 'bg-violet-500/25 text-violet-200 ring-1 ring-violet-500/50'
                    : 'border border-slate-700 bg-[#0B1020] text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={generating}
          className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Generating Questions...' : 'Generate & Save Questions'}
        </button>
      </div>

      <div className="space-y-4 lg:col-span-8">
        <h3 className="text-base font-semibold text-white">Saved Interview Question Sets ({interviewSets.length})</h3>
        {interviewSets.length === 0 ? (
          <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
            No saved interview sets yet. Configure options on the left and click <strong>Generate &amp; Save Questions</strong>.
          </div>
        ) : (
          interviewSets.map((set) => (
            <div key={set.id} className="glass-card space-y-3 rounded-2xl p-5">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-white">{set.title}</h4>
                  <p className="text-xs text-slate-400">
                    {set.questions.length} questions • {set.difficulty} • Mode: {set.generation_mode}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await api.deleteInterviewSet(set.id);
                    await onRefresh();
                    onNotify('success', 'Interview set deleted');
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3">
                {set.questions.map((q, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-800 bg-[#0B1020]/70 p-3.5">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">
                        {q.category}
                      </span>
                      <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                        {q.difficulty}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white">{q.question}</p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      <strong className="text-slate-300">Evaluation Criteria:</strong> {q.evaluation_criteria}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
