import { Database, Eye, KeyRound, Scale, ShieldCheck, UserCheck } from 'lucide-react';

interface SettingsViewProps {
  geminiConfigured: boolean;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export function SettingsView({ geminiConfigured, onSeedDemo, seeding }: SettingsViewProps) {
  const pillars = [
    {
      title: 'Human-in-the-Loop Shortlisting',
      icon: UserCheck,
      desc: 'AI scores are strictly advisory. Candidates are never automatically rejected based on AI scores; final decisions are controlled by human recruiters.',
    },
    {
      title: 'Bias Mitigation & Fair Ranking',
      icon: Scale,
      desc: 'Scoring rubrics evaluate only skills, experience, and qualifications while excluding gender, age, caste, religion, or other sensitive traits.',
    },
    {
      title: 'Explainable Agent Traceability',
      icon: Eye,
      desc: 'Every evaluation stores matched/missing skills, weighted sub-scores, and a 4-step LangGraph execution trace.',
    },
    {
      title: 'Secure API & Data Persistence',
      icon: ShieldCheck,
      desc: 'API keys remain strictly in backend environment variables (never exposed to the frontend). All records persist in SQLite.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">Settings, AI Ethics &amp; Governance</h2>
            <p className="mt-1 text-sm text-slate-400">
              System configuration, Gemini API status, and responsible AI recruitment safeguards.
            </p>
          </div>
          <button
            onClick={onSeedDemo}
            disabled={seeding}
            className="btn-gradient flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Seeding...' : 'Seed Demo Dataset'}
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-slate-800 bg-[#0B1020]/80 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <KeyRound className="h-4 w-4 text-cyan-400" />
            Google Gemini API Status:{' '}
            <span className={geminiConfigured ? 'text-emerald-400' : 'text-amber-400'}>
              {geminiConfigured ? 'Configured (Live Gemini)' : 'Not Set (Using Local LangGraph/NLP Mode)'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            To enable live Gemini responses, copy <code className="text-cyan-300">backend/.env.example</code> to{' '}
            <code className="text-cyan-300">backend/.env</code>, set <code className="text-cyan-300">GEMINI_API_KEY</code>, and restart the backend server.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {pillars.map(({ title, icon: Icon, desc }) => (
          <div key={title} className="glass-card rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-violet-500/15 p-2 text-violet-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-white">{title}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
