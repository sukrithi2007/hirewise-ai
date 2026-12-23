import { useState, type FormEvent } from 'react';
import { Bot, Loader2, Send, Sparkles } from 'lucide-react';
import { api } from '../api';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
}

const SAMPLE_PROMPTS = [
  'How many candidates applied for the Senior GenAI & Full-Stack Engineer role?',
  'Which candidates have Python skills?',
  'What are the missing skills for Rohan Verma?',
  'Generate interview questions for a Data Analyst',
  "Summarize Ananya Sharma's resume",
];

export function AssistantView() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Hello! I am HireWise AI Assistant. Ask me anything about your live candidates, job openings, missing skills, resume summaries, or interview questions.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.chat(trimmed);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, mode: res.mode }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: err instanceof Error ? err.message : 'Unable to reach assistant.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="glass-card flex h-[calc(100vh-8rem)] min-h-[520px] flex-col rounded-2xl p-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl btn-gradient text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">HireWise AI Assistant</h2>
            <p className="text-xs text-slate-400">Grounded in live SQLite recruitment database &amp; Gemini API</p>
          </div>
        </div>
        <Sparkles className="h-5 w-5 text-cyan-400" />
      </div>

      <div className="my-3 flex flex-wrap gap-2">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="rounded-full border border-slate-700 bg-[#0B1020] px-3 py-1 text-xs text-slate-300 transition hover:border-cyan-400 hover:text-white"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto pr-2">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-2xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'btn-gradient text-white'
                  : 'border border-slate-800 bg-[#0B1020]/90 text-slate-200'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-cyan-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Querying live database &amp; AI...
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-3 border-t border-slate-800 pt-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask HireWise AI Assistant..."
          className="flex-1 rounded-xl border border-slate-700 bg-[#0B1020] px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-gradient flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Send
        </button>
      </form>
    </div>
  );
}
