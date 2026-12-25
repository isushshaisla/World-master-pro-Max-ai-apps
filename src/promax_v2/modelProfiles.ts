import type { AppSettings, GeminiModelId, ThinkingLevel } from '../types/assistant';

export interface NextGenModelPreset {
  id: string;
  label: string;
  engineLabel: string;
  model: GeminiModelId;
  thinkingLevel: ThinkingLevel;
  webSearchEnabled: boolean;
  strength: string;
  banglaSummary: string;
}

export interface VoiceAssistantMode {
  id: string;
  title: string;
  banglaTitle: string;
  subtitle: string;
  recommendedModelPresetId: string;
  speechRate: number;
  voiceGender: 'female' | 'male';
  promptDirective: string;
}

export const NEXT_GEN_MODEL_PRESETS: NextGenModelPreset[] = [
  {
    id: 'flash-prime',
    label: 'Gemini 4 Flash',
    engineLabel: 'Balanced · Live Web',
    model: 'gemini-helium',
    thinkingLevel: 'low',
    webSearchEnabled: true,
    strength: 'Fast daily answers with real-time search grounding',
    banglaSummary: 'দ্রুত উত্তর ও লাইভ সার্চসহ দৈনন্দিন সেরা মডেল',
  },
  {
    id: 'hydrogen-deep',
    label: 'Gemini 4 Hydrogen',
    engineLabel: 'Deep Reasoning · Search',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
    webSearchEnabled: true,
    strength: 'Deep step-by-step thinking for hard problems & coding',
    banglaSummary: 'জটিল প্রশ্ন, বিশ্লেষণ ও কোডিংয়ের জন্য সবচেয়ে শক্তিশালী',
  },
  {
    id: 'helium-research',
    label: 'Gemini Research',
    engineLabel: 'Medium Depth · Grounded',
    model: 'gemini-helium',
    thinkingLevel: 'medium',
    webSearchEnabled: true,
    strength: 'Structured factual briefs with cited web sources',
    banglaSummary: 'খবর, তথ্য ও গবেষণার জন্য নির্ভরযোগ্য রিসার্চ মোড',
  },
  {
    id: 'flash-lite-turbo',
    label: 'Flash Lite Turbo',
    engineLabel: 'Ultra Fast · Voice First',
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: 'minimal',
    webSearchEnabled: false,
    strength: 'Instant low-latency replies optimized for smooth voice chat',
    banglaSummary: 'কোনো দেরি ছাড়াই সঙ্গে সঙ্গে ভয়েসে কথা বলার মডেল',
  },
];

export const VOICE_ASSISTANT_MODES: VoiceAssistantMode[] = [
  {
    id: 'balanced-core',
    title: 'Daily Companion',
    banglaTitle: 'ডেইলি অ্যাসিস্ট্যান্ট',
    subtitle: 'Natural voice · Fast · Web search',
    recommendedModelPresetId: 'flash-prime',
    speechRate: 1.0,
    voiceGender: 'female',
    promptDirective:
      'Act as an effortless everyday voice companion. Keep responses natural, warm, crisp, and directly useful for spoken listening.',
  },
  {
    id: 'prime-architect',
    title: 'Power Strategist',
    banglaTitle: 'পাওয়ার এক্সপার্ট',
    subtitle: 'Deep thinking · Precision answers',
    recommendedModelPresetId: 'hydrogen-deep',
    speechRate: 0.95,
    voiceGender: 'female',
    promptDirective:
      'Think thoroughly before answering. Break complex problems into clear, high-impact steps with accurate reasoning and practical advice.',
  },
  {
    id: 'turbo-live',
    title: 'Instant Talker',
    banglaTitle: 'ইনস্ট্যান্ট ভয়েস',
    subtitle: 'Zero-delay · Short replies',
    recommendedModelPresetId: 'flash-lite-turbo',
    speechRate: 1.1,
    voiceGender: 'female',
    promptDirective:
      'Respond instantly in 1 to 2 crisp, spoken sentences. Avoid long lists unless explicitly requested.',
  },
  {
    id: 'live-researcher',
    title: 'Live Researcher',
    banglaTitle: 'লাইভ রিসার্চার',
    subtitle: 'Current facts · Verified sources',
    recommendedModelPresetId: 'helium-research',
    speechRate: 1.0,
    voiceGender: 'female',
    promptDirective:
      'Prioritize verified, up-to-date facts from search results. Present clear key takeaways and state uncertainty honestly.',
  },
  {
    id: 'creative-director',
    title: 'Creative Storyteller',
    banglaTitle: 'ক্রিয়েটিভ স্টোরি',
    subtitle: 'Expressive · Ideas & scripts',
    recommendedModelPresetId: 'hydrogen-deep',
    speechRate: 1.0,
    voiceGender: 'female',
    promptDirective:
      'Deliver imaginative, vivid, human-sounding ideas, stories, scripts, and explanations with strong rhythm and clarity.',
  },
];

export const DEFAULT_VOICE_MODE_ID = 'balanced-core';

export function resolveModelPreset(id?: string): NextGenModelPreset | undefined {
  if (!id) return undefined;
  return NEXT_GEN_MODEL_PRESETS.find((preset) => preset.id === id);
}

export function resolveVoiceMode(id?: string): VoiceAssistantMode {
  if (!id) return VOICE_ASSISTANT_MODES[0];
  return VOICE_ASSISTANT_MODES.find((mode) => mode.id === id) ?? VOICE_ASSISTANT_MODES[0];
}

export function findMatchingModelPreset(settings: Pick<AppSettings, 'model' | 'thinkingLevel' | 'webSearchEnabled'>): NextGenModelPreset {
  const exact = NEXT_GEN_MODEL_PRESETS.find(
    (p) =>
      p.model === settings.model &&
      p.thinkingLevel === settings.thinkingLevel &&
      p.webSearchEnabled === settings.webSearchEnabled
  );
  if (exact) return exact;
  return NEXT_GEN_MODEL_PRESETS.find((p) => p.model === settings.model) ?? NEXT_GEN_MODEL_PRESETS[0];
}

export function applyModelPresetPatch(preset: NextGenModelPreset): Partial<AppSettings> {
  return {
    model: preset.model,
    thinkingLevel: preset.thinkingLevel,
    webSearchEnabled: preset.webSearchEnabled,
  };
}

export function applyVoiceModePatch(mode: VoiceAssistantMode): Partial<AppSettings> {
  const preset = resolveModelPreset(mode.recommendedModelPresetId);
  return {
    voiceModeId: mode.id,
    speechRate: mode.speechRate,
    ...(preset ? applyModelPresetPatch(preset) : {}),
  };
}

export function buildVoiceModeInstructionPatch(modeId?: string): string {
  if (!modeId) return '';
  const mode = VOICE_ASSISTANT_MODES.find((m) => m.id === modeId);
  if (!mode) return '';
  return `Active Voice Assistant Mode (${mode.title}): ${mode.promptDirective}`;
}
