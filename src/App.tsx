import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { AssistantView } from './components/AssistantView';
import { CandidateRankingView } from './components/CandidateRankingView';
import { CandidateTrackingView } from './components/CandidateTrackingView';
import { DashboardView } from './components/DashboardView';
import { InterviewGeneratorView } from './components/InterviewGeneratorView';
import { JDGeneratorView } from './components/JDGeneratorView';
import { SettingsView } from './components/SettingsView';
import { Sidebar, type TabId } from './components/Sidebar';
import { SkillGapView } from './components/SkillGapView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { UploadScreenView } from './components/UploadScreenView';
import type {
  AnalyticsResponse,
  CandidateProfile,
  HumanDecision,
  JobDescription,
  SavedInterviewSet,
  ScreeningResult,
} from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [jobs, setJobs] = useState<JobDescription[]>([]);
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [screenings, setScreenings] = useState<ScreeningResult[]>([]);
  const [interviewSets, setInterviewSets] = useState<SavedInterviewSet[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshAll = useCallback(async () => {
    const [health, jobsList, candList, scrList, iqList, analyticsData] = await Promise.all([
      api.health(),
      api.listJobs(),
      api.listCandidates(),
      api.listScreenings(),
      api.listInterviews(),
      api.getAnalytics(),
    ]);
    setGeminiConfigured(health.gemini_configured);
    setJobs(jobsList);
    setCandidates(candList);
    setScreenings(scrList);
    setInterviewSets(iqList);
    setAnalytics(analyticsData);
  }, []);

  useEffect(() => {
    refreshAll().catch((err) => {
      notify('error', err instanceof Error ? err.message : 'Backend connection failed');
    });
  }, [refreshAll, notify]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await api.seedDemo();
      await refreshAll();
      notify('success', 'Demo dataset loaded into SQLite database');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load demo data');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1020] text-slate-100 lg:flex-row">
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} geminiConfigured={geminiConfigured} />
      <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          {activeTab === 'dashboard' && (
            <DashboardView
              analytics={analytics}
              screenings={screenings}
              onSeedDemo={handleSeedDemo}
              onNavigateScreening={() => setActiveTab('screening')}
              seeding={seeding}
            />
          )}
          {activeTab === 'screening' && (
            <UploadScreenView
              jobs={jobs}
              candidates={candidates}
              screenings={screenings}
              onUploadResume={async (file) => {
                const c = await api.uploadResume(file);
                await refreshAll();
                notify('success', `Parsed resume for ${c.name}`);
                return c;
              }}
              onRunScreening={async (cid, jid) => {
                const res = await api.screenCandidate(cid, jid);
                await refreshAll();
                notify('success', `Screened ${res.candidate_name}: ${res.overall_score}%`);
                return res;
              }}
              onUpdateDecision={async (sid: string, dec: HumanDecision, notes: string) => {
                await api.updateDecision(sid, dec, notes);
                await refreshAll();
                notify('success', `Updated decision to "${dec}"`);
              }}
            />
          )}
          {activeTab === 'ranking' && (
            <CandidateRankingView
              jobs={jobs}
              candidates={candidates}
              screenings={screenings}
              onRunScreening={async (cid, jid) => {
                const res = await api.screenCandidate(cid, jid);
                await refreshAll();
                return res;
              }}
              onUpdateDecision={async (sid, dec, notes) => {
                await api.updateDecision(sid, dec, notes);
                await refreshAll();
                notify('success', `Candidate marked "${dec}"`);
              }}
            />
          )}
          {activeTab === 'jd-generator' && (
            <JDGeneratorView
              jobs={jobs}
              onCreateJob={async (payload) => {
                await api.createJob(payload);
                await refreshAll();
                notify('success', 'Job Description saved to database');
              }}
              onDeleteJob={async (id) => {
                await api.deleteJob(id);
                await refreshAll();
                notify('success', 'Job Description deleted');
              }}
              onNotify={notify}
            />
          )}
          {activeTab === 'interview-generator' && (
            <InterviewGeneratorView
              jobs={jobs}
              candidates={candidates}
              interviewSets={interviewSets}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}
          {activeTab === 'skill-gap' && (
            <SkillGapView jobs={jobs} candidates={candidates} onNotify={notify} />
          )}
          {activeTab === 'tracking' && (
            <CandidateTrackingView candidates={candidates} onRefresh={refreshAll} onNotify={notify} />
          )}
          {activeTab === 'assistant' && <AssistantView />}
          {activeTab === 'settings' && (
            <SettingsView geminiConfigured={geminiConfigured} onSeedDemo={handleSeedDemo} seeding={seeding} />
          )}
        </div>
      </main>
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
    </div>
  );
}

export default App;
