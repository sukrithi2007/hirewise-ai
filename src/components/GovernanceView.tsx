import { Eye, Scale, ShieldCheck, UserCheck } from 'lucide-react';

export function GovernanceView() {
  const pillars = [
    {
      title: 'Human-in-the-Loop Shortlisting',
      icon: UserCheck,
      desc: 'AI scores and recommendations are advisory only. Every candidate retains a separate Human Decision status (Pending Review, Shortlisted, Hold, Rejected) controlled exclusively by recruiters.',
    },
    {
      title: 'Explainable Agent Traceability',
      icon: Eye,
      desc: 'Each screening decision records a 4-step LangGraph execution trace, matched vs. missing required skills, and transparent weighted sub-scores (55% Skills, 30% Experience, 15% Education).',
    },
    {
      title: 'Bias Mitigation & Fair Evaluation',
      icon: Scale,
      desc: 'Prompts and scoring rubrics strictly evaluate technical competencies, relevant experience, and qualifications while ignoring demographic attributes such as age, gender, or ethnicity.',
    },
    {
      title: 'Data Privacy & Auditability',
      icon: ShieldCheck,
      desc: 'Uploaded resumes are parsed in-memory and stored locally with structured audit metadata, supporting GDPR/organizational governance reviews.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">AI Ethics &amp; Recruitment Governance</h2>
        <p className="mt-1 text-sm text-slate-600">
          HireWise AI is engineered around responsible AI principles to ensure fair, transparent, and human-accountable hiring decisions.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {pillars.map(({ title, icon: Icon, desc }) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900">{title}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
