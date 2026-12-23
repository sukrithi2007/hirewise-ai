import { useState, type FormEvent } from 'react';
import { Briefcase, Loader2, Save, Sparkles, Trash2 } from 'lucide-react';
import type { JobDescription } from '../types';
import { api } from '../api';

interface JDGeneratorViewProps {
  jobs: JobDescription[];
  onCreateJob: (payload: Omit<JobDescription, 'id' | 'created_at'>) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function JDGeneratorView({ jobs, onCreateJob, onDeleteJob, onNotify }: JDGeneratorViewProps) {
  const [role, setRole] = useState('Python Backend Developer');
  const [expLevel, setExpLevel] = useState('Mid-Level (2-4 years)');
  const [skillsInput, setSkillsInput] = useState('Python, FastAPI, PostgreSQL, Docker');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('Remote / Hybrid');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [preferredSkills, setPreferredSkills] = useState('');
  const [minExp, setMinExp] = useState('2');
  const [education, setEducation] = useState("Bachelor's degree in Computer Science or related field");

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleGenerate = async () => {
    if (!role.trim()) return;
    setGenerating(true);
    try {
      const res = await api.generateJob({
        role: role.trim(),
        experience_level: expLevel,
        required_skills: skillsInput.split(',').map((s) => s.trim()).filter(Boolean),
        department,
        location,
      });
      setTitle(res.title);
      setDescription(res.description);
      setResponsibilities(res.responsibilities.join('\n'));
      setQualifications(res.qualifications.join('\n'));
      setRequiredSkills(res.required_skills.join(', '));
      setPreferredSkills(res.preferred_skills.join(', '));
      setMinExp(String(res.min_experience_years));
      setEducation(res.education_requirement);
      onNotify('success', `Generated Job Description (${res.generation_mode})`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate JD');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onNotify('error', 'Generate or enter a Job Title and Description first.');
      return;
    }
    setSaving(true);
    try {
      await onCreateJob({
        title: title.trim(),
        department: department.trim(),
        location: location.trim(),
        description: description.trim(),
        responsibilities: responsibilities.split('\n').map((s) => s.trim()).filter(Boolean),
        qualifications: qualifications.split('\n').map((s) => s.trim()).filter(Boolean),
        required_skills: requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        preferred_skills: preferredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        min_experience_years: Number(minExp) || 0,
        education_requirement: education.trim(),
      });
      setTitle('');
      setDescription('');
      setResponsibilities('');
      setQualifications('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <div className="glass-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-white">AI Job Description Generator</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-400">Job Role *</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Experience Level</label>
              <select
                value={expLevel}
                onChange={(e) => setExpLevel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
              >
                <option>Entry-Level (0-1 years)</option>
                <option>Mid-Level (2-4 years)</option>
                <option>Senior (5+ years)</option>
                <option>Lead / Principal (7+ years)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Department</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400">Target Required Skills (comma-separated)</label>
            <input
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="btn-gradient flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Generating with AI...' : 'Generate Complete Job Description'}
          </button>
        </div>

        <form onSubmit={handleSave} className="glass-card space-y-3 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-cyan-300">Edit &amp; Save Job Description</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Job Title"
              className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            />
            <input
              type="number"
              step="0.5"
              value={minExp}
              onChange={(e) => setMinExp(e.target.value)}
              placeholder="Min Years"
              className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            />
          </div>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Role summary & description..."
            className="w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
          />
          <textarea
            rows={3}
            value={responsibilities}
            onChange={(e) => setResponsibilities(e.target.value)}
            placeholder="Responsibilities (one per line)"
            className="w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            value={qualifications}
            onChange={(e) => setQualifications(e.target.value)}
            placeholder="Qualifications (one per line)"
            className="w-full rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={requiredSkills}
              onChange={(e) => setRequiredSkills(e.target.value)}
              placeholder="Required skills (comma-separated)"
              className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
            />
            <input
              value={preferredSkills}
              onChange={(e) => setPreferredSkills(e.target.value)}
              placeholder="Preferred skills (comma-separated)"
              className="rounded-xl border border-slate-700 bg-[#0B1020] px-3 py-2 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500/30"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving to Database...' : 'Save Job Description'}
          </button>
        </form>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <h3 className="text-base font-semibold text-white">Saved Job Openings ({jobs.length})</h3>
        {jobs.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No saved job descriptions yet.
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="glass-card rounded-2xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-violet-500/15 p-2 text-violet-400">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">{job.title}</h4>
                    <p className="text-xs text-slate-400">
                      {job.department} • {job.location} • {job.min_experience_years}y+
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteJob(job.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 line-clamp-3 text-xs text-slate-300">{job.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {job.required_skills.map((s) => (
                  <span key={s} className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-300">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
