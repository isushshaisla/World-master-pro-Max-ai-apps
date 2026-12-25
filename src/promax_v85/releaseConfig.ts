import type { AppScreen } from '../types/assistant';

export const RELEASE_85_INFO = {
  brandTitle: 'World Master Pro Max AI 8.5',
  editionLabel: '8.5',
  releaseSummary:
    'Enhanced multimodal workspace with 8 animated microphone designs, real Gemini model switching, instant mode navigation, and live voice studio controls.',
} as const;

export interface StudioRouteItem {
  id: AppScreen;
  label: string;
  banglaLabel: string;
  description: string;
}

export const STUDIO_ROUTES_85: StudioRouteItem[] = [
  {
    id: 'chat',
    label: 'Chat',
    banglaLabel: 'চ্যাট',
    description: 'Full-width conversation stream',
  },
  {
    id: 'orb',
    label: 'Voice Orb',
    banglaLabel: 'ভয়েস অর্ব',
    description: '3D volumetric audio visualizer',
  },
  {
    id: 'vision',
    label: 'Vision',
    banglaLabel: 'ভিশন',
    description: 'Image, video & document analysis',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    banglaLabel: 'ইউটিউব',
    description: 'Search & voice playback deck',
  },
  {
    id: 'tools',
    label: 'Tools',
    banglaLabel: 'টুলস',
    description: 'Translate, summarize & research',
  },
  {
    id: 'device',
    label: 'Device',
    banglaLabel: 'ডিভাইস',
    description: 'Torch, brightness & telemetry',
  },
];

export interface QuickVoicePrompt {
  id: string;
  labelEn: string;
  labelBn: string;
  promptEn: string;
  promptBn: string;
}

export const QUICK_VOICE_PROMPTS_85: QuickVoicePrompt[] = [
  {
    id: 'news',
    labelEn: 'Latest News',
    labelBn: 'আজকের খবর',
    promptEn: 'Give me a crisp summary of the top world and technology news today.',
    promptBn: 'আজকের গুরুত্বপূর্ণ বিশ্ব ও প্রযুক্তি খবর সংক্ষেপে বলো।',
  },
  {
    id: 'idea',
    labelEn: 'Smart Idea',
    labelBn: 'নতুন আইডিয়া',
    promptEn: 'Give me one powerful practical idea to be more productive today.',
    promptBn: 'আজকের দিনটা দারুণ করার জন্য একটা কার্যকর আইডিয়া দাও।',
  },
  {
    id: 'story',
    labelEn: 'Short Story',
    labelBn: 'ছোট গল্প',
    promptEn: 'Tell me an inspiring 4-sentence story in a natural human voice.',
    promptBn: 'মানুষের মতো স্বাভাবিকভাবে ৪ লাইনের একটি সুন্দর অনুপ্রেরণামূলক গল্প বলো।',
  },
];

export function isValidStudioRoute(screen: string): screen is AppScreen {
  return STUDIO_ROUTES_85.some((route) => route.id === screen);
}
