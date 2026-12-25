import React, { useState } from 'react';
import { Languages, FileText, Globe, Volume2 } from 'lucide-react';
import type { AppSettings, GroundingSource } from '../types/assistant';

interface ToolsPanelProps {
  settings: AppSettings;
  onSpeakText: (text: string) => void;
}

type ToolTab = 'translate' | 'summarize' | 'research';

export const ToolsPanel: React.FC<ToolsPanelProps> = ({ settings, onSpeakText }) => {
  const [activeTool, setActiveTool] = useState<ToolTab>('translate');
  const [inputText, setInputText] = useState('');
  const [targetLang, setTargetLang] = useState('Bengali');
  const [outputText, setOutputText] = useState('');
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    setRunning(true);
    setError(null);
    setSources([]);

    try {
      const res = await fetch('/api/gemini/tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: activeTool,
          input: inputText.trim(),
          targetLanguage: targetLang,
          model: settings.model,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Tool request failed.');
      setOutputText(json.text || '');
      setSources(json.sources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute tool.');
    } finally {
      setRunning(false);
    }
  };

  const tabs: Array<{ id: ToolTab; label: string; icon: React.ReactNode }> = [
    { id: 'translate', label: 'Translator', icon: <Languages className="h-4 w-4" /> },
    { id: 'summarize', label: 'Summarizer', icon: <FileText className="h-4 w-4" /> },
    { id: 'research', label: 'Web Research', icon: <Globe className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:py-6 space-y-5">
      <div className="glass-panel rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">GPT Astra 6.3 · Productivity Tools</h2>
            <p className="text-xs text-slate-400">
              Multilingual translation, summarization, and grounded web research
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-950/75 p-1 border border-white/10">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTool(tab.id);
                  setError(null);
                }}
                className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTool === tab.id
                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={runTool} className="flex flex-col gap-3">
            {activeTool === 'translate' && (
              <div className="flex items-center gap-3">
                <label htmlFor="tool-target-lang" className="text-xs font-medium text-slate-300">
                  Target Language
                </label>
                <select
                  id="tool-target-lang"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="Bengali">Bengali (বাংলা)</option>
                  <option value="Hindi">Hindi (हिन्दी)</option>
                  <option value="English">English</option>
                </select>
              </div>
            )}

            <label htmlFor="tool-input-textarea" className="sr-only">
              Tool Input Text
            </label>
            <textarea
              id="tool-input-textarea"
              rows={7}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                activeTool === 'translate'
                  ? 'Enter text in any language to translate...'
                  : activeTool === 'summarize'
                    ? 'Paste notes, articles, or transcripts to summarize...'
                    : 'Enter a live topic to research with Google Search...'
              }
              className="w-full rounded-2xl border border-white/15 bg-slate-950/75 p-4 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={running || !inputText.trim()}
              className="min-h-[46px] rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 text-sm font-semibold text-slate-950 disabled:opacity-45 cursor-pointer"
            >
              {running
                ? 'Running Gemini Tool...'
                : activeTool === 'translate'
                  ? `Translate to ${targetLang}`
                  : activeTool === 'summarize'
                    ? 'Summarize Notes'
                    : 'Run Grounded Research'}
            </button>

            {error && <p className="text-xs text-rose-300">{error}</p>}
          </form>

          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 flex flex-col justify-between gap-3 min-h-[220px]">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
                <span className="text-xs font-semibold text-slate-300">Output</span>
                {outputText && (
                  <button
                    type="button"
                    onClick={() => onSpeakText(outputText)}
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Speak
                  </button>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">
                {outputText || 'Tool output will appear here.'}
              </p>
            </div>

            {sources.length > 0 && (
              <div className="border-t border-white/10 pt-2 flex flex-wrap gap-2 text-xs">
                {sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300 hover:underline max-w-[240px] truncate"
                  >
                    {src.title || src.url}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
