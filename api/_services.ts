import JSZip from 'jszip';
import { extractText } from 'unpdf';
import {
  newId,
  nowIso,
  type CandidateProfile,
  type EducationItem,
  type ExperienceItem,
  type InterviewQuestion,
  type JobDescription,
  type ScreeningResult,
} from './_store.js';

const KNOWN_SKILLS = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vite', 'Tailwind CSS',
  'FastAPI', 'Django', 'Flask', 'Node.js', 'Express', 'SQL', 'PostgreSQL', 'MySQL',
  'MongoDB', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Google Cloud', 'Azure',
  'Vertex AI', 'Google Gemini', 'LangChain', 'LangGraph', 'NLP', 'Machine Learning',
  'Deep Learning', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Pandas', 'NumPy',
  'Git', 'CI/CD', 'REST API', 'GraphQL', 'HTML', 'CSS', 'Java', 'C++', 'Go',
  'Prompt Engineering', 'RAG', 'Vector Databases', 'Pinecone', 'ChromaDB', 'FAISS',
  'Power BI', 'Tableau', 'Data Analysis', 'Agile', 'Scrum', 'Linux',
];

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/;
const YEARS_RE = /(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeXml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function getGeminiConfig(): { apiKey: string; model: string } {
  return {
    apiKey: (process.env.GEMINI_API_KEY || '').trim(),
    model: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  };
}

export function isGeminiConfigured(): boolean {
  return getGeminiConfig().apiKey.length > 0;
}

async function invokeGeminiText(prompt: string, temperature = 0.25): Promise<string | null> {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature },
        }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

async function invokeGeminiJson<T>(prompt: string, temperature = 0.2): Promise<T | null> {
  const raw = await invokeGeminiText(prompt, temperature);
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export function extractSkillsHeuristic(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    const re = new RegExp(`(?<![a-z0-9])${escapeRegex(skill.toLowerCase())}(?![a-z0-9])`);
    if (re.test(lower)) found.push(skill);
  }
  return found;
}

function extractEducationHeuristic(text: string): EducationItem[] {
  const kws = ['ph.d', 'phd', 'master', 'm.tech', 'm.sc', 'mba', 'bachelor', 'b.tech', 'b.e', 'b.sc', 'bs ', 'ms '];
  const items: EducationItem[] = [];
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.length > 160) continue;
    const lower = clean.toLowerCase();
    if (kws.some((k) => lower.includes(k))) {
      const ym = clean.match(/(19|20)\d{2}/);
      items.push({ degree: clean, institution: '', year: ym ? ym[0] : '' });
    }
  }
  return items.slice(0, 4);
}

function extractExperienceHeuristic(text: string): { items: ExperienceItem[]; years: number } {
  const roleKws = [
    'engineer', 'developer', 'scientist', 'analyst', 'architect', 'manager',
    'intern', 'consultant', 'specialist', 'lead', 'researcher',
  ];
  const items: ExperienceItem[] = [];
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.length > 140) continue;
    const lower = clean.toLowerCase();
    if (roleKws.some((k) => lower.includes(k)) && !clean.includes('@')) {
      if ([' - ', ' | ', ' at ', '–', ','].some((sep) => clean.includes(sep))) {
        items.push({ role: clean, company: '', duration: '', highlights: [] });
      }
    }
  }
  const ym = text.match(YEARS_RE);
  const years = ym ? parseFloat(ym[1]) : items.length ? Math.min(items.length * 2, 10) : 1.0;
  return { items: items.slice(0, 5), years };
}

function extractNameHeuristic(text: string, filename: string): string {
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean) continue;
    if (clean.includes('@') || clean.split(/\s+/).length > 5 || clean.length > 50) continue;
    if (/\d/.test(clean)) continue;
    return clean;
  }
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base ? base.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Candidate';
}

async function extractTextFromDocx(buffer: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) throw new Error('Invalid DOCX file: missing word/document.xml.');
  const xml = await docFile.async('string');
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
  for (const p of pMatches) {
    const texts = [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decodeXml(m[1]));
    const joined = texts.join('').trim();
    if (joined) paragraphs.push(joined);
  }
  return paragraphs.join('\n').trim();
}

export async function extractTextFromBytes(
  content: Uint8Array,
  filename: string,
): Promise<{ rawText: string; fileType: string }> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) {
    const { text } = await extractText(content, { mergePages: true });
    return { rawText: text.trim(), fileType: 'pdf' };
  }
  if (lower.endsWith('.docx')) {
    const rawText = await extractTextFromDocx(content);
    return { rawText, fileType: 'docx' };
  }
  throw new Error('Unsupported file format. Only PDF and DOCX resumes are supported.');
}

export async function parseResume(content: Uint8Array, filename: string): Promise<CandidateProfile> {
  const { rawText, fileType } = await extractTextFromBytes(content, filename);
  if (!rawText) {
    throw new Error('No readable text could be extracted from the uploaded resume.');
  }

  const geminiData = await invokeGeminiJson<Partial<CandidateProfile>>(
    'Extract structured candidate profile JSON from the resume text below. ' +
      'Return ONLY valid JSON with keys: name (str), email (str), phone (str), location (str), ' +
      'summary (str), skills (list[str]), years_of_experience (float), ' +
      'education (list[{degree, institution, year}]), ' +
      'experience (list[{role, company, duration, highlights}]), ' +
      'certifications (list[str]).\n\nResume:\n' +
      rawText.slice(0, 12000),
    0.0,
  );

  if (geminiData) {
    return {
      id: newId('cand'),
      name: geminiData.name || extractNameHeuristic(rawText, filename),
      email: geminiData.email || '',
      phone: geminiData.phone || '',
      location: geminiData.location || '',
      summary: geminiData.summary || rawText.slice(0, 280).replace(/\n/g, ' '),
      skills: Array.isArray(geminiData.skills) && geminiData.skills.length
        ? geminiData.skills
        : extractSkillsHeuristic(rawText),
      years_of_experience: Number(geminiData.years_of_experience || 0),
      education: Array.isArray(geminiData.education) ? geminiData.education : [],
      experience: Array.isArray(geminiData.experience) ? geminiData.experience : [],
      certifications: Array.isArray(geminiData.certifications) ? geminiData.certifications : [],
      raw_text: rawText,
      source_filename: filename,
      file_type: fileType,
      extraction_mode: 'gemini',
      ats_status: 'Applied',
      target_job_id: '',
      recruiter_notes: '',
      status_history: [{ status: 'Applied', changed_at: nowIso(), note: 'Candidate profile created' }],
      created_at: nowIso(),
    };
  }

  const emailMatch = rawText.match(EMAIL_RE);
  const phoneMatch = rawText.match(PHONE_RE);
  const skills = extractSkillsHeuristic(rawText);
  const education = extractEducationHeuristic(rawText);
  const { items: experience, years } = extractExperienceHeuristic(rawText);
  const summaryLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 30);
  const summary = summaryLines.length ? summaryLines.slice(0, 3).join(' ').slice(0, 320) : rawText.slice(0, 240);

  return {
    id: newId('cand'),
    name: extractNameHeuristic(rawText, filename),
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0] : '',
    location: '',
    summary,
    skills,
    years_of_experience: years,
    education,
    experience,
    certifications: [],
    raw_text: rawText,
    source_filename: filename,
    file_type: fileType,
    extraction_mode: 'nlp_fallback',
    ats_status: 'Applied',
    target_job_id: '',
    recruiter_notes: '',
    status_history: [{ status: 'Applied', changed_at: nowIso(), note: 'Candidate profile created' }],
    created_at: nowIso(),
  };
}

function norm(skill: string): string {
  return skill.trim().toLowerCase();
}

export async function runScreeningAgent(
  candidate: CandidateProfile,
  job: JobDescription,
): Promise<ScreeningResult> {
  const trace: string[] = [];

  // Node 1: ProfileNormalizer
  const candSkills = candidate.skills || [];
  trace.push(`Agent[ProfileNormalizer]: Normalized ${candSkills.length} candidate skills and experience profile.`);

  // Node 2: JobAnalyzer
  const req = job.required_skills?.length
    ? [...job.required_skills]
    : extractSkillsHeuristic(job.description || '').slice(0, 6);
  const pref = [...(job.preferred_skills || [])];
  trace.push(
    `Agent[JobAnalyzer]: Extracted ${req.length} required and ${pref.length} preferred competencies for '${job.title}'.`,
  );

  // Node 3: CompetencyScorer
  const candMap = new Map(candSkills.map((s) => [norm(s), s]));
  const matchedReq = req.filter((s) => candMap.has(norm(s)));
  const missingReq = req.filter((s) => !candMap.has(norm(s)));
  const matchedPref = pref.filter((s) => candMap.has(norm(s)));
  const reqSet = new Set(req.map(norm));
  const prefSet = new Set(pref.map(norm));
  const additional = candSkills.filter((s) => !reqSet.has(norm(s)) && !prefSet.has(norm(s))).slice(0, 10);

  let skillsScore = 75;
  if (req.length) {
    const reqRatio = matchedReq.length / req.length;
    const prefBonus = pref.length ? (matchedPref.length / pref.length) * 15 : 10;
    skillsScore = Math.round(Math.min(100, reqRatio * 85 + prefBonus) * 10) / 10;
  } else {
    skillsScore = candSkills.length ? 75 : 40;
  }

  const candYears = Number(candidate.years_of_experience || 0);
  const minYears = Number(job.min_experience_years || 0);
  let experienceScore = 75;
  if (minYears <= 0) {
    experienceScore = candYears >= 1 ? 90 : 75;
  } else if (candYears >= minYears) {
    experienceScore = Math.round(Math.min(100, 85 + Math.min(15, (candYears - minYears) * 5)) * 10) / 10;
  } else {
    experienceScore = Math.round(Math.max(25, (candYears / minYears) * 80) * 10) / 10;
  }

  const eduList = candidate.education || [];
  const rawLower = (candidate.raw_text || '').toLowerCase();
  let educationScore = 60;
  if (
    eduList.length > 0 ||
    ['bachelor', 'master', 'b.tech', 'm.tech', 'phd', 'degree'].some((k) => rawLower.includes(k))
  ) {
    const isAdv = eduList.some((e) => {
      const s = JSON.stringify(e).toLowerCase();
      return s.includes('master') || s.includes('m.tech') || s.includes('phd');
    });
    educationScore = isAdv ? 92 : 85;
  }

  const overallScore =
    Math.round((skillsScore * 0.55 + experienceScore * 0.3 + educationScore * 0.15) * 10) / 10;
  const recommendation: ScreeningResult['recommendation'] =
    overallScore >= 80
      ? 'Strong Match'
      : overallScore >= 65
        ? 'Potential Match'
        : overallScore >= 45
          ? 'Needs Review'
          : 'Not Recommended';

  trace.push(
    `Agent[CompetencyScorer]: Computed Overall=${overallScore}% (Skills=${skillsScore}%, Exp=${experienceScore}%, Edu=${educationScore}%).`,
  );

  // Node 4: ExplainabilityWriter
  const aiExpl = await invokeGeminiJson<{
    strengths?: string[];
    gaps?: string[];
    explanation?: string;
  }>(
    'You are an ethical AI recruitment assistant. Generate concise, objective, explainable screening ' +
      'insights in JSON with keys: strengths (list[str], max 4), gaps (list[str], max 4), ' +
      'explanation (str, 2-3 sentences). Avoid any demographic bias.\n' +
      `Job Title: ${job.title}\nCandidate: ${candidate.name} (${candYears} yrs exp)\n` +
      `Matched Required Skills: ${JSON.stringify(matchedReq)}\n` +
      `Missing Required Skills: ${JSON.stringify(missingReq)}\n` +
      `Matched Preferred Skills: ${JSON.stringify(matchedPref)}\n` +
      `Overall Score: ${overallScore}% | Recommendation: ${recommendation}`,
    0.2,
  );

  let strengths: string[] = [];
  let gaps: string[] = [];
  let explanation = '';
  let evaluationMode: ScreeningResult['evaluation_mode'] = 'langgraph_deterministic';

  if (aiExpl && aiExpl.explanation) {
    strengths = (aiExpl.strengths || []).slice(0, 4);
    gaps = (aiExpl.gaps || []).slice(0, 4);
    explanation = aiExpl.explanation;
    evaluationMode = 'gemini_langgraph';
    trace.push('Agent[ExplainabilityWriter]: Generated Gemini-powered screening narrative.');
  } else {
    if (matchedReq.length) {
      strengths.push(
        `Demonstrates ${matchedReq.length} core required skills: ${matchedReq.slice(0, 5).join(', ')}.`,
      );
    }
    if (matchedPref.length) {
      strengths.push(`Brings preferred competencies: ${matchedPref.slice(0, 4).join(', ')}.`);
    }
    if (candYears >= minYears) {
      strengths.push(`Meets experience threshold with ${candYears} years (required: ${minYears}).`);
    }
    if (educationScore >= 85) {
      strengths.push('Educational background aligns well with role qualifications.');
    }
    if (missingReq.length) {
      gaps.push(`Missing required skills: ${missingReq.slice(0, 5).join(', ')}.`);
    }
    if (candYears < minYears) {
      gaps.push(`Experience (${candYears} yrs) is below target (${minYears} yrs).`);
    }
    if (!gaps.length) {
      gaps.push('No critical requirement gaps identified; ready for technical interview verification.');
    }
    explanation =
      `${candidate.name} scored ${overallScore}% for ${job.title} (${recommendation}). ` +
      `Matched ${matchedReq.length} of ${req.length} required skills with ${candYears} years of experience. ` +
      'Final shortlisting remains subject to human recruiter review.';
    trace.push('Agent[ExplainabilityWriter]: Generated deterministic explainable screening summary.');
  }

  return {
    id: newId('scr'),
    candidate_id: candidate.id,
    candidate_name: candidate.name,
    job_id: job.id,
    job_title: job.title,
    overall_score: overallScore,
    skills_score: skillsScore,
    experience_score: experienceScore,
    education_score: educationScore,
    recommendation,
    human_decision: 'Pending Review',
    recruiter_notes: '',
    skill_breakdown: {
      matched_required: matchedReq,
      missing_required: missingReq,
      matched_preferred: matchedPref,
      additional_skills: additional,
    },
    strengths: strengths.slice(0, 4),
    gaps: gaps.slice(0, 4),
    explanation,
    agent_trace: trace,
    evaluation_mode: evaluationMode,
    created_at: nowIso(),
  };
}

export async function generateJobDescription(req: {
  role: string;
  experience_level?: string;
  required_skills?: string[];
  department?: string;
  location?: string;
}) {
  const experience_level = req.experience_level || 'Mid-Level (2-4 years)';
  const department = req.department || 'Engineering';
  const location = req.location || 'Remote / Hybrid';
  const required_skills = req.required_skills || [];

  const ai = await invokeGeminiJson<Record<string, unknown>>(
    'Generate a structured Job Description in JSON ONLY with keys: ' +
      'title (str), department (str), location (str), min_experience_years (float), ' +
      'description (str), responsibilities (list[str], 5 items), qualifications (list[str], 4 items), ' +
      'required_skills (list[str]), preferred_skills (list[str]), education_requirement (str).\n' +
      `Role: ${req.role}\nExperience Level: ${experience_level}\n` +
      `Required Skills: ${JSON.stringify(required_skills)}\nDepartment: ${department}\nLocation: ${location}`,
  );
  if (ai && typeof ai.description === 'string' && ai.description) {
    return {
      title: String(ai.title || req.role),
      department: String(ai.department || department),
      location: String(ai.location || location),
      min_experience_years: Number(ai.min_experience_years ?? 2),
      description: ai.description,
      responsibilities: Array.isArray(ai.responsibilities) ? ai.responsibilities.map(String) : [],
      qualifications: Array.isArray(ai.qualifications) ? ai.qualifications.map(String) : [],
      required_skills: Array.isArray(ai.required_skills) ? ai.required_skills.map(String) : required_skills,
      preferred_skills: Array.isArray(ai.preferred_skills) ? ai.preferred_skills.map(String) : [],
      education_requirement: String(
        ai.education_requirement || "Bachelor's degree in Computer Science or related field",
      ),
      generation_mode: 'gemini' as const,
    };
  }

  const expLower = experience_level.toLowerCase();
  const minYrs =
    expLower.includes('entry') || expLower.includes('junior')
      ? 0
      : expLower.includes('senior') || expLower.includes('lead')
        ? 5
        : 2.5;
  const skills = required_skills.length ? required_skills : ['Python', 'SQL', 'REST API', 'Git'];
  const preferred = ['Docker', 'CI/CD', 'Cloud Computing', 'TypeScript'].filter((s) => !skills.includes(s));

  return {
    title: req.role,
    department,
    location,
    min_experience_years: minYrs,
    description:
      `We are looking for a ${experience_level} ${req.role} to join our ${department} team (${location}). ` +
      `You will design, build, and optimize scalable solutions using ${skills.slice(0, 5).join(', ')} ` +
      'while collaborating closely with cross-functional engineering teams.',
    responsibilities: [
      `Design, develop, and maintain production systems leveraging ${skills.slice(0, 3).join(', ')}.`,
      'Collaborate with product managers and engineers to translate requirements into clean architecture.',
      'Write automated tests, conduct code reviews, and ensure high reliability and performance.',
      'Monitor, debug, and continuously improve system scalability and security.',
      'Document technical specifications and mentor peers on engineering best practices.',
    ],
    qualifications: [
      `${experience_level} hands-on industry experience in ${req.role} or a related domain.`,
      `Strong proficiency in ${skills.slice(0, 4).join(', ')}.`,
      'Solid understanding of software architecture, data structures, and agile delivery.',
      'Strong analytical, problem-solving, and communication skills.',
    ],
    required_skills: skills,
    preferred_skills: preferred.slice(0, 4),
    education_requirement:
      "Bachelor's or Master's degree in Computer Science, Engineering, or equivalent practical experience",
    generation_mode: 'template_fallback' as const,
  };
}

export async function generateInterviewQuestions(
  req: {
    role_title?: string;
    difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
    categories?: Array<'Technical' | 'HR' | 'Behavioral'>;
  },
  candidate: CandidateProfile | null,
  job: JobDescription | null,
): Promise<{ questions: InterviewQuestion[]; mode: 'gemini' | 'nlp_fallback' }> {
  const difficulty = req.difficulty || 'Intermediate';
  const categories = req.categories?.length ? req.categories : (['Technical', 'HR', 'Behavioral'] as const);
  const role = job?.title || req.role_title || 'Software Engineer';
  const candSkills = candidate?.skills || [];
  const jobSkills = job?.required_skills || [];

  const aiList = await invokeGeminiJson<Array<Record<string, unknown>>>(
    'Generate interview questions as a JSON array of objects, each with keys: ' +
      "category ('Technical' | 'HR' | 'Behavioral'), difficulty ('Beginner' | 'Intermediate' | 'Advanced'), " +
      'question (str), evaluation_criteria (str). Generate 2 questions per requested category.\n' +
      `Role: ${role}\nDifficulty: ${difficulty}\nCategories: ${JSON.stringify(categories)}\n` +
      `Job Skills: ${JSON.stringify(jobSkills)}\nCandidate: ${candidate?.name || 'Candidate'}, Skills: ${JSON.stringify(candSkills)}`,
  );

  if (Array.isArray(aiList) && aiList.length > 0) {
    const validCats = new Set(['Technical', 'HR', 'Behavioral']);
    const validDiffs = new Set(['Beginner', 'Intermediate', 'Advanced']);
    const parsed: InterviewQuestion[] = aiList
      .filter((x) => x && typeof x.question === 'string' && x.question)
      .map((x) => ({
        category: (validCats.has(String(x.category)) ? String(x.category) : 'Technical') as InterviewQuestion['category'],
        difficulty: (validDiffs.has(String(x.difficulty)) ? String(x.difficulty) : difficulty) as InterviewQuestion['difficulty'],
        question: String(x.question),
        evaluation_criteria: String(x.evaluation_criteria || 'Assess clarity, depth, and practical examples.'),
      }));
    if (parsed.length > 0) return { questions: parsed, mode: 'gemini' };
  }

  const questions: InterviewQuestion[] = [];
  const focusSkill = (jobSkills.length ? jobSkills : candSkills.length ? candSkills : ['Python'])[0];
  const secondaryPool = jobSkills.length ? jobSkills : candSkills.length ? candSkills : ['System Design', 'SQL'];
  const secondarySkill = secondaryPool[secondaryPool.length - 1];

  if (categories.includes('Technical')) {
    if (difficulty === 'Beginner') {
      questions.push(
        {
          category: 'Technical',
          difficulty: 'Beginner',
          question: `Explain the core concepts and common use cases of ${focusSkill} in a ${role} workflow.`,
          evaluation_criteria: `Candidate accurately explains fundamentals of ${focusSkill} with clear examples.`,
        },
        {
          category: 'Technical',
          difficulty: 'Beginner',
          question: `How would you debug an error when integrating ${secondarySkill} into an application?`,
          evaluation_criteria: 'Structured debugging approach: logs, reproduction, isolation, and verification.',
        },
      );
    } else if (difficulty === 'Advanced') {
      questions.push(
        {
          category: 'Technical',
          difficulty: 'Advanced',
          question: `Design a fault-tolerant, low-latency architecture using ${focusSkill} and ${secondarySkill} for high-throughput production traffic.`,
          evaluation_criteria: 'Covers bottlenecks, caching, observability, failure recovery, and trade-offs.',
        },
        {
          category: 'Technical',
          difficulty: 'Advanced',
          question: `Walk through a complex performance or scalability issue you solved involving ${focusSkill}.`,
          evaluation_criteria: 'Demonstrates profiling, root-cause analysis, measurable impact, and architectural rigor.',
        },
      );
    } else {
      questions.push(
        {
          category: 'Technical',
          difficulty: 'Intermediate',
          question: `How have you applied ${focusSkill} in production projects, and what best practices do you follow?`,
          evaluation_criteria: 'Demonstrates practical implementation depth, testing, and maintainability.',
        },
        {
          category: 'Technical',
          difficulty: 'Intermediate',
          question: `Compare different approaches to structuring data and APIs with ${secondarySkill} for ${role}.`,
          evaluation_criteria: 'Clear reasoning about trade-offs, validation, and error handling.',
        },
      );
    }
  }

  if (categories.includes('HR')) {
    questions.push(
      {
        category: 'HR',
        difficulty,
        question: `What motivates you about this ${role} opportunity, and how does it align with your career goals?`,
        evaluation_criteria: 'Genuine interest in the role, clear career trajectory, and alignment with team mission.',
      },
      {
        category: 'HR',
        difficulty,
        question: 'How do you prioritize competing deadlines and communicate expectations with stakeholders?',
        evaluation_criteria: 'Proactive communication, structured prioritization, and accountability.',
      },
    );
  }

  if (categories.includes('Behavioral')) {
    questions.push(
      {
        category: 'Behavioral',
        difficulty,
        question: 'Tell me about a time you received critical feedback or disagreed on a technical decision. How did you handle it?',
        evaluation_criteria: 'STAR format, emotional intelligence, openness to feedback, and constructive resolution.',
      },
      {
        category: 'Behavioral',
        difficulty,
        question: 'Describe a situation where you had to learn a new technology quickly under a tight deadline.',
        evaluation_criteria: 'Self-directed learning strategy, execution under pressure, and measurable outcome.',
      },
    );
  }

  return { questions, mode: 'nlp_fallback' };
}

export async function analyzeSkillGap(candidate: CandidateProfile, job: JobDescription) {
  const candNorm = new Set((candidate.skills || []).map(norm));
  const req = job.required_skills || [];
  const pref = job.preferred_skills || [];

  const matching = req.filter((s) => candNorm.has(norm(s)));
  const missing = req.filter((s) => !candNorm.has(norm(s)));
  const underrepresented = pref.filter((s) => !candNorm.has(norm(s)));
  const matchPercentage = req.length ? Math.round((matching.length / req.length) * 1000) / 10 : 100;

  const ai = await invokeGeminiJson<{
    learning_suggestions?: Array<{ skill?: string; topic?: string; priority?: string }>;
    explanation?: string;
  }>(
    'Analyze the skill gap in JSON ONLY with keys: ' +
      "learning_suggestions (list[{skill, topic, priority}] where priority is 'High' or 'Medium'), " +
      'explanation (str, 2-3 objective sentences).\n' +
      `Candidate: ${candidate.name} | Skills: ${JSON.stringify(candidate.skills)}\n` +
      `Job: ${job.title} | Missing Required: ${JSON.stringify(missing)} | Missing Preferred: ${JSON.stringify(underrepresented)}`,
  );

  if (ai && ai.explanation) {
    return {
      candidate_id: candidate.id,
      candidate_name: candidate.name,
      job_id: job.id,
      job_title: job.title,
      match_percentage: matchPercentage,
      matching_skills: matching,
      missing_skills: missing,
      underrepresented_skills: underrepresented,
      learning_suggestions: (ai.learning_suggestions || []).map((item) => ({
        skill: item.skill || 'Core Skill',
        topic: item.topic || 'Practical project & documentation',
        priority: (item.priority === 'High' ? 'High' : 'Medium') as 'High' | 'Medium',
      })),
      explanation: ai.explanation,
      generation_mode: 'gemini' as const,
    };
  }

  const suggestions = [
    ...missing.map((sk) => ({
      skill: sk,
      topic: `Core concepts, hands-on mini-project, and production patterns in ${sk}`,
      priority: 'High' as const,
    })),
    ...underrepresented.slice(0, 4).map((sk) => ({
      skill: sk,
      topic: `Applied workflows and best practices for ${sk}`,
      priority: 'Medium' as const,
    })),
  ];

  const explanation =
    `${candidate.name} matches ${matching.length} of ${req.length} required skills (${matchPercentage}%) for ${job.title}. ` +
    (missing.length
      ? `Priority upskilling is recommended for: ${missing.join(', ')}.`
      : 'All required skills are present; focus on preferred competencies for differentiation.');

  return {
    candidate_id: candidate.id,
    candidate_name: candidate.name,
    job_id: job.id,
    job_title: job.title,
    match_percentage: matchPercentage,
    matching_skills: matching,
    missing_skills: missing,
    underrepresented_skills: underrepresented,
    learning_suggestions: suggestions,
    explanation,
    generation_mode: 'nlp_fallback' as const,
  };
}

export async function answerRecruiterChat(
  message: string,
  jobs: JobDescription[],
  candidates: CandidateProfile[],
  screenings: ScreeningResult[],
): Promise<{ reply: string; mode: 'gemini' | 'data_engine'; referenced_counts: Record<string, number> }> {
  const counts = { jobs: jobs.length, candidates: candidates.length, screenings: screenings.length };

  const contextSummary = {
    jobs: jobs.map((j) => ({
      id: j.id,
      title: j.title,
      required_skills: j.required_skills,
      min_experience_years: j.min_experience_years,
    })),
    candidates: candidates.map((c) => ({
      id: c.id,
      name: c.name,
      skills: c.skills,
      years_of_experience: c.years_of_experience,
      ats_status: c.ats_status,
      target_job_id: c.target_job_id,
      summary: c.summary,
      education: (c.education || []).map((e) => e.degree),
    })),
    screenings: screenings.map((s) => ({
      candidate_name: s.candidate_name,
      job_title: s.job_title,
      overall_score: s.overall_score,
      recommendation: s.recommendation,
      human_decision: s.human_decision,
      missing_required: s.skill_breakdown.missing_required,
      matched_required: s.skill_breakdown.matched_required,
    })),
  };

  const aiReply = await invokeGeminiText(
    'You are HireWise AI Assistant, a helpful, objective recruitment assistant. ' +
      'Answer the recruiter\'s question strictly using the live database JSON below. ' +
      'Be concise, accurate, and never invent candidates or numbers not in the data.\n\n' +
      `Live Database:\n${JSON.stringify(contextSummary, null, 2).slice(0, 14000)}\n\n` +
      `Recruiter Question: ${message}`,
    0.3,
  );
  if (aiReply) return { reply: aiReply, mode: 'gemini', referenced_counts: counts };

  const q = message.toLowerCase();

  if (q.includes('interview question')) {
    const matchedJob = jobs.find((j) => q.includes(j.title.toLowerCase())) || null;
    const roleName =
      matchedJob?.title || message.replace(/generate interview questions for/i, '').replace(/[?.!]+$/, '').trim() || 'Target Role';
    const { questions } = await generateInterviewQuestions({ role_title: roleName, difficulty: 'Intermediate' }, null, matchedJob);
    const lines = [`Here are generated interview questions for **${roleName}**:`];
    questions.slice(0, 5).forEach((item, i) => {
      lines.push(`${i + 1}. [${item.category} | ${item.difficulty}] ${item.question} *(Criteria: ${item.evaluation_criteria})*`);
    });
    return { reply: lines.join('\n'), mode: 'data_engine', referenced_counts: counts };
  }

  for (const c of candidates) {
    const first = c.name.split(' ')[0].toLowerCase();
    if (q.includes(c.name.toLowerCase()) || (first && q.includes(first))) {
      if (q.includes('missing') || q.includes('gap')) {
        const cScrs = screenings.filter((s) => s.candidate_id === c.id);
        if (cScrs.length) {
          const details = cScrs.map(
            (s) =>
              `- For **${s.job_title}** (${s.overall_score}%): Missing skills = ${s.skill_breakdown.missing_required.join(', ') || 'None'}`,
          );
          return {
            reply: `Skill gaps for **${c.name}** from screening records:\n${details.join('\n')}`,
            mode: 'data_engine',
            referenced_counts: counts,
          };
        }
        return {
          reply: `**${c.name}** has not been screened against a job yet. Current skills: ${c.skills.join(', ')}.`,
          mode: 'data_engine',
          referenced_counts: counts,
        };
      }
      if (q.includes('summar') || q.includes('resume') || q.includes('profile')) {
        const eduStr = (c.education || []).map((e) => e.degree).join(', ') || 'Not specified';
        return {
          reply:
            `**${c.name}** (${c.ats_status}) — ${c.years_of_experience} yrs experience.\n` +
            `Skills: ${c.skills.join(', ') || 'None extracted'}.\n` +
            `Education: ${eduStr}.\n` +
            `Summary: ${c.summary}`,
          mode: 'data_engine',
          referenced_counts: counts,
        };
      }
    }
  }

  if (q.includes('skill') || q.includes('who has') || q.includes('which candidates')) {
    const matched: string[] = [];
    for (const c of candidates) {
      const hit = c.skills.find((sk) => q.includes(sk.toLowerCase()));
      if (hit) matched.push(`${c.name} (${hit}, ${c.years_of_experience}y, ${c.ats_status})`);
    }
    if (matched.length) {
      return {
        reply: `Matching candidates in database:\n• ${matched.join('\n• ')}`,
        mode: 'data_engine',
        referenced_counts: counts,
      };
    }
    return {
      reply: `No candidates currently list that exact skill across ${candidates.length} candidate profiles.`,
      mode: 'data_engine',
      referenced_counts: counts,
    };
  }

  if (q.includes('how many') || q.includes('count') || q.includes('applied')) {
    for (const j of jobs) {
      const words = j.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      if (q.includes(j.title.toLowerCase()) || words.some((w) => q.includes(w))) {
        const applied = candidates.filter((c) => c.target_job_id === j.id);
        const screened = screenings.filter((s) => s.job_id === j.id);
        const count = Math.max(applied.length, screened.length);
        const shortlisted = screened.filter((s) => s.human_decision === 'Shortlisted').length;
        return {
          reply: `For **${j.title}**: ${count} candidate(s) in pipeline (${screened.length} AI-screened, ${shortlisted} shortlisted).`,
          mode: 'data_engine',
          referenced_counts: counts,
        };
      }
    }
    return {
      reply: `Current database totals: **${candidates.length}** candidates, **${jobs.length}** open jobs, and **${screenings.length}** completed AI screenings.`,
      mode: 'data_engine',
      referenced_counts: counts,
    };
  }

  let topStr = '';
  if (screenings.length) {
    const best = screenings.reduce((a, b) => (b.overall_score > a.overall_score ? b : a));
    topStr = ` Top AI match: **${best.candidate_name}** (${best.overall_score}% for ${best.job_title}).`;
  }
  return {
    reply:
      `HireWise AI live summary: **${candidates.length}** candidates across **${jobs.length}** jobs ` +
      `with **${screenings.length}** screenings.${topStr} Ask me about specific candidate skills, missing skills, resume summaries, or interview questions!`,
    mode: 'data_engine',
    referenced_counts: counts,
  };
}
