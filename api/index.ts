import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  analyzeSkillGap,
  answerRecruiterChat,
  generateInterviewQuestions,
  generateJobDescription,
  isGeminiConfigured,
  parseResume,
  runScreeningAgent,
} from './_services.js';
import {
  newId,
  nowIso,
  store,
  type ATSStatus,
  type HumanDecision,
  type JobDescription,
  type SavedInterviewSet,
} from './_store.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.end(JSON.stringify(data));
}

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const raw = await readRawBody(req);
  if (!raw.length) return {} as T;
  return JSON.parse(raw.toString('utf-8')) as T;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      sendJson(res, 204, null);
      return;
    }

    const host = req.headers.host || 'localhost';
    const url = new URL(req.url || '/', `http://${host}`);
    const rewrittenPath = url.searchParams.get('__path');
    const cleanPath =
      rewrittenPath !== null
        ? '/' + rewrittenPath.replace(/^\/+/, '').replace(/\/+$/, '')
        : url.pathname.replace(/^\/api\/?/, '/').replace(/\/+$/, '') || '/';

    // GET /api/health
    if (method === 'GET' && cleanPath === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        app: 'HireWise AI',
        version: '2.0.0',
        gemini_configured: isGeminiConfigured(),
        database: 'serverless-store',
        counts: {
          jobs: Object.keys(store.jobs).length,
          candidates: Object.keys(store.candidates).length,
          screenings: Object.keys(store.screenings).length,
          interview_sets: Object.keys(store.interview_sets).length,
        },
      });
      return;
    }

    // POST /api/seed-demo
    if (method === 'POST' && cleanPath === '/seed-demo') {
      sendJson(res, 200, store.seedDemoData());
      return;
    }

    // GET /api/analytics
    if (method === 'GET' && cleanPath === '/analytics') {
      sendJson(res, 200, store.computeAnalytics());
      return;
    }

    // GET /api/jobs
    if (method === 'GET' && cleanPath === '/jobs') {
      const jobs = Object.values(store.jobs).sort((a, b) => b.created_at.localeCompare(a.created_at));
      sendJson(res, 200, jobs);
      return;
    }

    // POST /api/jobs
    if (method === 'POST' && cleanPath === '/jobs') {
      const payload = await readJsonBody<Partial<JobDescription>>(req);
      if (!payload.title || payload.title.trim().length < 2 || !payload.description || payload.description.trim().length < 10) {
        sendJson(res, 400, { detail: 'Job title (min 2 chars) and description (min 10 chars) are required.' });
        return;
      }
      const job: JobDescription = {
        id: newId('job'),
        title: payload.title.trim(),
        department: payload.department || 'Engineering',
        location: payload.location || 'Remote / Hybrid',
        description: payload.description.trim(),
        responsibilities: payload.responsibilities || [],
        qualifications: payload.qualifications || [],
        required_skills: payload.required_skills || [],
        preferred_skills: payload.preferred_skills || [],
        min_experience_years: Number(payload.min_experience_years || 0),
        education_requirement:
          payload.education_requirement || "Bachelor's degree in Computer Science or related field",
        created_at: nowIso(),
      };
      sendJson(res, 201, store.addJob(job));
      return;
    }

    // POST /api/jobs/generate
    if (method === 'POST' && cleanPath === '/jobs/generate') {
      const payload = await readJsonBody<{
        role: string;
        experience_level?: string;
        required_skills?: string[];
        department?: string;
        location?: string;
      }>(req);
      if (!payload.role || payload.role.trim().length < 2) {
        sendJson(res, 400, { detail: 'Role is required (min 2 chars).' });
        return;
      }
      sendJson(res, 200, await generateJobDescription(payload));
      return;
    }

    // DELETE /api/jobs/:id
    const deleteJobMatch = cleanPath.match(/^\/jobs\/([^/]+)$/);
    if (method === 'DELETE' && deleteJobMatch) {
      const jobId = decodeURIComponent(deleteJobMatch[1]);
      if (!store.deleteJob(jobId)) {
        sendJson(res, 404, { detail: 'Job not found' });
        return;
      }
      sendJson(res, 200, { deleted: true });
      return;
    }

    // GET /api/candidates
    if (method === 'GET' && cleanPath === '/candidates') {
      const q = (url.searchParams.get('q') || '').toLowerCase().trim();
      const status = url.searchParams.get('status') || '';
      let results = Object.values(store.candidates).sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (status && status !== 'All') {
        results = results.filter((c) => c.ats_status === status);
      }
      if (q) {
        results = results.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.skills.some((s) => s.toLowerCase().includes(q)),
        );
      }
      sendJson(res, 200, results);
      return;
    }

    // POST /api/resumes/upload
    if (method === 'POST' && cleanPath === '/resumes/upload') {
      const contentType = String(req.headers['content-type'] || '');
      if (!contentType.toLowerCase().includes('multipart/form-data')) {
        sendJson(res, 400, { detail: 'Expected multipart/form-data upload.' });
        return;
      }
      const rawBody = await readRawBody(req);
      const formData = await new Response(new Uint8Array(rawBody), {
        headers: { 'content-type': contentType },
      }).formData();
      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        sendJson(res, 400, { detail: 'Missing resume file.' });
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!bytes.length) {
        sendJson(res, 400, { detail: 'Uploaded file is empty' });
        return;
      }
      try {
        const profile = await parseResume(bytes, file.name || 'resume.pdf');
        sendJson(res, 201, store.addCandidate(profile));
      } catch (err) {
        sendJson(res, 400, { detail: err instanceof Error ? err.message : 'Failed to parse resume' });
      }
      return;
    }

    // PATCH /api/candidates/:id/tracking
    const trackingMatch = cleanPath.match(/^\/candidates\/([^/]+)\/tracking$/);
    if (method === 'PATCH' && trackingMatch) {
      const candId = decodeURIComponent(trackingMatch[1]);
      const payload = await readJsonBody<{
        ats_status: ATSStatus;
        recruiter_notes?: string;
        target_job_id?: string | null;
      }>(req);
      const updated = store.updateCandidateTracking(
        candId,
        payload.ats_status,
        payload.recruiter_notes || '',
        payload.target_job_id,
      );
      if (!updated) {
        sendJson(res, 404, { detail: 'Candidate not found' });
        return;
      }
      sendJson(res, 200, updated);
      return;
    }

    // DELETE /api/candidates/:id
    const deleteCandMatch = cleanPath.match(/^\/candidates\/([^/]+)$/);
    if (method === 'DELETE' && deleteCandMatch) {
      const candId = decodeURIComponent(deleteCandMatch[1]);
      if (!store.deleteCandidate(candId)) {
        sendJson(res, 404, { detail: 'Candidate not found' });
        return;
      }
      sendJson(res, 200, { deleted: true });
      return;
    }

    // GET /api/screenings
    if (method === 'GET' && cleanPath === '/screenings') {
      const jobId = url.searchParams.get('job_id');
      let results = Object.values(store.screenings);
      if (jobId) results = results.filter((s) => s.job_id === jobId);
      results.sort((a, b) => b.overall_score - a.overall_score);
      sendJson(res, 200, results);
      return;
    }

    // POST /api/screen
    if (method === 'POST' && cleanPath === '/screen') {
      const payload = await readJsonBody<{ candidate_id: string; job_id: string }>(req);
      const candidate = store.candidates[payload.candidate_id];
      if (!candidate) {
        sendJson(res, 404, { detail: 'Candidate not found' });
        return;
      }
      const job = store.jobs[payload.job_id];
      if (!job) {
        sendJson(res, 404, { detail: 'Job description not found' });
        return;
      }
      const result = await runScreeningAgent(candidate, job);
      sendJson(res, 200, store.saveScreening(result));
      return;
    }

    // PATCH /api/screenings/:id/decision
    const decisionMatch = cleanPath.match(/^\/screenings\/([^/]+)\/decision$/);
    if (method === 'PATCH' && decisionMatch) {
      const screeningId = decodeURIComponent(decisionMatch[1]);
      const payload = await readJsonBody<{
        human_decision: HumanDecision;
        recruiter_notes?: string;
      }>(req);
      const updated = store.updateHumanDecision(
        screeningId,
        payload.human_decision,
        payload.recruiter_notes || '',
      );
      if (!updated) {
        sendJson(res, 404, { detail: 'Screening result not found' });
        return;
      }
      sendJson(res, 200, updated);
      return;
    }

    // POST /api/compare
    if (method === 'POST' && cleanPath === '/compare') {
      const payload = await readJsonBody<{ job_id: string; candidate_ids: string[] }>(req);
      const job = store.jobs[payload.job_id];
      if (!job) {
        sendJson(res, 404, { detail: 'Job description not found' });
        return;
      }
      const entries = [];
      for (const cid of payload.candidate_ids || []) {
        const cand = store.candidates[cid];
        if (!cand) {
          sendJson(res, 404, { detail: `Candidate ${cid} not found` });
          return;
        }
        const existing = Object.values(store.screenings).find(
          (s) => s.candidate_id === cid && s.job_id === job.id,
        );
        const scr = existing || store.saveScreening(await runScreeningAgent(cand, job));
        entries.push({
          candidate_id: cand.id,
          candidate_name: cand.name,
          overall_score: scr.overall_score,
          skills_score: scr.skills_score,
          experience_score: scr.experience_score,
          education_score: scr.education_score,
          recommendation: scr.recommendation,
          human_decision: scr.human_decision,
          matched_required_count: scr.skill_breakdown.matched_required.length,
          missing_required_count: scr.skill_breakdown.missing_required.length,
          years_of_experience: cand.years_of_experience,
          top_strengths: scr.strengths.slice(0, 2),
        });
      }
      entries.sort((a, b) => b.overall_score - a.overall_score);
      sendJson(res, 200, { job_id: job.id, job_title: job.title, entries });
      return;
    }

    // GET /api/interviews
    if (method === 'GET' && cleanPath === '/interviews') {
      const list = Object.values(store.interview_sets).sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
      sendJson(res, 200, list);
      return;
    }

    // POST /api/interviews/generate
    if (method === 'POST' && cleanPath === '/interviews/generate') {
      const payload = await readJsonBody<{
        candidate_id?: string;
        job_id?: string;
        role_title?: string;
        difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
        categories?: Array<'Technical' | 'HR' | 'Behavioral'>;
      }>(req);
      const cand = payload.candidate_id ? store.candidates[payload.candidate_id] || null : null;
      const job = payload.job_id ? store.jobs[payload.job_id] || null : null;
      const { questions, mode } = await generateInterviewQuestions(payload, cand, job);
      const difficulty = payload.difficulty || 'Intermediate';
      const saved: SavedInterviewSet = {
        id: newId('iq'),
        title: `${job ? job.title : payload.role_title || 'General'} — ${cand ? cand.name : 'Role'} (${difficulty})`,
        candidate_id: cand?.id || '',
        candidate_name: cand?.name || '',
        job_id: job?.id || '',
        job_title: job?.title || payload.role_title || '',
        difficulty,
        questions,
        generation_mode: mode,
        created_at: nowIso(),
      };
      sendJson(res, 200, store.saveInterviewSet(saved));
      return;
    }

    // DELETE /api/interviews/:id
    const deleteIqMatch = cleanPath.match(/^\/interviews\/([^/]+)$/);
    if (method === 'DELETE' && deleteIqMatch) {
      const setId = decodeURIComponent(deleteIqMatch[1]);
      if (!store.deleteInterviewSet(setId)) {
        sendJson(res, 404, { detail: 'Interview set not found' });
        return;
      }
      sendJson(res, 200, { deleted: true });
      return;
    }

    // POST /api/skill-gap
    if (method === 'POST' && cleanPath === '/skill-gap') {
      const payload = await readJsonBody<{ candidate_id: string; job_id: string }>(req);
      const cand = store.candidates[payload.candidate_id];
      if (!cand) {
        sendJson(res, 404, { detail: 'Candidate not found' });
        return;
      }
      const job = store.jobs[payload.job_id];
      if (!job) {
        sendJson(res, 404, { detail: 'Job description not found' });
        return;
      }
      sendJson(res, 200, await analyzeSkillGap(cand, job));
      return;
    }

    // POST /api/chat
    if (method === 'POST' && cleanPath === '/chat') {
      const payload = await readJsonBody<{ message: string }>(req);
      if (!payload.message || !payload.message.trim()) {
        sendJson(res, 400, { detail: 'Message is required.' });
        return;
      }
      const result = await answerRecruiterChat(
        payload.message,
        Object.values(store.jobs),
        Object.values(store.candidates),
        Object.values(store.screenings),
      );
      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, { detail: `Route not found: ${method} /api${cleanPath}` });
  } catch (err) {
    console.error('API_ERROR:', err);
    sendJson(res, 500, {
      detail: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
