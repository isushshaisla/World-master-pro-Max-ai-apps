import type { AppScreen, AppSettings } from '../types/assistant';
import type { StudioVoiceName } from '../voice_universe/roster';

export type AZCardStyle = 'glass' | 'orbital' | 'prism' | 'horizon';

export interface AZStyleOption {
  id: AZCardStyle;
  label: string;
  banglaLabel: string;
}

export const AZ_CARD_STYLES: AZStyleOption[] = [
  { id: 'glass', label: 'Glass', banglaLabel: 'গ্লাস' },
  { id: 'orbital', label: 'Orbital', banglaLabel: 'অরবিটাল' },
  { id: 'prism', label: 'Prism', banglaLabel: 'প্রিজম' },
  { id: 'horizon', label: 'Horizon', banglaLabel: 'হরাইজন' },
];

export interface AlphabetVoiceSpec {
  id: string;
  letter: string;
  nameEn: string;
  nameBn: string;
  gender: 'female' | 'male';
  voiceId: StudioVoiceName;
  speechRate: number;
  pitch: number;
  ttsStyle: string;
  primaryHex: string;
  secondaryHex: string;
}

const RAW_ALPHABET_DEFS: Array<Omit<AlphabetVoiceSpec, 'id'>> = [
  { letter: 'A', nameEn: 'Aurora', nameBn: 'অরোরা', gender: 'female', voiceId: 'Aoede', speechRate: 1.0, pitch: 1.08, ttsStyle: 'Bright graceful studio female voice', primaryHex: '#22d3ee', secondaryHex: '#3b82f6' },
  { letter: 'B', nameEn: 'Breeze', nameBn: 'ব্রিজ', gender: 'female', voiceId: 'Sulafat', speechRate: 1.03, pitch: 1.12, ttsStyle: 'Warm soothing friendly female voice', primaryHex: '#38bdf8', secondaryHex: '#6366f1' },
  { letter: 'E', nameEn: 'Echo', nameBn: 'ইকো', gender: 'female', voiceId: 'Achernar', speechRate: 0.98, pitch: 1.04, ttsStyle: 'Clear poised crystalline female voice', primaryHex: '#2dd4bf', secondaryHex: '#0ea5e9' },
  { letter: 'G', nameEn: 'Glint', nameBn: 'গ্লিন্ট', gender: 'female', voiceId: 'Leda', speechRate: 1.06, pitch: 1.14, ttsStyle: 'Sparkling lively youthful female voice', primaryHex: '#34d399', secondaryHex: '#22d3ee' },
  { letter: 'I', nameEn: 'Iris', nameBn: 'আইরিস', gender: 'female', voiceId: 'Kore', speechRate: 1.01, pitch: 1.07, ttsStyle: 'Expressive articulate warm female voice', primaryHex: '#c084fc', secondaryHex: '#f472b6' },
  { letter: 'J', nameEn: 'Jade', nameBn: 'জেড', gender: 'female', voiceId: 'Despina', speechRate: 0.97, pitch: 1.03, ttsStyle: 'Smooth balanced serene female voice', primaryHex: '#10b981', secondaryHex: '#14b8a6' },
  { letter: 'L', nameEn: 'Luna', nameBn: 'লুনা', gender: 'female', voiceId: 'Despina', speechRate: 0.91, pitch: 1.01, ttsStyle: 'Soft dreamy moonlit gentle female voice', primaryHex: '#a78bfa', secondaryHex: '#38bdf8' },
  { letter: 'M', nameEn: 'Mist', nameBn: 'মিস্ট', gender: 'female', voiceId: 'Sulafat', speechRate: 0.93, pitch: 0.99, ttsStyle: 'Quiet hushed comforting female voice', primaryHex: '#67e8f9', secondaryHex: '#818cf8' },
  { letter: 'N', nameEn: 'Nova', nameBn: 'নোভা', gender: 'female', voiceId: 'Callirrhoe', speechRate: 1.05, pitch: 1.1, ttsStyle: 'Radiant bold charismatic female voice', primaryHex: '#f472b6', secondaryHex: '#fb7185' },
  { letter: 'Q', nameEn: 'Quartz', nameBn: 'কোয়ার্টজ', gender: 'female', voiceId: 'Vindemiatrix', speechRate: 1.02, pitch: 1.06, ttsStyle: 'Pure crisp high-clarity female voice', primaryHex: '#99f6e4', secondaryHex: '#38bdf8' },
  { letter: 'R', nameEn: 'Ripple', nameBn: 'রিপল', gender: 'female', voiceId: 'Autonoe', speechRate: 0.99, pitch: 1.09, ttsStyle: 'Melodic flowing gentle female voice', primaryHex: '#5eead4', secondaryHex: '#818cf8' },
  { letter: 'V', nameEn: 'Vela', nameBn: 'ভেলা', gender: 'female', voiceId: 'Callirrhoe', speechRate: 1.04, pitch: 1.11, ttsStyle: 'Modern sleek confident female voice', primaryHex: '#f9a8d4', secondaryHex: '#c084fc' },
  { letter: 'W', nameEn: 'Wisp', nameBn: 'উইস্প', gender: 'female', voiceId: 'Aoede', speechRate: 0.92, pitch: 1.05, ttsStyle: 'Tender whisper-soft serene female voice', primaryHex: '#bae6fd', secondaryHex: '#a78bfa' },
  { letter: 'Y', nameEn: 'Yara', nameBn: 'ইয়ারা', gender: 'female', voiceId: 'Sulafat', speechRate: 0.96, pitch: 1.08, ttsStyle: 'Warm affectionate human female voice', primaryHex: '#fda4af', secondaryHex: '#fbbf24' },
];

export const AZ_ALPHABET_VOICES: AlphabetVoiceSpec[] = RAW_ALPHABET_DEFS.map((item) => ({
  ...item,
  id: `az-${item.letter.toLowerCase()}`,
}));

export function findAZVoiceById(id?: string): AlphabetVoiceSpec | undefined {
  if (!id) return undefined;
  return AZ_ALPHABET_VOICES.find((v) => v.id === id);
}

export function resolveAZCardStyle(style?: string): AZCardStyle {
  if (style === 'orbital' || style === 'prism' || style === 'horizon' || style === 'glass') {
    return style;
  }
  return 'glass';
}

export function buildAZVoiceIntro(
  spec: AlphabetVoiceSpec,
  language: AppSettings['language']
): string {
  if (language === 'bn') {
    return `${spec.letter} — ${spec.nameBn} ভয়েস সক্রিয় হয়েছে। আমি আপনার সাথে কথা বলতে প্রস্তুত।`;
  }
  if (language === 'hi') {
    return `${spec.letter} — ${spec.nameEn} आवाज़ सक्रिय है। बताइए मैं क्या मदद करूँ?`;
  }
  return `${spec.letter} — ${spec.nameEn} voice is active and ready.`;
}

export function buildAZVoicePromptBlock(azVoiceId?: string): string {
  const spec = findAZVoiceById(azVoiceId);
  if (!spec) return '';
  return [
    '[ACTIVE ALPHABET VOICE PROFILE]',
    `Letter Code: ${spec.letter} (${spec.nameEn} / ${spec.nameBn})`,
    `Voice Tone: ${spec.ttsStyle}`,
    `If asked your name or letter, say "${spec.letter} — ${spec.nameEn}" (${spec.nameBn}).`,
  ].join('\n');
}

export function applyAZVoicePatch(spec: AlphabetVoiceSpec): Partial<AppSettings> {
  return {
    azVoiceId: spec.id,
    voiceCharacterId: undefined,
    voiceGender: spec.gender,
    speechRate: spec.speechRate,
  };
}

/** Pure navigation history helpers for Back / Home / Menu navigation */
export function pushScreenHistory(
  history: AppScreen[],
  current: AppScreen,
  next: AppScreen
): AppScreen[] {
  if (current === next) return history;
  return [...history.slice(-14), current];
}

export function popScreenHistory(
  history: AppScreen[],
  fallback: AppScreen = 'home'
): { target: AppScreen; remaining: AppScreen[] } {
  if (history.length === 0) {
    return { target: fallback, remaining: [] };
  }
  const target = history[history.length - 1];
  return { target, remaining: history.slice(0, -1) };
}
