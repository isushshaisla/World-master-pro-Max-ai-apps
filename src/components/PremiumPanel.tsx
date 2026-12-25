import React, { useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  Crown,
  Globe2,
  MessageSquare,
  Sliders,
  Smartphone,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import type { AppScreen, AppSettings } from '../types/assistant';

interface PremiumPanelProps {
  settings: AppSettings;
  onTogglePreview: (enabled: boolean) => void;
  onApplySettings?: (patch: Partial<AppSettings>) => void;
  onNavigate?: (screen: AppScreen) => void;
  onOpenYouTubeAutomation?: () => void;
}

interface UpgradeSuiteProfile {
  id: string;
  title: string;
  titleBn: string;
  summary: string;
  summaryBn: string;
  patch: Partial<AppSettings>;
}

const UPGRADE_PROFILES: UpgradeSuiteProfile[] = [
  {
    id: 'astra-63',
    title: 'ASTRA 6.3 Flagship',
    titleBn: 'অ্যাস্ট্রা ৬.৩ অ্যাডভান্সড এআই',
    summary: 'ASTRA 6.3 · Live Voice, Video/Audio/Vision, Coding & Bengali Reasoning',
    summaryBn: 'অ্যাস্ট্রা ৬.৩ · লাইভ ভয়েস, ভিডিও/অডিও/ছবি বিশ্লেষণ, কোডিং ও বাংলা বুদ্ধিমত্তা',
    patch: {
      proMaxPreview: true,
      model: 'chatgpt-astra-6.3',
      ttsModel: 'gemini-3.8-flash-tts',
      thinkingLevel: 'high',
      webSearchEnabled: true,
      longTermMemoryConsent: true,
      youtubeAutoDuck: true,
      youtubeAutoPlayNext: true,
      youtubeBackgroundPlay: true,
      speakerGuardEnabled: true,
      noiseSuppression: true,
      echoCancellation: true,
    },
  },
  {
    id: 'gemini-hydrogen-deep',
    title: 'Gemini 4 Hydrogen · Deep Genius',
    titleBn: 'জেমিনি ৪ হাইড্রোজেন · গভীর বুদ্ধিমত্তা',
    summary: 'Gemini 4 Hydrogen · High Reasoning · Grounded Search · Science, Math & Code',
    summaryBn: 'জেমিনি ৪ হাইড্রোজেন · গভীর যুক্তি বিশ্লেষণ · গুগল সার্চ · কোডিং ও জটিল প্রশ্নের সেরা উত্তর',
    patch: {
      proMaxPreview: true,
      model: 'gemini-4-hydrogen',
      ttsModel: 'gemini-3.8-flash-tts',
      thinkingLevel: 'high',
      webSearchEnabled: true,
      longTermMemoryConsent: true,
    },
  },
  {
    id: 'balanced-63',
    title: 'Balanced Pro 6.3',
    titleBn: 'ব্যালেন্সড প্রো ৬.৩',
    summary: 'Gemini 4 Flash · Gemini 3.8 Female Studio TTS · Google Search · Auto-Ducking',
    summaryBn: 'জেমিনি ৪ ফ্ল্যাশ · ৩.৮ ফিমেল ভয়েস · গুগল সার্চ · অটো-ডাকিং',
    patch: {
      proMaxPreview: true,
      model: 'gemini-helium',
      ttsModel: 'gemini-3.8-flash-tts',
      thinkingLevel: 'high',
      webSearchEnabled: true,
      youtubeAutoDuck: true,
      youtubeAutoPlayNext: true,
      youtubeBackgroundPlay: true,
      speakerGuardEnabled: true,
      noiseSuppression: true,
      echoCancellation: true,
    },
  },
  {
    id: 'automation-63',
    title: 'Voice & YouTube Automation 6.3',
    titleBn: 'ভয়েস ও ইউটিউব অটোমেশন ৬.৩',
    summary: 'Astra 6.3 · Continuous Wake Word · Hidden Icon Play · Auto-Play Queue · 15% Step',
    summaryBn: 'অ্যাস্ট্রা ৬.৩ · হ্যান্ডস-ফ্রি ভয়েস · হিডেন আইকনে গান প্লে · অটো-নেক্সট',
    patch: {
      proMaxPreview: true,
      model: 'chatgpt-astra-6.3',
      listeningMode: 'continuous',
      wakeWordEnabled: true,
      youtubeBackgroundPlay: true,
      youtubeAutoPlayNext: true,
      youtubeAutoDuck: true,
      youtubeShowMainBadge: true,
      youtubeVolumeStep: 15,
    },
  },
];

export const PremiumPanel: React.FC<PremiumPanelProps> = ({
  settings,
  onTogglePreview,
  onApplySettings,
  onNavigate,
  onOpenYouTubeAutomation,
}) => {
  const [appliedProfileId, setAppliedProfileId] = useState<string | null>(null);
  const isBn = settings.language === 'bn';

  const handleFullUpgrade63 = () => {
    if (onApplySettings) {
      onApplySettings({
        proMaxPreview: true,
        model: 'chatgpt-astra-6.3',
        ttsModel: 'gemini-3.8-flash-tts',
        thinkingLevel: 'high',
        webSearchEnabled: true,
        longTermMemoryConsent: true,
        speakerGuardEnabled: true,
        noiseSuppression: true,
        echoCancellation: true,
        youtubeAutoPlayNext: true,
        youtubeBackgroundPlay: true,
        youtubeAutoDuck: true,
      });
    } else {
      onTogglePreview(!settings.proMaxPreview);
    }
    setAppliedProfileId('astra-63');
  };

  const handleApplyProfile = (profile: UpgradeSuiteProfile) => {
    if (onApplySettings) {
      onApplySettings(profile.patch);
    } else {
      onTogglePreview(true);
    }
    setAppliedProfileId(profile.id);
  };

  const tiers = [
    {
      name: isBn ? 'কোর স্টুডিও' : 'Core Studio',
      subtitle: isBn
        ? 'প্রাথমিক ভয়েস ও লাইভ লোকেশন সুবিধা'
        : 'Essential voice assistant & live location access',
      meta: isBn ? 'বেস এডিশন' : 'Standard Tier',
      features: [
        isBn
          ? 'রিয়েল-টাইম আর্থ গ্লোব ও লাইভ GPS লোকেশন'
          : 'Real-time 3D Earth Globe & live browser GPS lock',
        isBn
          ? 'তারিখ ও বার অনুযায়ী লাইভ নিউজ ও আবহাওয়ার পূর্বাভাস'
          : 'Date-aware live local news & 7-day weather forecast',
        isBn
          ? 'বাংলা, ইংরেজি ও হিন্দি ভয়েস ইন্টারঅ্যাকশন'
          : 'Bengali, Hindi & English speech recognition',
        isBn
          ? 'হিডেন ইউটিউব আইকন ও প্লেব্যাক কন্ট্রোল'
          : 'Icon-only hidden YouTube player with voice controls',
      ],
      highlighted: false,
    },
    {
      name: 'World Master Pro AI 6.3',
      subtitle: isBn
        ? 'পূর্ণাঙ্গ প্রিমিয়াম ৬.৩ আপগ্রেড — মেইন অটোমেশন ও এআই সুইট'
        : 'Latest v6.3 full upgrade — deep reasoning, voices & automation',
      meta: settings.proMaxPreview
        ? isBn
          ? 'সক্রিয় ৬.৩'
          : 'Active v6.3'
        : isBn
          ? 'সর্বশেষ ভার্সন ৬.৩'
          : 'Latest Release 6.3',
      features: [
        isBn
          ? 'চ্যাটজিপিটি অ্যাস্ট্রা ভার্সন ৬.৩ নতুন ফ্ল্যাগশিপ ইঞ্জিন'
          : 'ChatGPT Astra Version 6.3 flagship reasoning engine',
        isBn
          ? 'মেইন অটোমেশন ইউটিউব ফুল কন্ট্রোল, স্লিপ টাইমার ও অটো-ডাকিং'
          : 'Main Automation YouTube Full Control, sleep timer & voice auto-duck',
        isBn
          ? 'জেমিনি ৩.৮ স্টুডিও রিয়েলিস্টিক নারী কণ্ঠ (ইমোশনাল, গ্রামীন, হট-রাগী ও প্রো)'
          : 'Gemini 3.8 Studio realistic female voices & regional dialects',
        isBn
          ? 'দ্বিমুখী জেমিনি লাইভ ভয়েস, ভিশন ক্যামেরা ও আনলিমিটেড ডেট-মেমোরি'
          : 'Bidirectional Gemini Live Voice, Vision Core & dated memory recall',
      ],
      highlighted: true,
    },
  ];

  const workspaceShortcuts: Array<{
    id: string;
    label: string;
    detail: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: 'yt-auto',
      label: isBn ? 'মেইন ইউটিউব অটোমেশন' : 'Main YouTube Automation',
      detail: isBn ? 'ফুল কন্ট্রোল ও স্লিপ টাইমার' : 'Full control & routines',
      icon: <Youtube className="h-4 w-4 text-rose-400" />,
      onClick: () => {
        if (onOpenYouTubeAutomation) {
          onOpenYouTubeAutomation();
        } else {
          onNavigate?.('youtube');
        }
      },
    },
    {
      id: 'chat',
      label: isBn ? 'এআই চ্যাট ও লাইভ নিউজ' : 'AI Chat & Live Briefing',
      detail: isBn ? 'তারিখসহ খবর ও আবহাওয়া' : 'Grounded Q&A & local news',
      icon: <MessageSquare className="h-4 w-4 text-cyan-300" />,
      onClick: () => onNavigate?.('chat'),
    },
    {
      id: 'vision',
      label: isBn ? 'ভিশন ও ক্যামেরা এআই' : 'Multimodal Vision Studio',
      detail: isBn ? 'ছবি ও দৃশ্য বিশ্লেষণ' : 'Camera & image analysis',
      icon: <Camera className="h-4 w-4 text-violet-300" />,
      onClick: () => onNavigate?.('vision'),
    },
    {
      id: 'tools',
      label: isBn ? 'ট্রান্সলেটর ও রিসার্চ' : 'Translator & Research',
      detail: isBn ? 'বহুভাষী অনুবাদ ও সামারি' : 'Translate, summarize & search',
      icon: <Wrench className="h-4 w-4 text-emerald-300" />,
      onClick: () => onNavigate?.('tools'),
    },
    {
      id: 'orb',
      label: isBn ? '৩ডি ভয়েস অর্ভ স্টুডিও' : '3D Voice Orb Studio',
      detail: isBn ? 'থিম ও ভিজ্যুয়াল কাস্টমাইজ' : 'Customize orb shaders & glow',
      icon: <Globe2 className="h-4 w-4 text-sky-300" />,
      onClick: () => onNavigate?.('orb'),
    },
    {
      id: 'device',
      label: isBn ? 'ডিভাইস ও অডিও ব্রিজ' : 'Device & Hardware Bridge',
      detail: isBn ? 'টর্চ, ব্রাইটনেস ও সাউন্ড' : 'Torch, battery & brightness',
      icon: <Smartphone className="h-4 w-4 text-amber-300" />,
      onClick: () => onNavigate?.('device'),
    },
    {
      id: 'settings',
      label: isBn ? 'ভয়েস ও অতিরিক্ত সেটিংস' : 'Voices & Additional Settings',
      detail: isBn ? 'সব নারী কণ্ঠ ও অটোমেশন' : 'All female voices & preferences',
      icon: <Sliders className="h-4 w-4 text-pink-300" />,
      onClick: () => onNavigate?.('settings'),
    },
  ];

  return (
    <div
      data-testid="premium-63-panel"
      className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:py-6 space-y-6"
    >
      {/* Hero Header Banner */}
      <section className="glass-panel rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 border border-amber-400/35">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-12 w-12 rounded-2xl border border-amber-400/45 bg-amber-500/15 flex items-center justify-center shrink-0">
            <Crown className="h-6 w-6 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/90">
              <span>World Master Pro Max AI</span>
              <span aria-hidden="true">·</span>
              <span>ASTRA 6.3</span>
              <span aria-hidden="true">·</span>
              <span>{settings.proMaxPreview ? 'Active' : 'Ready to Activate'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              {isBn
                ? 'ওয়ার্ল্ড মাস্টার প্রো ম্যাক্স · ASTRA 6.3'
                : 'World Master Pro Max · ASTRA 6.3'}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {isBn
                ? 'উন্নত ASTRA 6.3 মাল্টিমোডাল এআই, লাইভ ভয়েস কথোপকথন, অডিও-ভিডিও-ছবি বিশ্লেষণ এবং মেইন ইউটিউব অটোমেশন।'
                : 'Activate the complete ASTRA 6.3 suite with Bengali-first Live Voice, Audio/Video/Vision intelligence, coding support, and YouTube automation.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="activate-v63-upgrade-btn"
            onClick={handleFullUpgrade63}
            className={`min-h-[44px] rounded-xl px-5 text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              settings.proMaxPreview
                ? 'bg-amber-400 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
                : 'border border-amber-400/55 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {settings.proMaxPreview
                ? isBn
                  ? 'প্রিমিয়াম ৬.৩ সক্রিয় আছে'
                  : 'Premium 6.3 Upgrade Active'
                : isBn
                  ? '৬.৩ ফুল আপগ্রেড চালু করুন'
                  : 'Activate v6.3 Full Upgrade'}
            </span>
          </button>

          {settings.proMaxPreview && (
            <button
              type="button"
              onClick={() => onTogglePreview(false)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              {isBn ? 'স্ট্যান্ডার্ড মোড' : 'Switch to Standard'}
            </button>
          )}
        </div>
      </section>

      {/* One-Click v6.3 Suite Presets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bot className="h-4 w-4 text-cyan-300" />
            <span>
              {isBn
                ? 'প্রিমিয়াম ৬.৩ এক-ক্লিক প্রিসেট প্রোফাইল'
                : 'Premium 6.3 Upgrade Presets'}
            </span>
          </h3>
          {appliedProfileId && (
            <span className="text-xs text-emerald-300">
              {isBn ? 'সেটিংস আপগ্রেড সম্পন্ন হয়েছে' : 'Configuration updated'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {UPGRADE_PROFILES.map((prof) => {
            const isApplied = appliedProfileId === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                data-testid={`v63-preset-${prof.id}`}
                onClick={() => handleApplyProfile(prof)}
                className={`glass-panel rounded-2xl p-4 text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isApplied
                    ? 'border-cyan-400/70 bg-cyan-500/15'
                    : 'hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {isBn ? prof.titleBn : prof.title}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    {isBn ? prof.summaryBn : prof.summary}
                  </p>
                </div>
                <span className="text-xs font-semibold text-cyan-300">
                  {isApplied
                    ? isBn
                      ? 'সক্রিয় প্রিসেট'
                      : 'Active Preset'
                    : isBn
                      ? 'এই আপগ্রেড চালু করুন'
                      : 'Apply v6.3 Preset'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tier Comparison Matrix */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {tiers.map((tier) => (
          <div
            key={tier.name}
            className={`glass-panel rounded-3xl p-6 flex flex-col justify-between gap-5 ${
              tier.highlighted ? 'border-amber-400/45 bg-indigo-950/45' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-cyan-300">
                <h3 className="text-lg font-bold text-white">{tier.name}</h3>
                <span className="font-semibold">{tier.meta}</span>
              </div>
              <p className="mt-1 text-xs text-slate-300">{tier.subtitle}</p>
              <ul className="mt-5 space-y-3">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <Check className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </section>

      {/* Direct Workspace Module Hub */}
      {onNavigate && (
        <section className="glass-panel rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {isBn ? 'ভার্শন ৬.৩ সকল মডিউল লঞ্চার' : 'v6.3 Suite Launcher'}
            </h3>
            <span className="text-xs text-slate-400">
              {isBn ? 'সরাসরি প্রবেশ করুন' : 'Direct module access'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {workspaceShortcuts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/55 px-3.5 py-3 text-left hover:border-cyan-400/45 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <span className="h-9 w-9 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-white truncate">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-slate-400 truncate">
                    {item.detail}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
