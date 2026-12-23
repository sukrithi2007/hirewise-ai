import type {
  AnalyticsResponse,
  ATSStatus,
  CandidateProfile,
  ChatResponse,
  CompareResponse,
  HumanDecision,
  JDGenerateResponse,
  JobDescription,
  SavedInterviewSet,
  ScreeningResult,
  SkillGapResponse,
} from './types';

const BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'API request failed');
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{ status: string; gemini_configured: boolean; database: string; counts: Record<string, number> }>('/health'),
  seedDemo: () => request<Record<string, number>>('/seed-demo', { method: 'POST' }),
  getAnalytics: () => request<AnalyticsResponse>('/analytics'),

  listJobs: () => request<JobDescription[]>('/jobs'),
  createJob: (payload: Omit<JobDescription, 'id' | 'created_at'>) =>
    request<JobDescription>('/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  generateJob: (payload: {
    role: string;
    experience_level: string;
    required_skills: string[];
    department: string;
    location: string;
  }) =>
    request<JDGenerateResponse>('/jobs/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteJob: (jobId: string) => request<{ deleted: boolean }>(`/jobs/${jobId}`, { method: 'DELETE' }),

  listCandidates: (q?: string, status?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status && status !== 'All') params.set('status', status);
    const qs = params.toString();
    return request<CandidateProfile[]>(qs ? `/candidates?${qs}` : '/candidates');
  },
  uploadResume: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<CandidateProfile>('/resumes/upload', { method: 'POST', body: form });
  },
  updateCandidateTracking: (id: string, ats_status: ATSStatus, recruiter_notes: string, target_job_id?: string) =>
    request<CandidateProfile>(`/candidates/${id}/tracking`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ats_status, recruiter_notes, target_job_id }),
    }),
  deleteCandidate: (id: string) => request<{ deleted: boolean }>(`/candidates/${id}`, { method: 'DELETE' }),

  listScreenings: (jobId?: string) =>
    request<ScreeningResult[]>(jobId ? `/screenings?job_id=${encodeURIComponent(jobId)}` : '/screenings'),
  screenCandidate: (candidate_id: string, job_id: string) =>
    request<ScreeningResult>('/screen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_id, job_id }),
    }),
  updateDecision: (screeningId: string, human_decision: HumanDecision, recruiter_notes: string) =>
    request<ScreeningResult>(`/screenings/${screeningId}/decision`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ human_decision, recruiter_notes }),
    }),
  compareCandidates: (job_id: string, candidate_ids: string[]) =>
    request<CompareResponse>('/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ job_id, candidate_ids }),
    }),

  listInterviews: () => request<SavedInterviewSet[]>('/interviews'),
  generateInterviews: (payload: {
    candidate_id?: string;
    job_id?: string;
    role_title?: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    categories: ('Technical' | 'HR' | 'Behavioral')[];
  }) =>
    request<SavedInterviewSet>('/interviews/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deleteInterviewSet: (id: string) => request<{ deleted: boolean }>(`/interviews/${id}`, { method: 'DELETE' }),

  analyzeSkillGap: (candidate_id: string, job_id: string) =>
    request<SkillGapResponse>('/skill-gap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_id, job_id }),
    }),

  chat: (message: string) =>
    request<ChatResponse>('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    }),
};
