import { Briefcase, GitCompare, LayoutDashboard, ShieldCheck, Sparkles, Upload } from 'lucide-react';

export type TabId = 'dashboard' | 'jobs' | 'screen' | 'compare' | 'governance';

interface NavbarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  geminiConfigured: boolean;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'jobs', label: 'Job Descriptions', icon: Briefcase },
  { id: 'screen', label: 'Upload & Screen', icon: Upload },
  { id: 'compare', label: 'Compare Candidates', icon: GitCompare },
  { id: 'governance', label: 'AI Ethics & Governance', icon: ShieldCheck },
];

export function Navbar({ activeTab, onSelectTab, geminiConfigured }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">HireWise AI</h1>
            <p className="text-xs text-slate-500">Intelligent Candidate Screening</p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onSelectTab(id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              geminiConfigured
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${geminiConfigured ? 'bg-emerald-500' : 'bg-amber-500'}`}
            />
            {geminiConfigured ? 'Gemini Live' : 'LangGraph Local NLP'}
          </span>
        </div>
      </div>
    </header>
  );
}
