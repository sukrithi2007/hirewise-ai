export type ATSStatus =
  | 'Applied'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Not Selected';

export interface StatusHistoryEntry {
  status: ATSStatus;
  changed_at: string;
  note: string;
}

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

export interface JDGenerateResponse {
  title: string;
  department: string;
  location: string;
  min_experience_years: number;
  description: string;
  responsibilities: string[];
  qualifications: string[];
  required_skills: string[];
  preferred_skills: string[];
  education_requirement: string;
  generation_mode: 'gemini' | 'template_fallback';
}

export interface SkillMatchBreakdown {
  matched_required: string[];
  missing_required: string[];
  matched_preferred: string[];
  additional_skills: string[];
}

export type HumanDecision = 'Pending Review' | 'Shortlisted' | 'Hold' | 'Rejected';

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

export interface CompareEntry {
  candidate_id: string;
  candidate_name: string;
  overall_score: number;
  skills_score: number;
  experience_score: number;
  education_score: number;
  recommendation: string;
  human_decision: string;
  matched_required_count: number;
  missing_required_count: number;
  years_of_experience: number;
  top_strengths: string[];
}

export interface CompareResponse {
  job_id: string;
  job_title: string;
  entries: CompareEntry[];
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

export interface LearningSuggestion {
  skill: string;
  topic: string;
  priority: 'High' | 'Medium';
}

export interface SkillGapResponse {
  candidate_id: string;
  candidate_name: string;
  job_id: string;
  job_title: string;
  match_percentage: number;
  matching_skills: string[];
  missing_skills: string[];
  underrepresented_skills: string[];
  learning_suggestions: LearningSuggestion[];
  explanation: string;
  generation_mode: 'gemini' | 'nlp_fallback';
}

export interface AnalyticsResponse {
  total_applicants: number;
  shortlisted_candidates: number;
  interviews_scheduled: number;
  selected_candidates: number;
  total_jobs: number;
  total_screenings: number;
  status_distribution: Record<string, number>;
  job_stats: {
    job_id: string;
    job_title: string;
    applicants: number;
    shortlisted: number;
    avg_score: number;
  }[];
  application_trends: { date: string; count: number }[];
}

export interface ChatResponse {
  reply: string;
  mode: 'gemini' | 'data_engine';
  referenced_counts: Record<string, number>;
}
