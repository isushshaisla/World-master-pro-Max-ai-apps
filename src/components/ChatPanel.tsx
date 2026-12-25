import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Volume2,
  Trash2,
  Globe,
  ExternalLink,
  Mic,
} from 'lucide-react';
import type {
  AppSettings,
  AssistantLanguage,
  ChatMessage,
  GeminiModelId,
  ThinkingLevel,
} from '../types/assistant';
import { getLanguageConfig, getModelDisplayName } from '../utils/assistantLogic';

interface ChatPanelProps {
  messages: ChatMessage[];
  settings: AppSettings;
  isThinking: boolean;
  isListening: boolean;
  errorMsg: string | null;
  onSendMessage: (text: string) => void;
  onSpeakText: (text: string) => void;
  onToggleMic: () => void;
  onChangeLanguage: (lang: AssistantLanguage) => void;
  onChangeModel?: (model: GeminiModelId) => void;
  onChangeThinkingLevel?: (level: ThinkingLevel) => void;
  onClearChat: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  settings,
  isThinking,
  isListening,
  errorMsg,
  onSendMessage,
  onSpeakText,
  onToggleMic,
  onChangeLanguage,
  onChangeModel,
  onChangeThinkingLevel,
  onClearChat,
}) => {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isThinking) return;
    onSendMessage(draft.trim());
    setDraft('');
  };

  const langMeta = getLanguageConfig(settings.language);
  const isBn = settings.language === 'bn';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 lg:py-6">
      <div className="grid grid-cols-1 gap-6">
        {/* Main Conversation Stream */}
        <section className="glass-panel rounded-3xl flex flex-col h-[72vh] min-h-[480px] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="text-lg font-bold text-white">Chat Mode</h2>
              <p className="text-xs text-slate-300">
                {langMeta.label} · {getModelDisplayName(settings.model)} ·{' '}
                {settings.thinkingLevel === 'high'
                  ? isBn
                    ? 'গভীর বুদ্ধিমত্তা (High)'
                    : 'Deep Think (High)'
                  : settings.thinkingLevel}{' '}
                · {settings.webSearchEnabled ? 'Web Search On' : 'Standard Context'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onChangeModel && (
                <select
                  aria-label="Select Intelligent Gemini Model"
                  data-testid="chat-model-select"
                  value={settings.model}
                  onChange={(e) => onChangeModel(e.target.value as GeminiModelId)}
                  className="min-h-[36px] rounded-xl border border-cyan-400/35 bg-slate-950/85 px-2.5 text-xs font-medium text-cyan-100 cursor-pointer"
                >
                  <option value="chatgpt-astra-6.3">ASTRA 6.3 (Smart AI)</option>
                  <option value="gemini-4-hydrogen">
                    {isBn ? 'Gemini 4 Hydrogen (গভীর বুদ্ধিমান)' : 'Gemini 4 Hydrogen (Deep Think)'}
                  </option>
                  <option value="gemini-helium">
                    {isBn ? 'Gemini 4 Flash · Helium (স্মার্ট)' : 'Gemini 4 Flash · Helium'}
                  </option>
                  <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite</option>
                </select>
              )}
              {onChangeThinkingLevel && (
                <button
                  type="button"
                  data-testid="chat-deep-think-toggle"
                  onClick={() =>
                    onChangeThinkingLevel(settings.thinkingLevel === 'high' ? 'medium' : 'high')
                  }
                  className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    settings.thinkingLevel === 'high'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  {settings.thinkingLevel === 'high'
                    ? isBn
                      ? 'গভীর বিশ্লেষণ: ON'
                      : 'Deep Think: ON'
                    : isBn
                      ? 'গভীর বিশ্লেষণ: MID'
                      : 'Deep Think: MID'}
                </button>
              )}
              <div
                role="group"
                aria-label="Response language"
                className="flex items-center gap-1 rounded-xl bg-slate-950/75 p-1 border border-white/10"
              >
                {(['en', 'hi', 'bn'] as AssistantLanguage[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLanguage(code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer uppercase ${
                      settings.language === code
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearChat}
                aria-label="Clear conversation history"
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center px-4">
                <p className="text-base font-medium text-slate-200">
                  Start a context-aware conversation
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Ask questions in English, Hindi, or Bengali.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-cyan-500/25 to-blue-600/25 border border-cyan-400/35 text-white'
                        : 'bg-slate-900/85 border border-white/12 text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2 border-t border-white/10 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
                          <Globe className="h-3 w-3" />
                          <span>Web Sources</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {msg.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-cyan-200 hover:underline max-w-[240px] truncate"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="truncate">{src.title || src.url}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-1 flex items-center gap-3 px-1 text-[11px] text-slate-400">
                    <span className="tabular-nums">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => onSpeakText(msg.text)}
                        className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3" />
                        Speak
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}

            {isThinking && (
              <div className="flex items-start">
                <div className="rounded-2xl border border-white/12 bg-slate-900/80 px-4 py-3 text-sm text-cyan-200">
                  Thinking with Gemini AI...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-white/10 bg-slate-950/60 p-4 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={onToggleMic}
              aria-label={isListening ? 'Stop voice input' : 'Voice input'}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                isListening
                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Mic className="h-4 w-4" />
            </button>
            <label htmlFor="chat-message-input" className="sr-only">
              Message World Master Pro Max AI 8.5
            </label>
            <input
              id="chat-message-input"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message in ${langMeta.label}...`}
              className="flex-1 min-h-[44px] rounded-xl border border-white/15 bg-slate-900/80 px-4 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isThinking || !draft.trim()}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-sm font-semibold text-slate-950 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
