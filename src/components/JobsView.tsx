import { useState, type FormEvent } from 'react';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import type { JobDescription } from '../types';

interface JobsViewProps {
  jobs: JobDescription[];
  onCreateJob: (payload: Omit<JobDescription, 'id' | 'created_at'>) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
}

export function JobsView({ jobs, onCreateJob, onDeleteJob }: JobsViewProps) {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('Remote / Hybrid');
  const [minExp, setMinExp] = useState('2');
  const [reqSkills, setReqSkills] = useState('Python, FastAPI, LangChain, React');
  const [prefSkills, setPrefSkills] = useState('LangGraph, Docker, TypeScript');
  const [education, setEducation] = useState("Bachelor's degree in Computer Science or related field");
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    try {
      await onCreateJob({
        title: title.trim(),
        department: department.trim(),
        location: location.trim(),
        min_experience_years: Number(minExp) || 0,
        required_skills: reqSkills.split(',').map((s) => s.trim()).filter(Boolean),
        preferred_skills: prefSkills.split(',').map((s) => s.trim()).filter(Boolean),
        responsibilities: [],
        qualifications: [],
        education_requirement: education.trim(),
        description: description.trim(),
      });
      setTitle('');
      setDescription('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
      >
        <div className="flex items-center gap-2">
          <Plus className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Create Job Description</h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Job Title *</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. GenAI Backend Engineer"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Department</label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Min Exp (Years)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={minExp}
              onChange={(e) => setMinExp(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Location</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Required Skills (comma-separated)</label>
          <input
            value={reqSkills}
            onChange={(e) => setReqSkills(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Preferred Skills (comma-separated)</label>
          <input
            value={prefSkills}
            onChange={(e) => setPrefSkills(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Education Requirement</label>
          <input
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600">Job Description *</label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe responsibilities, AI stack, and role expectations..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Create Job Opening'}
        </button>
      </form>

      <div className="space-y-4 lg:col-span-3">
        <h2 className="text-base font-semibold text-slate-900">Open Job Descriptions ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No job descriptions created yet.
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">{job.title}</h3>
                    <p className="text-xs text-slate-500">
                      {job.department} • {job.location} • Min {job.min_experience_years} yrs exp
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteJob(job.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Delete Job"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm text-slate-600">{job.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {job.required_skills.map((s) => (
                  <span key={s} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    {s}
                  </span>
                ))}
                {job.preferred_skills.map((s) => (
                  <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    +{s}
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
