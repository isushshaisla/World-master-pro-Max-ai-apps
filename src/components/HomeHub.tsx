import React, { useState } from 'react';
import { Power, Sparkles } from 'lucide-react';
import type { AppScreen, AppSettings, AssistantPersona } from '../types/assistant';
import type { OrbState } from '../utils/voiceOrbLogic';
import type { LiveVoiceStatus } from '../utils/liveAudio';
import { playDigitalTapChime } from '../utils/tapChime';
import {
  OWNER_NAME_STORAGE_KEY,
  getLetterAccentColor,
  splitNameGraphemes,
} from '../utils/nameWriterLogic';
import { EarthGlobeCanvas, type ExternalGlobeCommand } from './EarthGlobeCanvas';
import { ASSISTANT_PERSONAS, getLanguageConfig } from '../utils/assistantLogic';
import {
  FuturisticMicButton,
  MIC_DESIGNS,
  resolveMicDesign,
} from '../promax_v2';
import {
  buildPersonaSelectionPatch,
  type UnifiedVoiceSpeakPayload,
} from '../utils/unifiedVoices';
import { StudioPromptBox, type StudioPromptSubmission } from './StudioPromptBox';

interface HomeHubProps {
  orbState: OrbState;
  amplitude: number;
  settings: AppSettings;
  markedLocationIds: string[];
  isListening: boolean;
  isSpeaking: boolean;
  isThinking?: boolean;
  liveVoiceStatus: LiveVoiceStatus;
  liveMicActive: boolean;
  errorMsg: string | null;
  speechSupported: boolean;
  onToggleMark: (locationId: string) => void;
  onClearMarks: () => void;
  onToggleMic: () => void;
  onToggleLiveVoice: () => void;
  onStopSpeaking: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenProfilesModal: () => void;
  onSpeakText?: (text: string) => void;
  onSpeakVoice?: (payload: UnifiedVoiceSpeakPayload) => void;
  onNavigate?: (screen: AppScreen) => void;
  onSubmitStudioPrompt?: (submission: StudioPromptSubmission) => void;
  latestUserText?: string;
  externalGlobeCommand?: ExternalGlobeCommand | null;
  onExternalCommandHandled?: () => void;
}

export const HomeHub: React.FC<HomeHubProps> = ({
  orbState,
  amplitude,
  settings,
  markedLocationIds,
  isListening,
  isSpeaking,
  isThinking = false,
  liveVoiceStatus,
  liveMicActive,
  errorMsg,
  speechSupported,
  onToggleMark,
  onClearMarks,
  onToggleMic,
  onToggleLiveVoice,
  onStopSpeaking,
  onUpdateSettings,
  onOpenProfilesModal,
  onSpeakText,
  onSpeakVoice,
  onNavigate,
  onSubmitStudioPrompt,
  latestUserText = '',
  externalGlobeCommand,
  onExternalCommandHandled,
}) => {
  const langConfig = getLanguageConfig(settings.language);
  const activePersonaId = settings.assistantPersona || 'genius';
  const activeMicDesign = resolveMicDesign(settings.micDesignId);

  const [ownerName] = useState<string>(() => {
    try {
      return window.localStorage.getItem(OWNER_NAME_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const fullNameText = ownerName.trim() || 'আপনার পুরো নাম';
  const fullNameGraphemes = splitNameGraphemes(fullNameText);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-4 sm:px-6 lg:py-6">
      <section className="flex flex-col gap-4">
        <EarthGlobeCanvas
          markedLocationIds={markedLocationIds}
          language={settings.language}
          orbState={orbState}
          amplitude={amplitude}
          onToggleMark={onToggleMark}
          onClearMarks={onClearMarks}
          onSpeakText={onSpeakText}
          externalGlobeCommand={externalGlobeCommand}
          onExternalCommandHandled={onExternalCommandHandled}
        />

        {/* Assistant Persona Selector Bar */}
        <div className="glass-panel rounded-3xl p-3 sm:p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-200">অ্যাসিস্ট্যান্ট পারসোনা নির্বাচন (Select Persona)</span>
            <span className="text-[10px] text-cyan-400 font-mono uppercase">
              {ASSISTANT_PERSONAS[activePersonaId]?.title}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.values(ASSISTANT_PERSONAS) as Array<{ id: AssistantPersona; title: string; subtitle: string; emoji: string }>).map((p) => {
              const isSelected = activePersonaId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const patch = buildPersonaSelectionPatch(p.id);
                    onUpdateSettings(patch);
                  }}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/25 to-blue-600/30 text-white shadow-[0_0_20px_rgba(34,211,238,0.3)] scale-[1.02]'
                      : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span className="text-xl mb-1">{p.emoji}</span>
                  <span className="text-xs font-bold text-center leading-tight">{p.title}</span>
                  <span className="text-[10px] text-slate-400 text-center mt-0.5 truncate w-full">{p.subtitle}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-1 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-300">
              বাঙালি নারী ভয়েস প্রোফাইল (৪০টি উপলব্ধ):
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenProfilesModal}
                className="min-h-[34px] rounded-xl bg-gradient-to-r from-cyan-500/30 to-purple-500/30 border border-cyan-400/40 px-3 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer transition-all"
              >
                ✨ ৪০টি প্রফাইল দেখুন ও সিলেক্ট করুন
              </button>
              {onNavigate && (
                <>
                  <button
                    type="button"
                    data-testid="home-open-ai-studio"
                    onClick={() => onNavigate('ai-studio')}
                    className="min-h-[34px] rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer transition-all"
                  >
                    💻 কোড, অ্যাপ, সাইট ও AI
                  </button>
                  <button
                    type="button"
                    data-testid="home-open-all-voices-settings"
                    onClick={() => onNavigate('settings')}
                    className="min-h-[34px] rounded-xl border border-pink-400/40 bg-pink-500/15 px-3 text-xs font-semibold text-pink-100 hover:bg-pink-500/25 cursor-pointer transition-all"
                  >
                    সকল ভয়েস (সেটিংস)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Voice Control Deck */}
        <div className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-3">
          {/* Colorful Reactive Microphone Design */}
          <div className="relative flex flex-col items-center justify-center py-1 gap-2 w-full">
            <FuturisticMicButton
              designId={activeMicDesign.id}
              isListening={isListening}
              isSpeaking={isSpeaking}
              isThinking={isThinking}
              amplitude={amplitude}
              size="lg"
              dataTestId="primary-mic-button"
              onClick={isSpeaking ? onStopSpeaking : onToggleMic}
              ariaLabel={
                isSpeaking
                  ? 'Stop AI speaking'
                  : isListening
                    ? 'Stop microphone listening'
                    : 'Start voice assistant microphone'
              }
            />
            <span className="text-[11px] text-slate-400">
              {activeMicDesign.name}
              <span aria-hidden="true" className="mx-1.5">·</span>
              {activeMicDesign.shapeLabel}
            </span>
            {/* Quick Colorful Mic Design Switcher Dots */}
            <div className="flex items-center justify-center gap-2 pt-0.5" role="group" aria-label="Mic designs">
              {MIC_DESIGNS.map((d) => {
                const selected = d.id === activeMicDesign.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`mic-style-dot-${d.id}`}
                    title={`${d.name} (${d.shapeLabel})`}
                    aria-label={`Select ${d.name} mic design`}
                    aria-pressed={selected}
                    onClick={() => onUpdateSettings({ micDesignId: d.id })}
                    className={`h-4 w-4 rounded-full border transition-all cursor-pointer ${
                      selected
                        ? 'scale-125 border-white shadow-[0_0_12px_rgba(255,255,255,0.65)]'
                        : 'border-white/25 opacity-65 hover:opacity-100 hover:scale-110'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${d.accentHex}, ${d.secondaryHex})`,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-col items-center gap-2.5 text-xs text-slate-300 w-full max-w-md">
            <div className="flex items-center gap-2">
              <span>{langConfig.nativeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Realistic Female Voice</span>
              {liveVoiceStatus === 'live' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-medium">
                    {liveMicActive ? 'Gemini Live Mic' : 'Gemini Live Active'}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              data-testid="live-voice-button"
              data-live-status={liveVoiceStatus}
              aria-label={
                liveVoiceStatus === 'live'
                  ? `End Live Voice (${fullNameText})`
                  : `Start Live Voice (${fullNameText})`
              }
              onClick={() => {
                playDigitalTapChime(liveVoiceStatus === 'live' ? 'end' : 'start');
                onToggleLiveVoice();
              }}
              className={`group relative overflow-hidden w-full min-h-[60px] flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2 text-sm font-bold tracking-wide transition-all duration-300 cursor-pointer active:scale-[0.98] ${
                liveVoiceStatus === 'live'
                  ? 'border-rose-400/80 bg-gradient-to-r from-[#24071a] via-[#1b0b2e] to-[#2b091c] text-rose-50 shadow-[0_0_30px_rgba(244,63,94,0.45),inset_0_0_18px_rgba(244,114,182,0.22)]'
                  : liveVoiceStatus === 'connecting'
                    ? 'border-amber-400/80 bg-gradient-to-r from-[#241604] via-[#1e1222] to-[#241604] text-amber-50 shadow-[0_0_26px_rgba(251,191,36,0.38)]'
                    : 'border-cyan-400/75 bg-gradient-to-r from-[#051829] via-[#140d33] to-[#0a1d36] text-white hover:border-pink-300/85 shadow-[0_0_30px_rgba(34,211,238,0.32),inset_0_0_20px_rgba(167,139,250,0.2)]'
              }`}
            >
              {/* Animated holographic shimmer sweep */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/14 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              />

              {/* Left Main Digital Hexagonal Icon */}
              <span
                aria-hidden="true"
                className={`relative shrink-0 flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-sm transition-transform duration-200 group-hover:scale-105 ${
                  liveVoiceStatus === 'live'
                    ? 'border-rose-300/75 bg-rose-500/25 shadow-[0_0_18px_rgba(244,63,94,0.65)]'
                    : liveVoiceStatus === 'connecting'
                      ? 'border-amber-300/75 bg-amber-500/25 shadow-[0_0_16px_rgba(251,191,36,0.6)]'
                      : 'border-cyan-300/75 bg-gradient-to-br from-cyan-500/25 to-violet-500/30 shadow-[0_0_18px_rgba(34,211,238,0.58)]'
                }`}
              >
                <svg
                  viewBox="0 0 36 36"
                  className={`h-6 w-6 ${liveVoiceStatus === 'connecting' ? 'animate-pulse' : ''}`}
                  fill="none"
                >
                  <defs>
                    <linearGradient id="digitalLiveGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                      <stop
                        offset="0%"
                        stopColor={
                          liveVoiceStatus === 'live'
                            ? '#fda4af'
                            : liveVoiceStatus === 'connecting'
                              ? '#fde68a'
                              : '#22d3ee'
                        }
                      />
                      <stop
                        offset="50%"
                        stopColor={
                          liveVoiceStatus === 'live'
                            ? '#f472b6'
                            : liveVoiceStatus === 'connecting'
                              ? '#fbbf24'
                              : '#a78bfa'
                        }
                      />
                      <stop
                        offset="100%"
                        stopColor={
                          liveVoiceStatus === 'live'
                            ? '#fb923c'
                            : liveVoiceStatus === 'connecting'
                              ? '#f97316'
                              : '#f472b6'
                        }
                      />
                    </linearGradient>
                  </defs>
                  {/* Jewel-like glowing hexagonal digital prism */}
                  <polygon
                    points="18,2 32,10 32,26 18,34 4,26 4,10"
                    stroke="url(#digitalLiveGrad)"
                    strokeWidth="2"
                    fill="url(#digitalLiveGrad)"
                    fillOpacity="0.22"
                  />
                  {/* Inner digital circuit ring */}
                  <circle
                    cx="18"
                    cy="18"
                    r="10.5"
                    stroke="url(#digitalLiveGrad)"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                    opacity="0.85"
                  />
                  {/* Digital equalizer bars */}
                  <rect x="11" y="15" width="2.4" height="6" rx="1.2" fill="url(#digitalLiveGrad)" />
                  <rect x="15" y="10.5" width="2.4" height="15" rx="1.2" fill="#ffffff" />
                  <rect x="19" y="12.5" width="2.4" height="11" rx="1.2" fill="url(#digitalLiveGrad)" />
                  <rect x="23" y="15" width="2.4" height="6" rx="1.2" fill="#fde047" />
                  {/* Sparkling corner nodes */}
                  <circle cx="18" cy="2" r="2" fill="#ffffff" />
                  <circle cx="32" cy="10" r="1.4" fill="#67e8f9" />
                  <circle cx="4" cy="26" r="1.4" fill="#f472b6" />
                </svg>
              </span>

              {/* Center: ONLY the User's FULL NAME in colorful dancing kinetic letters */}
              <span className="relative flex-1 min-w-0 flex flex-wrap items-center justify-center leading-snug text-center text-[15px] sm:text-base font-extrabold tracking-wide whitespace-normal break-words">
                {fullNameGraphemes.map((g, idx) => (
                  <span
                    key={`${idx}-${g}`}
                    className="inline-block animate-letter-dance"
                    style={{
                      color: getLetterAccentColor(idx),
                      textShadow: `0 0 12px ${getLetterAccentColor(idx)}aa`,
                      animationDelay: `${idx * 85}ms`,
                    }}
                  >
                    {g === ' ' ? '\u00A0' : g}
                  </span>
                ))}
              </span>

              {/* Right Decorated Small Digital Status Icon Badge */}
              <span
                aria-hidden="true"
                className={`relative shrink-0 flex h-8 w-8 items-center justify-center rounded-xl border transition-all duration-300 ${
                  liveVoiceStatus === 'live'
                    ? 'border-rose-300/75 bg-gradient-to-br from-rose-500/35 to-amber-500/25 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.65)]'
                    : liveVoiceStatus === 'connecting'
                      ? 'border-amber-300/70 bg-amber-500/25 text-amber-100 animate-spin-slow'
                      : 'border-violet-300/65 bg-gradient-to-br from-violet-500/30 via-fuchsia-500/25 to-cyan-500/25 text-cyan-100 shadow-[0_0_14px_rgba(167,139,250,0.55)] group-hover:rotate-12'
                }`}
              >
                {liveVoiceStatus === 'live' ? (
                  <Power className="h-4 w-4 text-rose-100" />
                ) : (
                  <Sparkles className="h-4 w-4 text-amber-200" />
                )}
              </span>
            </button>
          </div>

          {errorMsg && (
            <p className="text-center text-xs text-rose-300">{errorMsg}</p>
          )}

          {!speechSupported && liveVoiceStatus === 'idle' && (
            <p className="text-center text-xs text-slate-400">
              Use Start Live Voice for real-time Gemini audio, or switch to Chat in the menu.
            </p>
          )}
        </div>

        {/* Direct AI Studio Prompt Message Box right on Home */}
        {onSubmitStudioPrompt && (
          <StudioPromptBox
            language={settings.language}
            compact
            onSubmitPrompt={onSubmitStudioPrompt}
          />
        )}
      </section>
    </div>
  );
};
