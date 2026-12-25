import React, { useState } from 'react';
import { Bot, Check, Copy, Cpu, ExternalLink, Link2, Monitor, Sliders, Youtube } from 'lucide-react';
import type {
  AppSettings,
  AssistantLanguage,
  DeviceStatus,
  GeminiModelId,
  ListeningMode,
  NeonTheme,
  ThinkingLevel,
  TtsModelId,
  YouTubeControlTab,
} from '../types/assistant';
import { UnifiedVoiceHub } from './UnifiedVoiceHub';
import type { UnifiedVoiceSpeakPayload } from '../utils/unifiedVoices';

interface SettingsPanelProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSpeakVoice?: (payload: UnifiedVoiceSpeakPayload) => void;
  device?: DeviceStatus;
  onUpdateDevice?: (patch: Partial<Pick<DeviceStatus, 'brightness' | 'systemVolume'>>) => void;
  onOpenYouTubeFullControl?: (tab?: YouTubeControlTab) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  onSpeakVoice,
  device,
  onUpdateDevice,
  onOpenYouTubeFullControl,
}) => {
  const isBn = settings.language === 'bn';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-dev-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app';
  const sharedUrl = origin.includes('ais-dev-')
    ? origin.replace('ais-dev-', 'ais-pre-')
    : origin;
  const wsProto = origin.startsWith('https://') ? 'wss://' : 'ws://';
  const wsHost = origin.replace(/^https?:\/\//, '');

  const urlEntries = [
    { id: 'build-ui', label: 'Build UI URL (Dev)', value: origin },
    { id: 'shared-ui', label: 'Shared App URL', value: sharedUrl },
    { id: 'api-chat', label: 'ASTRA 6.3 Chat API (POST)', value: `${origin}/api/gemini/chat` },
    { id: 'api-tts', label: 'Female Voice TTS API (POST)', value: `${origin}/api/gemini/tts` },
    { id: 'api-analyze', label: 'Vision / Video / Audio / Docs API (POST)', value: `${origin}/api/gemini/analyze` },
    { id: 'api-tool', label: 'Translate / Research API (POST)', value: `${origin}/api/gemini/tool` },
    { id: 'api-weather', label: 'Live GPS Weather API (GET)', value: `${origin}/api/live-weather` },
    { id: 'api-yt', label: 'YouTube Search API (POST)', value: `${origin}/api/youtube/search` },
    { id: 'ws-live', label: 'Live Voice WebSocket (WSS)', value: `${wsProto}${wsHost}/ws/live` },
  ];

  const handleCopyUrl = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            {isBn ? 'সেটিংস ও অতিরিক্ত কনফিগারেশন' : 'Settings & Additional Configuration'}
          </h2>
          <p className="text-xs text-slate-400">
            Realistic female voices powered by Gemini 3.8 Flash TTS, Main Automation &amp; YouTube Full Control
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 0. Unified Realistic Female Voices Hub */}
        <UnifiedVoiceHub
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onSpeakVoice={(payload) => {
            if (onSpeakVoice) onSpeakVoice(payload);
          }}
        />

        {/* 1. Gemini AI Configuration & Model Selection */}
        <section className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-blue-300" />
            <h3 className="text-base font-bold text-white">
              Gemini Engine &amp; Model Selection
            </h3>
          </div>

          <div>
            <label htmlFor="settings-model-select" className="block text-xs text-slate-300 mb-1">
              Active AI Engine Model
            </label>
            <select
              id="settings-model-select"
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as GeminiModelId })}
              className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
            >
              <option value="chatgpt-astra-6.3">
                ASTRA 6.3 · Flagship Intelligent AI (Gemini 4 Hydrogen)
              </option>
              <option value="gemini-4-hydrogen">
                Gemini 4 Hydrogen · Deep Intelligent Reasoning (Free Tier Best)
              </option>
              <option value="gemini-helium">
                Gemini 4 Flash · Helium (Balanced Smart &amp; Fast)
              </option>
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Ultra Fast)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-tts-model-select" className="block text-xs text-slate-300 mb-1">
              Voice TTS Model (Female Studio Engine)
            </label>
            <select
              id="settings-tts-model-select"
              data-testid="settings-tts-model-select"
              value={settings.ttsModel || 'gemini-3.8-flash-tts'}
              onChange={(e) => onUpdateSettings({ ttsModel: e.target.value as TtsModelId })}
              className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
            >
              <option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS (Ultra-Realistic Human)</option>
              <option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash Lite TTS (Fast)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-thinking-level" className="block text-xs text-slate-300 mb-1">
              Reasoning Depth
            </label>
            <select
              id="settings-thinking-level"
              value={settings.thinkingLevel}
              onChange={(e) =>
                onUpdateSettings({ thinkingLevel: e.target.value as ThinkingLevel })
              }
              className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
            >
              <option value="minimal">Minimal (Fastest)</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High (Deep Intelligent Analysis)</option>
            </select>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2.5 text-xs cursor-pointer">
            <span className="text-slate-200">Google Search Grounding</span>
            <input
              type="checkbox"
              checked={settings.webSearchEnabled}
              onChange={(e) => onUpdateSettings({ webSearchEnabled: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <p className="rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2.5 text-xs text-slate-300">
            Gemini API credentials are managed securely by the server environment via AI Studio Secrets.
          </p>
        </section>

        {/* 2. Main Automation & YouTube Full Control Settings */}
        <section
          data-testid="settings-youtube-automation"
          className="glass-panel rounded-3xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Youtube className="h-5 w-5 text-rose-400" />
              <h3 className="text-base font-bold text-white">
                {isBn
                  ? 'মেইন অটোমেশন ও ইউটিউব কন্ট্রোল'
                  : 'Main Automation & YouTube Control'}
              </h3>
            </div>
            <a
              href="https://www.youtube.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <ExternalLink className="h-3 w-3" />
              <span>{isBn ? 'মেইন ইউটিউব' : 'Main YouTube'}</span>
            </a>
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">
                {isBn ? 'আইকন হিডেন থাকলেও গান চলবে' : 'Continue Playing While Hidden to Icon'}
              </span>
              <input
                type="checkbox"
                checked={settings.youtubeBackgroundPlay !== false}
                onChange={(e) => onUpdateSettings({ youtubeBackgroundPlay: e.target.checked })}
                className="h-4 w-4 accent-rose-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">
                {isBn ? 'অটো-প্লে নেক্সট (তালিকার পরের গান)' : 'Auto-Play Next Song in Queue'}
              </span>
              <input
                type="checkbox"
                checked={settings.youtubeAutoPlayNext !== false}
                onChange={(e) => onUpdateSettings({ youtubeAutoPlayNext: e.target.checked })}
                className="h-4 w-4 accent-rose-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">
                {isBn
                  ? 'অ্যাসিস্ট্যান্ট কথা বললে ইউটিউব ভলিউম অটো কমবে'
                  : 'Auto-Duck Volume While Assistant Speaks'}
              </span>
              <input
                type="checkbox"
                checked={settings.youtubeAutoDuck !== false}
                onChange={(e) => onUpdateSettings({ youtubeAutoDuck: e.target.checked })}
                className="h-4 w-4 accent-rose-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">
                {isBn ? 'আইকনের পাশে মেইন ইউটিউব ব্যাজ দেখাও' : 'Show Main YouTube Quick Link Badge'}
              </span>
              <input
                type="checkbox"
                checked={settings.youtubeShowMainBadge !== false}
                onChange={(e) => onUpdateSettings({ youtubeShowMainBadge: e.target.checked })}
                className="h-4 w-4 accent-rose-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] text-slate-300">
              <span>{isBn ? 'ভলিউম স্টেপ' : 'Volume Step'}</span>
              <select
                value={settings.youtubeVolumeStep || 15}
                onChange={(e) => onUpdateSettings({ youtubeVolumeStep: Number(e.target.value) })}
                className="h-10 rounded-xl border border-white/15 bg-slate-950/80 px-2 text-xs text-white"
              >
                <option value={5}>5%</option>
                <option value={10}>10%</option>
                <option value={15}>15%</option>
                <option value={20}>20%</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300">
              <span>{isBn ? 'স্ক্রল স্পিড' : 'Scroll Step'}</span>
              <select
                value={settings.youtubeScrollStep || 260}
                onChange={(e) => onUpdateSettings({ youtubeScrollStep: Number(e.target.value) })}
                className="h-10 rounded-xl border border-white/15 bg-slate-950/80 px-2 text-xs text-white"
              >
                <option value={160}>160px</option>
                <option value={260}>260px</option>
                <option value={420}>420px</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-slate-300">
              <span>{isBn ? 'অটো হাইড' : 'Auto-Hide'}</span>
              <select
                value={settings.youtubeAutoHideSec || 0}
                onChange={(e) => onUpdateSettings({ youtubeAutoHideSec: Number(e.target.value) })}
                className="h-10 rounded-xl border border-white/15 bg-slate-950/80 px-2 text-xs text-white"
              >
                <option value={0}>{isBn ? 'বন্ধ' : 'Off'}</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
                <option value={20}>20s</option>
              </select>
            </label>
          </div>

          {onOpenYouTubeFullControl && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                data-testid="settings-open-youtube-full-control"
                onClick={() => onOpenYouTubeFullControl('player')}
                className="flex-1 min-h-[40px] rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 text-xs font-semibold text-white hover:bg-rose-500/30 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Monitor className="h-3.5 w-3.5 text-rose-300" />
                <span>{isBn ? 'ফুল কন্ট্রোল স্ক্রিন' : 'YouTube Full Control'}</span>
              </button>
              <button
                type="button"
                data-testid="settings-open-youtube-automation"
                onClick={() => onOpenYouTubeFullControl('automation')}
                className="flex-1 min-h-[40px] rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5 text-cyan-300" />
                <span>{isBn ? 'মেইন অটোমেশন' : 'Main Automation'}</span>
              </button>
            </div>
          )}
        </section>

        {/* 3. Additional App, Audio & Screen Settings */}
        <section
          data-testid="settings-additional-general"
          className="glass-panel rounded-3xl p-5 space-y-4 lg:col-span-2"
        >
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-violet-300" />
            <h3 className="text-base font-bold text-white">
              {isBn
                ? 'অতিরিক্ত অ্যাপ, ভয়েস ও ডিসপ্লে সেটিংস'
                : 'Additional Voice, Mic & Display Settings'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span>{isBn ? 'ভাষা (Language)' : 'Assistant Language'}</span>
              <select
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as AssistantLanguage })
                }
                className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
              >
                <option value="bn">বাংলা (Bengali)</option>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span>{isBn ? 'লিসেনিং মোড' : 'Listening Mode'}</span>
              <select
                value={settings.listeningMode}
                onChange={(e) =>
                  onUpdateSettings({ listeningMode: e.target.value as ListeningMode })
                }
                className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
              >
                <option value="tap">{isBn ? 'ট্যাপ করে বলুন' : 'Tap to Talk'}</option>
                <option value="continuous">{isBn ? 'নিরবচ্ছিন্ন (Continuous)' : 'Continuous Hands-Free'}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span>{isBn ? 'থিম (Theme)' : 'Visual Theme'}</span>
              <select
                value={settings.theme}
                onChange={(e) => onUpdateSettings({ theme: e.target.value as NeonTheme })}
                className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
              >
                <option value="cyber-cyan">Cyber Cyan</option>
                <option value="violet-pulse">Violet Pulse</option>
                <option value="aurora-cobalt">Aurora Cobalt</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span>{isBn ? `কথার গতি: ${settings.speechRate.toFixed(2)}x` : `Speech Rate: ${settings.speechRate.toFixed(2)}x`}</span>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.speechRate}
                onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
                className="mt-2 accent-violet-400 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">Wake Word (&quot;Hey Master&quot;)</span>
              <input
                type="checkbox"
                checked={settings.wakeWordEnabled}
                onChange={(e) => onUpdateSettings({ wakeWordEnabled: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">Speaker Echo Guard</span>
              <input
                type="checkbox"
                checked={settings.speakerGuardEnabled}
                onChange={(e) => onUpdateSettings({ speakerGuardEnabled: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">Noise Suppression</span>
              <input
                type="checkbox"
                checked={settings.noiseSuppression}
                onChange={(e) => onUpdateSettings({ noiseSuppression: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/45 px-3 py-2.5 text-xs cursor-pointer">
              <span className="text-slate-200">Long-Term Memory</span>
              <input
                type="checkbox"
                checked={settings.longTermMemoryConsent}
                onChange={(e) => onUpdateSettings({ longTermMemoryConsent: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          </div>

          {device && onUpdateDevice && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-white/10">
              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>
                  {isBn
                    ? `অ্যাসিস্ট্যান্ট ও সিস্টেম ভলিউম: ${device.systemVolume}%`
                    : `System Voice Volume: ${device.systemVolume}%`}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={device.systemVolume}
                  onChange={(e) => onUpdateDevice({ systemVolume: Number(e.target.value) })}
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>
                  {isBn
                    ? `স্ক্রিন ব্রাইটনেস: ${device.brightness}%`
                    : `Screen Brightness: ${device.brightness}%`}
                </span>
                <input
                  type="range"
                  min={35}
                  max={100}
                  value={device.brightness}
                  onChange={(e) => onUpdateDevice({ brightness: Number(e.target.value) })}
                  className="accent-amber-400 cursor-pointer"
                />
              </label>
            </div>
          )}
        </section>

        {/* 4. Build UI URLs & API Endpoints */}
        <section
          data-testid="settings-api-urls"
          className="glass-panel rounded-3xl p-5 space-y-3 lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Link2 className="h-5 w-5 text-cyan-300" />
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBn ? 'বিল্ড UI URL ও API এন্ডপয়েন্ট' : 'Build UI URL & API Endpoints'}
                </h3>
                <p className="text-xs text-slate-400">
                  Direct application URLs and server routes for APK packaging and external integrations
                </p>
              </div>
            </div>
            <a
              href={sharedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Shared UI</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {urlEntries.map((item) => {
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-300">{item.label}</p>
                    <p className="text-xs font-mono text-cyan-200 truncate">{item.value}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(item.id, item.value)}
                    aria-label={`Copy ${item.label}`}
                    className="h-8 w-8 shrink-0 rounded-lg border border-white/15 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/15 cursor-pointer"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
