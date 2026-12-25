import React, { useMemo, useState } from 'react';
import {
  AudioWaveform,
  Brain,
  Briefcase,
  Check,
  Cpu,
  Crown,
  Feather,
  Flame,
  Globe2,
  Heart,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  UserRound,
  Volume2,
} from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import type { FemaleProfile } from '../data/femaleProfiles';
import {
  EMOTION_MOODS,
  EMOTION_SOUL_ASSISTANT,
  INFO_INDIA_ASSISTANT,
  PREMIUM_MANAGER_ASSISTANT,
  PREMIUM_SIGNATURE_ASSISTANT,
  VIRTUAL_VOICE_ASSISTANT,
  applyCharacterSelectionPatch,
  buildCharacterIntroText,
  getEmotionMoodById,
} from '../voice_universe/roster';
import { CharacterLogo } from '../voice_universe/CharacterLogo';
import {
  buildUnifiedVoiceCatalog,
  getActiveVoiceKey,
  selectUnifiedVoice,
  type UnifiedVoiceEntry,
  type UnifiedVoiceSource,
  type UnifiedVoiceSpeakPayload,
} from '../utils/unifiedVoices';

interface UnifiedVoiceHubProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSpeakVoice: (payload: UnifiedVoiceSpeakPayload) => void;
}

const FEMALE_SUBTABS: Array<{ id: UnifiedVoiceSource; labelBn: string; labelEn: string }> = [
  { id: 'premium', labelBn: 'প্রিমিয়াম ও ইন্ডিয়া (১৪)', labelEn: 'Premium & India (14)' },
  { id: 'india-voices', labelBn: '৬টি নারী কণ্ঠ', labelEn: '6 Female Voices' },
  { id: 'new-bn-27', labelBn: 'নতুন ২৭টি বাংলা', labelEn: 'New 27 BN' },
  { id: 'new-female', labelBn: 'নতুন ১৫টি', labelEn: 'New 15' },
  { id: 'classic-female', labelBn: 'ক্লাসিক ১০টি', labelEn: 'Classic 10' },
  { id: 'emotion', labelBn: 'ইমোশন', labelEn: 'Emotions' },
  { id: 'profile-female', labelBn: 'প্রোফাইল ৪০টি', labelEn: 'Profiles 40' },
];

function renderDigitalProfileBadge(category: FemaleProfile['category'], isSelected: boolean) {
  const styles: Record<
    FemaleProfile['category'],
    { bg: string; border: string; icon: React.ReactNode }
  > = {
    বুদ্ধিমত্তা: { bg: 'from-cyan-500/25 to-blue-600/25', border: 'border-cyan-400/50', icon: <Brain className="h-4.5 w-4.5 text-cyan-200" /> },
    রাগী: { bg: 'from-rose-500/25 to-orange-600/25', border: 'border-rose-400/55', icon: <Flame className="h-4.5 w-4.5 text-rose-200" /> },
    'হট মেজাজি': { bg: 'from-fuchsia-500/25 to-pink-600/25', border: 'border-fuchsia-400/55', icon: <Sparkles className="h-4.5 w-4.5 text-fuchsia-200" /> },
    গ্রামীণ: { bg: 'from-emerald-500/25 to-lime-600/20', border: 'border-emerald-400/50', icon: <Sprout className="h-4.5 w-4.5 text-emerald-200" /> },
    প্রফেশনাল: { bg: 'from-sky-500/25 to-indigo-600/25', border: 'border-sky-400/50', icon: <Briefcase className="h-4.5 w-4.5 text-sky-200" /> },
    রোমান্টিক: { bg: 'from-pink-500/28 to-rose-600/25', border: 'border-pink-400/55', icon: <Heart className="h-4.5 w-4.5 text-pink-200" /> },
    কবিসুলভ: { bg: 'from-violet-500/25 to-purple-600/25', border: 'border-violet-400/55', icon: <Feather className="h-4.5 w-4.5 text-violet-200" /> },
    'টেক-সেভি': { bg: 'from-teal-500/25 to-cyan-600/25', border: 'border-teal-400/55', icon: <Cpu className="h-4.5 w-4.5 text-teal-200" /> },
  };
  const cfg = styles[category] ?? styles['বুদ্ধিমত্তা'];
  return (
    <span
      className={`h-10 w-10 rounded-xl border bg-gradient-to-br ${cfg.bg} ${cfg.border} flex items-center justify-center shrink-0 transition-transform ${
        isSelected ? 'scale-105 shadow-[0_0_12px_rgba(34,211,238,0.45)]' : ''
      }`}
    >
      {cfg.icon}
    </span>
  );
}

export const UnifiedVoiceHub: React.FC<UnifiedVoiceHubProps> = ({
  settings,
  onUpdateSettings,
  onSpeakVoice,
}) => {
  const catalog = useMemo(() => buildUnifiedVoiceCatalog(), []);
  const activeKey = getActiveVoiceKey(settings);

  const [femaleSubTab, setFemaleSubTab] = useState<UnifiedVoiceSource>('premium');
  const [query, setQuery] = useState('');

  const activeMood = getEmotionMoodById(settings.emotionMoodId);
  const isBn = settings.language === 'bn';

  const currentSource: UnifiedVoiceSource = femaleSubTab;

  const signatureEntry = useMemo(
    () => catalog.female.find((entry) => entry.id === PREMIUM_SIGNATURE_ASSISTANT.id),
    [catalog]
  );

  const managerEntry = useMemo(
    () => catalog.female.find((entry) => entry.id === PREMIUM_MANAGER_ASSISTANT.id),
    [catalog]
  );

  const infoIndiaEntry = useMemo(
    () => catalog.female.find((entry) => entry.id === INFO_INDIA_ASSISTANT.id),
    [catalog]
  );

  const virtualEntry = useMemo(
    () => catalog.female.find((entry) => entry.id === VIRTUAL_VOICE_ASSISTANT.id),
    [catalog]
  );

  const featuredIds = useMemo(
    () =>
      new Set([
        PREMIUM_SIGNATURE_ASSISTANT.id,
        PREMIUM_MANAGER_ASSISTANT.id,
        INFO_INDIA_ASSISTANT.id,
        VIRTUAL_VOICE_ASSISTANT.id,
      ]),
    []
  );

  const filteredEntries = useMemo(() => {
    const list = catalog.female;
    const q = query.trim().toLowerCase();
    return list.filter((entry) => {
      if (entry.source === 'az-female') return false;
      if (!q && currentSource === 'premium' && featuredIds.has(entry.id)) {
        return false;
      }
      if (!q && entry.source !== currentSource) return false;
      if (!q) return true;
      return (
        entry.nameBn.toLowerCase().includes(q) ||
        entry.nameEn.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.badge.toLowerCase().includes(q) ||
        entry.voiceId.toLowerCase().includes(q)
      );
    });
  }, [catalog, currentSource, featuredIds, query]);

  const handleSelectEntry = (entry: UnifiedVoiceEntry) => {
    const { patch } = selectUnifiedVoice(entry, settings.language, settings.emotionMoodId);
    onUpdateSettings(patch);
  };

  const handleSelectEmotionMood = (moodId: string) => {
    const mood = getEmotionMoodById(moodId);
    onUpdateSettings({
      ...applyCharacterSelectionPatch(EMOTION_SOUL_ASSISTANT, mood.id),
      voiceGender: 'female',
      emotionMoodId: mood.id,
    });
  };

  const handlePreviewEmotionMood = (moodId: string) => {
    const mood = getEmotionMoodById(moodId);
    onUpdateSettings({
      ...applyCharacterSelectionPatch(EMOTION_SOUL_ASSISTANT, mood.id),
      voiceGender: 'female',
      emotionMoodId: mood.id,
    });
    onSpeakVoice({
      text: buildCharacterIntroText(EMOTION_SOUL_ASSISTANT, settings.language, mood.id),
      voiceId: EMOTION_SOUL_ASSISTANT.voiceId,
      speechRate: mood.speechRate,
      pitch: mood.pitch,
      style: mood.ttsStyle,
    });
  };

  return (
    <section
      aria-label="Unified All Voices Studio"
      data-testid="unified-voice-hub"
      className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4 lg:col-span-2"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-300 shrink-0" />
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
              {isBn
                ? 'প্রিমিয়াম ও সকল নারী ভয়েস স্টুডিও'
                : 'Premium & Realistic Female Voices Studio'}
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {isBn
              ? 'দৃঢ় ও অপূর্ব সুরেলা প্রিমিয়াম ভয়েস সিলেক্ট করুন — নির্বাচন করার সময় কোনো শব্দ হবে না'
              : 'Select a commanding, melodious premium female voice silently — no audio plays on selection'}
          </p>
        </div>
        <div
          data-testid="uv-tab-female"
          className="inline-flex items-center gap-2 rounded-2xl border border-pink-400/55 bg-gradient-to-r from-pink-500/20 to-purple-500/20 px-3 py-1.5 text-xs font-bold text-pink-100 shrink-0"
        >
          <UserRound className="h-3.5 w-3.5 text-pink-300 shrink-0" />
          <span>{isBn ? 'নারী ভয়েস' : 'Female Voices'}</span>
          <span className="rounded-lg bg-black/30 px-2 py-0.5 text-[11px] font-mono text-pink-200">
            {catalog.female.filter((v) => v.source !== 'az-female').length}
          </span>
        </div>
      </div>

      {/* Category Sub-Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Voice subcategories"
          className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-1 overflow-x-auto max-w-full"
        >
          {FEMALE_SUBTABS.map((tab) => {
            const isActive = currentSource === tab.id && !query.trim();
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`uv-subtab-${tab.id}`}
                onClick={() => {
                  setQuery('');
                  setFemaleSubTab(tab.id);
                }}
                className={`min-h-[36px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? tab.id === 'premium'
                      ? 'bg-gradient-to-r from-amber-500/30 to-pink-500/30 text-amber-100 border border-amber-400/40'
                      : 'bg-pink-500/25 text-pink-100'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.id === 'emotion' && <Heart className="h-3.5 w-3.5 text-pink-300" />}
                {tab.id === 'premium' && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                {tab.id === 'india-voices' && <Sparkles className="h-3.5 w-3.5 text-emerald-300" />}
                {isBn ? tab.labelBn : tab.labelEn}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? 'নারী ভয়েস খুঁজুন...'
                : 'Search female voices...'
            }
            className="w-full min-h-[38px] rounded-xl border border-white/12 bg-slate-950/75 pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Signature Flagship Premium Voice Assistant Spotlight */}
      {currentSource === 'premium' && !query.trim() && (signatureEntry || managerEntry || infoIndiaEntry || virtualEntry) && (
        <div className="space-y-2.5">
          {signatureEntry && (
            <button
              type="button"
              data-testid={`uv-voice-${signatureEntry.id}`}
              onClick={() => handleSelectEntry(signatureEntry)}
              className={`group relative overflow-hidden w-full rounded-2xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                activeKey === signatureEntry.key
                  ? 'border-amber-300/85 bg-gradient-to-r from-amber-500/25 via-rose-500/20 to-purple-500/25 shadow-[0_0_28px_rgba(251,191,36,0.3)]'
                  : 'border-amber-400/45 bg-gradient-to-r from-amber-500/12 via-slate-950/90 to-pink-500/14 hover:border-amber-300/75 hover:shadow-[0_0_24px_rgba(251,191,36,0.2)]'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              />
              <div className="relative flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <CharacterLogo
                    logo={PREMIUM_SIGNATURE_ASSISTANT.logo}
                    size="lg"
                    active={activeKey === signatureEntry.key}
                    seedId={`uv-${PREMIUM_SIGNATURE_ASSISTANT.id}`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Crown className="h-4 w-4 text-amber-300 shrink-0" />
                      <h4 className="text-sm sm:text-base font-extrabold text-amber-50 truncate">
                        {isBn ? signatureEntry.nameBn : signatureEntry.nameEn}
                      </h4>
                      <span className="rounded-lg border border-amber-300/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 whitespace-nowrap">
                        {isBn ? 'সিগনেচার প্রিমিয়াম' : 'Signature Premium'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200/90 mt-0.5 line-clamp-1">
                      {signatureEntry.subtitle}
                    </p>
                    <p className="text-[10px] text-amber-200/75 font-mono mt-0.5">
                      {signatureEntry.voiceId} · Gemini 3.8 Flash TTS
                    </p>
                  </div>
                </div>
                <span
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                    activeKey === signatureEntry.key
                      ? 'border-amber-200/80 bg-amber-400/25 text-amber-100'
                      : 'border-amber-300/35 bg-white/5 text-amber-200/80 group-hover:text-amber-100'
                  }`}
                >
                  {activeKey === signatureEntry.key ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </span>
              </div>
            </button>
          )}

          {/* Clean spotlight cards for Premium Manager AI, New Info India Pro & Virtual Voice Assistant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {managerEntry && (
              <button
                type="button"
                data-testid={`uv-voice-${managerEntry.id}`}
                onClick={() => handleSelectEntry(managerEntry)}
                className={`group relative overflow-hidden w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  activeKey === managerEntry.key
                    ? 'border-sky-300/85 bg-gradient-to-br from-sky-500/24 via-indigo-500/20 to-amber-500/18 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
                    : 'border-sky-400/40 bg-gradient-to-br from-sky-500/12 via-slate-950/90 to-indigo-500/14 hover:border-sky-300/70'
                }`}
              >
                <div className="relative flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CharacterLogo
                      logo={PREMIUM_MANAGER_ASSISTANT.logo}
                      size="md"
                      active={activeKey === managerEntry.key}
                      seedId={`uv-${PREMIUM_MANAGER_ASSISTANT.id}`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                        <h4 className="text-xs sm:text-sm font-extrabold text-sky-50 truncate">
                          {isBn ? managerEntry.nameBn : managerEntry.nameEn}
                        </h4>
                        <span className="rounded-md border border-sky-300/45 bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-100 whitespace-nowrap">
                          {isBn ? 'ম্যানেজার AI' : 'Manager AI'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                        {managerEntry.subtitle}
                      </p>
                      <p className="text-[10px] text-sky-200/75 font-mono mt-0.5">
                        {managerEntry.voiceId} · High Reasoning
                      </p>
                    </div>
                  </div>
                  <span
                    className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${
                      activeKey === managerEntry.key
                        ? 'border-sky-200/80 bg-sky-400/25 text-sky-100'
                        : 'border-sky-300/30 bg-white/5 text-sky-200/80'
                    }`}
                  >
                    {activeKey === managerEntry.key ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              </button>
            )}

            {infoIndiaEntry && (
              <button
                type="button"
                data-testid={`uv-voice-${infoIndiaEntry.id}`}
                onClick={() => handleSelectEntry(infoIndiaEntry)}
                className={`group relative overflow-hidden w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  activeKey === infoIndiaEntry.key
                    ? 'border-emerald-300/85 bg-gradient-to-br from-orange-500/22 via-slate-900/90 to-emerald-500/24 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                    : 'border-orange-400/40 bg-gradient-to-br from-orange-500/12 via-slate-950/90 to-emerald-500/14 hover:border-emerald-300/70'
                }`}
              >
                <div className="relative flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CharacterLogo
                      logo={INFO_INDIA_ASSISTANT.logo}
                      size="md"
                      active={activeKey === infoIndiaEntry.key}
                      seedId={`uv-${INFO_INDIA_ASSISTANT.id}`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Globe2 className="h-3.5 w-3.5 text-orange-300 shrink-0" />
                        <h4 className="text-xs sm:text-sm font-extrabold text-orange-50 truncate">
                          {isBn ? infoIndiaEntry.nameBn : infoIndiaEntry.nameEn}
                        </h4>
                        <span className="rounded-md border border-emerald-300/45 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-100 whitespace-nowrap">
                          Info India Pro
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                        {infoIndiaEntry.subtitle}
                      </p>
                      <p className="text-[10px] text-emerald-200/75 font-mono mt-0.5">
                        {infoIndiaEntry.voiceId} · High Reasoning · Live India Search
                      </p>
                    </div>
                  </div>
                  <span
                    className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${
                      activeKey === infoIndiaEntry.key
                        ? 'border-emerald-200/80 bg-emerald-400/25 text-emerald-100'
                        : 'border-emerald-300/30 bg-white/5 text-emerald-200/80'
                    }`}
                  >
                    {activeKey === infoIndiaEntry.key ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              </button>
            )}

            {virtualEntry && (
              <button
                type="button"
                data-testid={`uv-voice-${virtualEntry.id}`}
                onClick={() => handleSelectEntry(virtualEntry)}
                className={`group relative overflow-hidden w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer sm:col-span-2 lg:col-span-1 ${
                  activeKey === virtualEntry.key
                    ? 'border-cyan-300/85 bg-gradient-to-br from-cyan-500/24 via-violet-500/20 to-fuchsia-500/20 shadow-[0_0_24px_rgba(34,211,238,0.3)]'
                    : 'border-cyan-400/40 bg-gradient-to-br from-cyan-500/12 via-slate-950/90 to-violet-500/14 hover:border-cyan-300/75'
                }`}
              >
                <div className="relative flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CharacterLogo
                      logo={VIRTUAL_VOICE_ASSISTANT.logo}
                      size="md"
                      active={activeKey === virtualEntry.key}
                      seedId={`uv-${VIRTUAL_VOICE_ASSISTANT.id}`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AudioWaveform className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                        <h4 className="text-xs sm:text-sm font-extrabold text-cyan-50 truncate">
                          {isBn ? virtualEntry.nameBn : virtualEntry.nameEn}
                        </h4>
                        <span className="rounded-md border border-cyan-300/45 bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-100 whitespace-nowrap">
                          {isBn ? 'ভার্চুয়াল AI' : 'Virtual AI'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                        {virtualEntry.subtitle}
                      </p>
                      <p className="text-[10px] text-cyan-200/75 font-mono mt-0.5">
                        {virtualEntry.voiceId} · Live Virtual Assistant
                      </p>
                    </div>
                  </div>
                  <span
                    className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${
                      activeKey === virtualEntry.key
                        ? 'border-cyan-200/80 bg-cyan-400/25 text-cyan-100'
                        : 'border-cyan-300/30 bg-white/5 text-cyan-200/80'
                    }`}
                  >
                    {activeKey === virtualEntry.key ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Single Unified Emotion Soul Assistant Panel */}
      {currentSource === 'emotion' && !query.trim() && (
        <div className="rounded-2xl border border-pink-400/35 bg-gradient-to-br from-pink-500/12 via-slate-950/90 to-cyan-500/10 p-4 space-y-3 shadow-[0_0_24px_rgba(244,114,182,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CharacterLogo
                logo={EMOTION_SOUL_ASSISTANT.logo}
                size="lg"
                active={settings.voiceCharacterId === EMOTION_SOUL_ASSISTANT.id}
                seedId={`uv-${EMOTION_SOUL_ASSISTANT.id}`}
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm sm:text-base font-bold text-white">{EMOTION_SOUL_ASSISTANT.nameBn}</h4>
                  <span className="rounded-lg border border-pink-400/45 bg-pink-500/20 px-2 py-0.5 text-[10px] font-semibold text-pink-100">
                    {isBn ? 'একক ইমোশনাল ভয়েস' : 'Single Emotion Voice'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">{EMOTION_SOUL_ASSISTANT.roleBn}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handlePreviewEmotionMood(activeMood.id)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-pink-400/50 bg-pink-500/20 px-3 text-xs font-semibold text-pink-100 hover:bg-pink-500/30 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {isBn ? 'নাম ও অনুভব শুনুন' : 'Hear Emotion'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EMOTION_MOODS.map((mood) => {
              const selected =
                settings.voiceCharacterId === EMOTION_SOUL_ASSISTANT.id &&
                activeMood.id === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  data-testid={`uv-mood-${mood.id}`}
                  onClick={() => handleSelectEmotionMood(mood.id)}
                  className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-pink-400 bg-pink-500/22 text-white shadow-[0_0_16px_rgba(244,114,182,0.28)]'
                      : 'border-white/10 bg-slate-950/65 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: mood.accentHex, boxShadow: `0 0 8px ${mood.accentHex}` }}
                    />
                    <span className="text-xs font-bold leading-tight">{mood.labelBn}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">{mood.subtitleBn}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Voice Selection Grid */}
      {!(currentSource === 'emotion' && !query.trim()) && (
        <div
          data-testid="uv-voice-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1"
        >
          {filteredEntries.map((entry) => {
            const isSelected = activeKey === entry.key;
            const isAZ = Boolean(entry.azSpec);

            if (isAZ && entry.azSpec && !query.trim()) {
              return (
                <button
                  key={entry.key}
                  type="button"
                  data-testid={`uv-voice-${entry.id}`}
                  onClick={() => handleSelectEntry(entry)}
                  className={`flex flex-col items-center justify-center rounded-2xl border p-3 min-h-[82px] transition-all cursor-pointer ${
                    isSelected
                      ? 'scale-[1.03] shadow-[0_0_18px_rgba(34,211,238,0.28)]'
                      : 'hover:border-white/30'
                  }`}
                  style={{
                    borderColor: isSelected ? entry.azSpec.primaryHex : `${entry.azSpec.primaryHex}38`,
                    background: isSelected
                      ? `radial-gradient(circle at 30% 25%, ${entry.azSpec.primaryHex}38, #0b1026 75%)`
                      : `linear-gradient(145deg, ${entry.azSpec.primaryHex}14, rgba(10,14,34,0.88))`,
                  }}
                >
                  <span
                    className="font-display text-2xl font-bold leading-none"
                    style={{ color: entry.azSpec.primaryHex }}
                  >
                    {entry.azSpec.letter}
                  </span>
                  <span className="mt-1.5 text-[11px] font-semibold text-white truncate max-w-full">
                    {isBn ? entry.azSpec.nameBn : entry.azSpec.nameEn}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">{entry.voiceId}</span>
                </button>
              );
            }

            return (
              <button
                key={entry.key}
                type="button"
                data-testid={`uv-voice-${entry.id}`}
                onClick={() => handleSelectEntry(entry)}
                className={`group flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 text-left min-h-[60px] transition-all cursor-pointer ${
                  isSelected
                    ? 'border-pink-400 bg-pink-500/18 shadow-[0_0_18px_rgba(244,114,182,0.22)]'
                    : 'border-white/10 bg-slate-950/60 hover:border-white/25 hover:bg-slate-900/80'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {entry.character ? (
                    <CharacterLogo
                      logo={entry.character.logo}
                      size="sm"
                      active={isSelected}
                      seedId={`uv-${entry.character.id}`}
                    />
                  ) : entry.azSpec ? (
                    <span
                      className="h-10 w-10 rounded-xl border flex items-center justify-center font-display text-lg font-bold shrink-0"
                      style={{
                        borderColor: `${entry.azSpec.primaryHex}66`,
                        color: entry.azSpec.primaryHex,
                        backgroundColor: `${entry.azSpec.primaryHex}18`,
                      }}
                    >
                      {entry.azSpec.letter}
                    </span>
                  ) : entry.profile ? (
                    renderDigitalProfileBadge(entry.profile.category, isSelected)
                  ) : (
                    <span className="h-10 w-10 rounded-xl border border-cyan-400/40 bg-cyan-500/15 flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4 text-cyan-200" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-white">
                        {isBn ? entry.nameBn : entry.nameEn}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-slate-400 mt-0.5">
                      {entry.voiceId} · {entry.badge}
                    </p>
                  </div>
                </div>

                <span
                  className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-200'
                      : 'border-white/10 bg-white/5 text-slate-400 group-hover:text-white'
                  }`}
                >
                  {isSelected ? <Check className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {filteredEntries.length === 0 && (
        <p className="text-center text-xs text-slate-400 py-4">
          {isBn ? 'কোনো ভয়েস পাওয়া যায়নি' : 'No voices matched your search.'}
        </p>
      )}
    </section>
  );
};
