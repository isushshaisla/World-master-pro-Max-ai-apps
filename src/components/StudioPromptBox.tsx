import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  Globe,
  Mic,
  MicOff,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { AssistantLanguage } from '../types/assistant';
import {
  detectStudioPromptIntent,
  type StudioPromptIntent,
  type StudioPromptModeChoice,
} from '../utils/aiStudioPromptRouter';

export interface StudioPromptSubmission {
  prompt: string;
  choice: StudioPromptModeChoice;
  resolvedIntent: StudioPromptIntent;
}

interface StudioPromptBoxProps {
  language: AssistantLanguage;
  busy?: boolean;
  compact?: boolean;
  onSubmitPrompt: (payload: StudioPromptSubmission) => void;
}

interface SpeechRecognitionMinimal {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const StudioPromptBox: React.FC<StudioPromptBoxProps> = ({
  language,
  busy = false,
  compact = false,
  onSubmitPrompt,
}) => {
  const isBn = language === 'bn';
  const [prompt, setPrompt] = useState('');
  const [choice, setChoice] = useState<StudioPromptModeChoice>('auto');
  const [isListening, setIsListening] = useState(false);
  const recogRef = useRef<SpeechRecognitionMinimal | null>(null);

  const detectedPreview = prompt.trim()
    ? detectStudioPromptIntent(prompt, choice)
    : choice === 'auto'
      ? null
      : choice;

  const submitNow = (overridePrompt?: string) => {
    const clean = (overridePrompt ?? prompt).trim();
    if (!clean || busy) return;
    const resolvedIntent = detectStudioPromptIntent(clean, choice);
    onSubmitPrompt({
      prompt: clean,
      choice,
      resolvedIntent,
    });
    if (!overridePrompt) {
      setPrompt('');
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      recogRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor =
      (window as unknown as Record<string, new () => SpeechRecognitionMinimal>).SpeechRecognition ||
      (window as unknown as Record<string, new () => SpeechRecognitionMinimal>)
        .webkitSpeechRecognition;

    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = language === 'bn' ? 'bn-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0]?.transcript || '';
      }
      if (text.trim()) {
        setPrompt(text.trim());
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recogRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const modeOptions: Array<{
    id: StudioPromptModeChoice;
    labelBn: string;
    labelEn: string;
    icon: React.ReactNode;
  }> = [
    { id: 'auto', labelBn: 'Auto (যা বলবেন তাই)', labelEn: 'Auto', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'custom-ai', labelBn: 'নিজের AI বানান', labelEn: 'Build AI', icon: <Bot className="h-3.5 w-3.5" /> },
    { id: 'mobile-app', labelBn: 'অ্যাপ বানান', labelEn: 'App', icon: <Smartphone className="h-3.5 w-3.5" /> },
    { id: 'website', labelBn: 'ওয়েবসাইট', labelEn: 'Website', icon: <Globe className="h-3.5 w-3.5" /> },
    { id: 'code-program', labelBn: 'কোড ও প্রোগ্রাম', labelEn: 'Program', icon: <Terminal className="h-3.5 w-3.5" /> },
  ];

  const quickExamples = [
    {
      labelBn: 'একটা দোকানদার ও হিসাব AI বানাও',
      labelEn: 'Create a Shopkeeper AI assistant',
    },
    {
      labelBn: 'একটি আধুনিক ফলের দোকানের ওয়েবসাইট বানাও',
      labelEn: 'Build a modern fruit shop website',
    },
    {
      labelBn: 'একটি স্মার্ট ক্যালকুলেটর অ্যাপ বানাও',
      labelEn: 'Build a smart calculator app',
    },
    {
      labelBn: '১-১০০ মৌলিক সংখ্যার প্রোগ্রাম লিখে চালাও',
      labelEn: 'Write & run 1-100 prime numbers program',
    },
  ];

  return (
    <div
      data-testid="ai-studio-prompt-box"
      className={`rounded-3xl border border-cyan-400/35 bg-slate-950/92 shadow-[0_0_32px_rgba(34,211,238,0.12)] ${
        compact ? 'p-3.5 sm:p-4 space-y-3' : 'p-4 sm:p-5 space-y-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl border border-cyan-400/40 bg-cyan-500/15 flex items-center justify-center text-cyan-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-white">
              {isBn
                ? 'AI স্টুডিও প্রম্পট বক্স — যা লিখবেন সেটাই তৈরি হবে'
                : 'AI Studio Prompt Box — Build Anything You Describe'}
            </p>
            <p className="text-[11px] text-slate-400">
              {isBn
                ? 'নিজের AI, মোবাইল অ্যাপ, ওয়েবসাইট বা কোড প্রোগ্রাম যা চান এখানে মেসেজ লিখুন বা বলুন'
                : 'Write or speak a prompt to build a custom AI agent, app, website, or runnable program'}
            </p>
          </div>
        </div>

        {detectedPreview && (
          <span className="text-[11px] font-semibold text-emerald-300">
            {detectedPreview === 'custom-ai'
              ? isBn
                ? 'লক্ষ্য: নিজের Custom AI + APK'
                : 'Target: Custom AI + APK'
              : detectedPreview === 'website'
                ? isBn
                  ? 'লক্ষ্য: লাইভ ওয়েবসাইট'
                  : 'Target: Website'
                : detectedPreview === 'code-program'
                  ? isBn
                    ? 'লক্ষ্য: ডিভাইস প্রোগ্রাম রান'
                    : 'Target: Program Runner'
                  : isBn
                    ? 'লক্ষ্য: মোবাইল অ্যাপ + APK'
                    : 'Target: Mobile App + APK'}
          </span>
        )}
      </div>

      {/* Mode Selector Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {modeOptions.map((opt) => {
          const active = choice === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`prompt-box-mode-${opt.id}`}
              onClick={() => setChoice(opt.id)}
              className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'
              }`}
            >
              {opt.icon}
              <span>{isBn ? opt.labelBn : opt.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Message-box style Prompt Composer */}
      <div className="rounded-2xl border border-white/15 bg-slate-900/95 p-2.5 focus-within:border-cyan-400 transition-colors">
        <textarea
          rows={compact ? 2 : 3}
          data-testid="ai-studio-prompt-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitNow();
            }
          }}
          placeholder={
            isBn
              ? 'আপনার prompt লিখুন (যেমন: "আমার ব্যবসার জন্য একটা AI বানাও" বা "একটি রেস্টুরেন্ট ওয়েবসাইট তৈরি করো")...'
              : 'Describe what you want AI Studio to build for you...'
          }
          className="w-full bg-transparent px-2 py-1 text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            {quickExamples.slice(0, compact ? 2 : 4).map((ex) => (
              <button
                key={ex.labelEn}
                type="button"
                onClick={() => setPrompt(isBn ? ex.labelBn : ex.labelEn)}
                className="h-7 px-2.5 rounded-lg border border-white/10 bg-white/[0.04] text-[10px] text-slate-300 hover:text-white hover:border-cyan-400/40 whitespace-nowrap cursor-pointer"
              >
                {isBn ? ex.labelBn : ex.labelEn}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              aria-label={isListening ? 'Stop voice prompt' : 'Speak prompt'}
              onClick={handleToggleMic}
              className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                isListening
                  ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                  : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-cyan-300" />}
            </button>

            <button
              type="button"
              data-testid="ai-studio-prompt-submit"
              disabled={busy || !prompt.trim()}
              onClick={() => submitNow()}
              className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs font-bold text-slate-950 hover:opacity-95 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{busy ? (isBn ? 'তৈরি হচ্ছে...' : 'Building...') : isBn ? 'তৈরি করো' : 'Build Now'}</span>
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
