import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SEED_DATA } from './_seed.js';

export type ATSStatus =
  | 'Applied'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Not Selected';

export type HumanDecision = 'Pending Review' | 'Shortlisted' | 'Hold' | 'Rejected';

export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
}

export interface ExperienceItem {
  role: string;
  company: string;
  duration: string;
  highlights: string[];
}

export interface StatusHistoryEntry {
  status: ATSStatus;
  changed_at: string;
  note: string;
}

export interface CandidateProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  years_of_experience: number;
  education: EducationItem[];
  experience: ExperienceItem[];
  certifications: string[];
  raw_text?: string;
  source_filename: string;
  file_type: string;
  extraction_mode: 'gemini' | 'nlp_fallback';
  ats_status: ATSStatus;
  target_job_id: string;
  recruiter_notes: string;
  status_history: StatusHistoryEntry[];
  created_at: string;
}

export interface JobDescription {
  id: string;
  title: string;
  department: string;
  location: string;
  description: string;
  responsibilities: string[];
  qualifications: string[];
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  education_requirement: string;
  created_at: string;
}

export interface SkillMatchBreakdown {
  matched_required: string[];
  missing_required: string[];
  matched_preferred: string[];
  additional_skills: string[];
}

export interface ScreeningResult {
  id: string;
  candidate_id: string;
  candidate_name: string;
  job_id: string;
  job_title: string;
  overall_score: number;
  skills_score: number;
  experience_score: number;
  education_score: number;
  recommendation: 'Strong Match' | 'Potential Match' | 'Needs Review' | 'Not Recommended';
  human_decision: HumanDecision;
  recruiter_notes: string;
  skill_breakdown: SkillMatchBreakdown;
  strengths: string[];
  gaps: string[];
  explanation: string;
  agent_trace: string[];
  evaluation_mode: 'gemini_langgraph' | 'langgraph_deterministic';
  created_at: string;
}

export interface InterviewQuestion {
  category: 'Technical' | 'HR' | 'Behavioral';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  question: string;
  evaluation_criteria: string;
}

export interface SavedInterviewSet {
  id: string;
  title: string;
  candidate_id: string;
  candidate_name: string;
  job_id: string;
  job_title: string;
  difficulty: string;
  questions: InterviewQuestion[];
  generation_mode: 'gemini' | 'nlp_fallback';
  created_at: string;
}

interface StoreShape {
  jobs: Record<string, JobDescription>;
  candidates: Record<string, CandidateProfile>;
  screenings: Record<string, ScreeningResult>;
  interview_sets: Record<string, SavedInterviewSet>;
}

const TMP_STORE_PATH = join(tmpdir(), 'hirewise-ai-store.json');

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 8)}`;
}

function buildSeedStore(): StoreShape {
  const jobs: Record<string, JobDescription> = {};
  const candidates: Record<string, CandidateProfile> = {};
  const screenings: Record<string, ScreeningResult> = {};
  const interview_sets: Record<string, SavedInterviewSet> = {};

  for (const j of SEED_DATA.jobs as unknown as JobDescription[]) jobs[j.id] = { ...j };
  for (const c of SEED_DATA.candidates as unknown as CandidateProfile[]) candidates[c.id] = { ...c };
  for (const s of SEED_DATA.screenings as unknown as ScreeningResult[]) screenings[s.id] = { ...s };
  for (const q of SEED_DATA.interview_sets as unknown as SavedInterviewSet[]) interview_sets[q.id] = { ...q };

  return { jobs, candidates, screenings, interview_sets };
}

class MemoryStore {
  private state: StoreShape;

  constructor() {
    this.state = this.load();
  }

  private load(): StoreShape {
    try {
      if (existsSync(TMP_STORE_PATH)) {
        const parsed = JSON.parse(readFileSync(TMP_STORE_PATH, 'utf-8')) as Partial<StoreShape>;
        if (parsed.jobs && parsed.candidates && parsed.screenings && parsed.interview_sets) {
          return parsed as StoreShape;
        }
      }
    } catch {
      // Fall back to static seed
    }
    return buildSeedStore();
  }

  private persist(): void {
    try {
      writeFileSync(TMP_STORE_PATH, JSON.stringify(this.state), 'utf-8');
    } catch {
      // Non-fatal in restricted environments
    }
  }

  get jobs() {
    return this.state.jobs;
  }
  get candidates() {
    return this.state.candidates;
  }
  get screenings() {
    return this.state.screenings;
  }
  get interview_sets() {
    return this.state.interview_sets;
  }

  addJob(job: JobDescription): JobDescription {
    this.state.jobs[job.id] = job;
    this.persist();
    return job;
  }

  deleteJob(jobId: string): boolean {
    if (!this.state.jobs[jobId]) return false;
    delete this.state.jobs[jobId];
    for (const [k, v] of Object.entries(this.state.screenings)) {
      if (v.job_id === jobId) delete this.state.screenings[k];
    }
    this.persist();
    return true;
  }

  addCandidate(cand: CandidateProfile): CandidateProfile {
    if (!cand.status_history || cand.status_history.length === 0) {
      cand.status_history = [
        { status: cand.ats_status, changed_at: nowIso(), note: 'Candidate profile created' },
      ];
    }
    this.state.candidates[cand.id] = cand;
    this.persist();
    return cand;
  }

  updateCandidateTracking(
    candidateId: string,
    status: ATSStatus,
    notes: string,
    targetJobId?: string | null,
  ): CandidateProfile | null {
    const cand = this.state.candidates[candidateId];
    if (!cand) return null;
    const history = [...(cand.status_history || [])];
    if (cand.ats_status !== status || notes !== cand.recruiter_notes) {
      history.push({
        status,
        changed_at: nowIso(),
        note: notes || `Status updated to ${status}`,
      });
    }
    const updated: CandidateProfile = {
      ...cand,
      ats_status: status,
      recruiter_notes: notes,
      target_job_id: targetJobId != null ? targetJobId : cand.target_job_id,
      status_history: history,
    };
    this.state.candidates[candidateId] = updated;
    this.persist();
    return updated;
  }

  deleteCandidate(candId: string): boolean {
    if (!this.state.candidates[candId]) return false;
    delete this.state.candidates[candId];
    for (const [k, v] of Object.entries(this.state.screenings)) {
      if (v.candidate_id === candId) delete this.state.screenings[k];
    }
    this.persist();
    return true;
  }

  saveScreening(result: ScreeningResult): ScreeningResult {
    for (const [k, v] of Object.entries(this.state.screenings)) {
      if (v.candidate_id === result.candidate_id && v.job_id === result.job_id) {
        delete this.state.screenings[k];
      }
    }
    this.state.screenings[result.id] = result;
    const cand = this.state.candidates[result.candidate_id];
    if (cand && cand.ats_status === 'Applied') {
      this.updateCandidateTracking(cand.id, 'Under Review', cand.recruiter_notes, result.job_id);
    } else if (cand && !cand.target_job_id) {
      this.updateCandidateTracking(cand.id, cand.ats_status, cand.recruiter_notes, result.job_id);
    } else {
      this.persist();
    }
    return result;
  }

  updateHumanDecision(
    screeningId: string,
    decision: HumanDecision,
    notes: string,
  ): ScreeningResult | null {
    const scr = this.state.screenings[screeningId];
    if (!scr) return null;
    const updated: ScreeningResult = { ...scr, human_decision: decision, recruiter_notes: notes };
    this.state.screenings[screeningId] = updated;
    if (decision === 'Shortlisted') {
      this.updateCandidateTracking(
        updated.candidate_id,
        'Shortlisted',
        notes || 'Shortlisted via AI Screening',
      );
    } else if (decision === 'Rejected') {
      this.updateCandidateTracking(
        updated.candidate_id,
        'Not Selected',
        notes || 'Not selected after human review',
      );
    } else {
      this.persist();
    }
    return updated;
  }

  saveInterviewSet(item: SavedInterviewSet): SavedInterviewSet {
    this.state.interview_sets[item.id] = item;
    this.persist();
    return item;
  }

  deleteInterviewSet(setId: string): boolean {
    if (!this.state.interview_sets[setId]) return false;
    delete this.state.interview_sets[setId];
    this.persist();
    return true;
  }

  computeAnalytics() {
    const cands = Object.values(this.state.candidates);
    const jobs = Object.values(this.state.jobs);
    const scrs = Object.values(this.state.screenings);

    const statuses: ATSStatus[] = [
      'Applied',
      'Under Review',
      'Shortlisted',
      'Interview Scheduled',
      'Selected',
      'Not Selected',
    ];
    const dist: Record<string, number> = {};
    for (const st of statuses) {
      dist[st] = cands.filter((c) => c.ats_status === st).length;
    }

    const job_stats = jobs.map((j) => {
      const jScrs = scrs.filter((s) => s.job_id === j.id);
      const jCands = new Set<string>();
      for (const c of cands) if (c.target_job_id === j.id) jCands.add(c.id);
      for (const s of jScrs) jCands.add(s.candidate_id);

      let shortlisted = 0;
      for (const cid of jCands) {
        const st = this.state.candidates[cid]?.ats_status;
        if (st === 'Shortlisted' || st === 'Interview Scheduled' || st === 'Selected') {
          shortlisted += 1;
        }
      }
      const avg_score = jScrs.length
        ? Math.round((jScrs.reduce((acc, s) => acc + s.overall_score, 0) / jScrs.length) * 10) / 10
        : 0;
      return {
        job_id: j.id,
        job_title: j.title,
        applicants: jCands.size,
        shortlisted,
        avg_score,
      };
    });

    const dateCounts = new Map<string, number>();
    for (const c of cands) {
      const d = (c.created_at || '').slice(0, 10);
      if (d) dateCounts.set(d, (dateCounts.get(d) || 0) + 1);
    }
    const application_trends = [...dateCounts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    return {
      total_applicants: cands.length,
      shortlisted_candidates: dist['Shortlisted'],
      interviews_scheduled: dist['Interview Scheduled'],
      selected_candidates: dist['Selected'],
      total_jobs: jobs.length,
      total_screenings: scrs.length,
      status_distribution: dist,
      job_stats,
      application_trends,
    };
  }

  seedDemoData() {
    if (Object.keys(this.state.jobs).length === 0 || Object.keys(this.state.candidates).length === 0) {
      this.state = buildSeedStore();
      this.persist();
    }
    return {
      jobs: Object.keys(this.state.jobs).length,
      candidates: Object.keys(this.state.candidates).length,
      screenings: Object.keys(this.state.screenings).length,
    };
  }
}

export const store = new MemoryStore();
