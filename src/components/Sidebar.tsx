import {
  Award,
  Bot,
  Briefcase,
  FileSearch,
  Kanban,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Settings,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useState } from 'react';

export type TabId =
  | 'dashboard'
  | 'screening'
  | 'ranking'
  | 'jd-generator'
  | 'interview-generator'
  | 'skill-gap'
  | 'tracking'
  | 'assistant'
  | 'settings';

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  geminiConfigured: boolean;
}

const MENU_ITEMS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'screening', label: 'Resume Screening', icon: FileSearch },
  { id: 'ranking', label: 'Candidate Ranking', icon: Award },
  { id: 'jd-generator', label: 'Job Description Generator', icon: Briefcase },
  { id: 'interview-generator', label: 'Interview Question Generator', icon: MessageSquareText },
  { id: 'skill-gap', label: 'Skill Gap Analysis', icon: Target },
  { id: 'tracking', label: 'Candidate Tracking', icon: Kanban },
  { id: 'assistant', label: 'AI Recruiter Assistant', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ activeTab, onSelectTab, geminiConfigured }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl btn-gradient text-white shadow-lg shadow-violet-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">HireWise AI</h1>
              <p className="text-[11px] font-medium text-cyan-400">Recruitment Suite</p>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-white lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {MENU_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => {
                  onSelectTab(id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all ${
                  active
                    ? 'bg-violet-500/20 text-white ring-1 ring-violet-500/40 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-slate-700/60 bg-[#0B1020]/70 p-3">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span
            className={`h-2 w-2 rounded-full ${
              geminiConfigured ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
            }`}
          />
          <span className="text-slate-200">{geminiConfigured ? 'Gemini API Connected' : 'Local AI Fallback Mode'}</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          SQLite Persistence • Human-in-the-Loop
        </p>
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800 bg-[#0B1020]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg btn-gradient text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-bold text-white">HireWise AI</span>
        </div>
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 w-72 border-r border-slate-800 bg-[#151C32]">{navContent}</aside>
        </div>
      )}

      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-[#151C32]/90 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>
    </>
  );
}
