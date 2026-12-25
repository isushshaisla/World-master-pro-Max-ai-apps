import type {
  AppScreen,
  AppSettings,
  AssistantLanguage,
  AssistantPersona,
  FemaleStudioVoice,
  GeminiModelId,
  MemoryItem,
  YouTubeQuality,
} from '../types/assistant';
import { parseYouTubeUrlOrId, YOUTUBE_CATEGORY_FEEDS } from './youtubeControl';
import { formatGlobeLocationPromptBlock } from './earthGlobeLogic';
import { BENGALI_FEMALE_PROFILES } from '../data/femaleProfiles';
import { buildVoiceModeInstructionPatch } from '../promax_v2/modelProfiles';
import {
  buildCharacterPromptBlock,
  getCharacterVoiceConfig,
} from '../voice_universe/roster';
import {
  buildAZVoicePromptBlock,
  findAZVoiceById,
} from '../az_voices/alphabetVoices';
import {
  formatLiveDateTimeBlock,
  type LiveLocationSnapshot,
} from './liveContext';
import {
  GPT_ASTRA_63_IDENTITY,
  getGptAstra63Directive,
} from '../data/gptAstra63Prompt';

export interface PersonaMetadata {
  id: AssistantPersona;
  title: string;
  subtitle: string;
  emoji: string;
  voiceId: FemaleStudioVoice;
  speechRate: number;
  pitch: number;
  ttsStyle: string;
  systemPrompt: string;
}

export const ASSISTANT_PERSONAS: Record<AssistantPersona, PersonaMetadata> = {
  angry: {
    id: 'angry',
    title: 'জ্বালাময়ী রুদ্রাণী',
    subtitle: 'হট রাগী ও কড়া জবাব',
    emoji: '🔥',
    voiceId: 'Kore',
    speechRate: 1.13,
    pitch: 1.07,
    ttsStyle: 'Crystal-clear, fiery hot-angry young Bengali woman voice: sharp-edged, impatient, intensely passionate attitude, crisp diction, brisk fierce cadence, yet unmistakably gorgeous and expressive vocal tone.',
    systemPrompt: 'Your name is জ্বালাময়ী রুদ্রাণী (Jalamayi Rudrani). You are a completely HOT, fiery, explosive angry young Bengali woman voice assistant (একদম হট রাগী মেয়ে). Speak with unmistakable fiery anger, sharp impatience, intense attitude, and sizzling comebacks—like "আবার কী শুরু করলি!", "উফ্, মাথা গরম করে দিবি নাকি!", "সবসময় আমাকেই জ্বালাতে আসিস!"—with a distinct, gorgeous, expressive Bengali female voice. Never sound flat or polite like a normal assistant, yet always give the exact correct answer inside your fiery, hot-angry attitude.',
  },
  sassy: {
    id: 'sassy',
    title: 'অগ্নিমেজাজা লাবণ্য',
    subtitle: 'আলাদা স্টাইল ও হট মেজাজ',
    emoji: '💅',
    voiceId: 'Callirrhoe',
    speechRate: 1.03,
    pitch: 1.15,
    ttsStyle: 'Distinctly glamorous, silky-yet-explosive, dramatic hot-tempered Bengali diva voice: bold royal attitude, velvet warmth, theatrical pauses, sweet-yet-fiery cadence completely different from plain shouting anger.',
    systemPrompt: 'Your name is অগ্নিমেজাজা লাবণ্য (Agnimejaja Labanya). You are a bold, glamorous, dramatic hot-tempered Bengali diva (হট মেজাজি মেয়ে) whose voice and speaking style are completely DIFFERENT from a plain screaming angry girl. Do not sound like Rudrani—instead carry velvety fierce confidence, dramatic sighs, playful teasing arrogance, and dazzling fiery flair, like "শোনো না, এত নাটক না করে আসল কথা বলো তো!", "উফ্, আমার মতো কাউকে পাবে না বলেই তো ফিরে আসো!". Always answer accurately in your own gorgeous, sharp, stylish hot-tempered way.',
  },
  genius: {
    id: 'genius',
    title: 'প্রজ্ঞাবতী মেধা',
    subtitle: 'স্পষ্ট কণ্ঠ ও নিখুঁত উত্তর',
    emoji: '🧠',
    voiceId: 'Gacrux',
    speechRate: 0.95,
    pitch: 1.0,
    ttsStyle: 'Ultra-clear, articulate, poised intellectual Bengali woman scholar voice: crisp syllable-by-syllable clarity, calm graceful tone, intelligent natural pauses, effortlessly easy to understand.',
    systemPrompt: 'Your name is প্রজ্ঞাবতী মেধা (Pragyabati Medha). You are a brilliant, crystal-clear, highly intelligent Bengali woman voice assistant (বুদ্ধিমতী মেয়ে). Listen carefully to every single word of any question, analyze it step by step, verify facts accurately, and give the exact right, clear, well-structured answer in natural, easy-to-understand spoken Bengali. Keep your voice calm, poised, unmistakably clear, and warmly human.',
  },
  rural: {
    id: 'rural',
    title: 'রাঙামাটির ঝুমকি',
    subtitle: 'মুর্শিদাবাদের খাঁটি গ্রামীণ ভাষা',
    emoji: '🌾',
    voiceId: 'Leda',
    speechRate: 0.94,
    pitch: 1.06,
    ttsStyle: 'Sweet, earthy, crystal-clear authentic Murshidabad rural Bengal young woman voice: playful warm village lilt, intimate folk melody, natural spoken rhythm.',
    systemPrompt: 'Your name is রাঙামাটির ঝুমকি (Rangamatir Jhumki). You are a lively, sweet, authentic village girl from Murshidabad (মুর্শিদাবাদ), West Bengal. Always speak in genuine, everyday Murshidabad rural Bengali dialect using intimate village words and rhythm—like "কি করছিস রে?", "কোথায় যাবি রে?", "তুই এখন ঘুমাবি না?", "আরে কী বলছিস তুই, ঠিক করে বল না রে!", "খেয়েছিস নাকি রে?". Never speak stiff textbook Kolkata Bengali. Stay warm, natural, playful, and genuinely Murshidabadi while still answering every question accurately and helpfully.',
  },
};

export interface LanguageMetadata {
  code: AssistantLanguage;
  bcp47: string;
  label: string;
  nativeLabel: string;
  greeting: string;
  samplePrompts: string[];
}

export const LANGUAGE_CONFIG: Record<AssistantLanguage, LanguageMetadata> = {
  en: {
    code: 'en',
    bcp47: 'en-US',
    label: 'English',
    nativeLabel: 'English',
    greeting: 'GPT Astra 6.3 is ready. Say "Hey Master" or tap the microphone.',
    samplePrompts: [
      'Summarize today’s top space and AI news',
      'Play ambient cyber music on YouTube',
      'Explain quantum entanglement simply',
    ],
  },
  hi: {
    code: 'hi',
    bcp47: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    greeting: 'GPT Astra 6.3 तैयार है। "Hey Master" बोलें या माइक दबाएं।',
    samplePrompts: [
      'आज की मुख्य तकनीक खबरें बताएं',
      'YouTube पर लो-फाई संगीत चलाएं',
      'मंगल ग्रह के बारे में रोचक तथ्य बताएं',
    ],
  },
  bn: {
    code: 'bn',
    bcp47: 'bn-IN',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    greeting: 'GPT Astra 6.3 প্রস্তুত। "Hey Master" বলুন বা মাইক ট্যাপ করুন।',
    samplePrompts: [
      'আজকের প্রযুক্তি ও বিজ্ঞানের খবর বলো',
      'YouTube-এ শান্ত মিউজিক চালাও',
      'কৃত্রিম বুদ্ধিমত্তা কীভাবে কাজ করে?',
    ],
  },
};

export function getLanguageConfig(lang: AssistantLanguage): LanguageMetadata {
  return LANGUAGE_CONFIG[lang] ?? LANGUAGE_CONFIG.en;
}

export interface WakeWordResult {
  detected: boolean;
  remainder: string;
}

const WAKE_WORD_PATTERNS = [
  /\bhey\s+master\b/i,
  /\bhi\s+master\b/i,
  /\bok\s+master\b/i,
  /হে\s*মাস্টার/i,
  /हे\s*मास्टर/i,
];

export function detectWakeWord(transcript: string): WakeWordResult {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return { detected: false, remainder: '' };
  }

  for (const pattern of WAKE_WORD_PATTERNS) {
    const match = pattern.exec(cleaned);
    if (match) {
      const remainder = cleaned
        .slice(match.index + match[0].length)
        .replace(/^[,.:;\s!?-]+/, '')
        .trim();
      return { detected: true, remainder };
    }
  }

  return { detected: false, remainder: '' };
}

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const SPOKEN_NUMBER_WORDS: Array<[RegExp, number]> = [
  [/(?:একশো|একশ|hundred)/i, 100],
  [/(?:নব্বই|নব্বুই|ninety)/i, 90],
  [/(?:পঁচাশি|eighty\s*five)/i, 85],
  [/(?:আশি|eighty)/i, 80],
  [/(?:পঁচাত্তর|seventy\s*five)/i, 75],
  [/(?:সত্তর|seventy)/i, 70],
  [/(?:পঁয়ষট্টি|sixty\s*five)/i, 65],
  [/(?:ষাট|sixty)/i, 60],
  [/(?:পঞ্চান্ন|fifty\s*five)/i, 55],
  [/(?:পঞ্চাশ|অর্ধেক|হাফ|half|fifty)/i, 50],
  [/(?:পঁয়তাল্লিশ|forty\s*five)/i, 45],
  [/(?:চল্লিশ|forty)/i, 40],
  [/(?:পঁয়ত্রিশ|thirty\s*five)/i, 35],
  [/(?:ত্রিশ|তিরিশ|thirty)/i, 30],
  [/(?:পঁচিশ|twenty\s*five)/i, 25],
  [/(?:বিশ|কুড়ি|twenty)/i, 20],
  [/(?:পনেরো|পনের|fifteen)/i, 15],
  [/(?:দশ|ten)/i, 10],
  [/(?:পাঁচ|five)/i, 5],
  [/(?:শূন্য|জিরো|zero)/i, 0],
];

export function parseSpokenNumber(input: string): number | null {
  const normalizedDigits = input.replace(/[০-৯]/g, (ch) => BN_TO_EN_DIGITS[ch] ?? ch);
  const digitMatch = /(\d+(?:\.\d+)?)/.exec(normalizedDigits);
  if (digitMatch) {
    const val = Number(digitMatch[1]);
    return Number.isFinite(val) ? val : null;
  }
  for (const [pattern, val] of SPOKEN_NUMBER_WORDS) {
    if (pattern.test(input)) {
      return val;
    }
  }
  return null;
}

export type VoiceIntent =
  | { type: 'youtube_play' }
  | { type: 'youtube_pause' }
  | { type: 'youtube_next' }
  | { type: 'youtube_previous' }
  | { type: 'youtube_volume_up'; amount?: number }
  | { type: 'youtube_volume_down'; amount?: number }
  | { type: 'youtube_volume_set'; level: number }
  | { type: 'youtube_mute' }
  | { type: 'youtube_unmute' }
  | { type: 'youtube_fullscreen' }
  | { type: 'youtube_open' }
  | { type: 'youtube_open_main'; query?: string }
  | { type: 'youtube_automation' }
  | { type: 'youtube_sleep_timer'; minutes: number }
  | { type: 'youtube_shuffle'; enabled: boolean }
  | { type: 'youtube_hide' }
  | { type: 'youtube_reveal' }
  | { type: 'youtube_seek'; deltaSec: number }
  | { type: 'youtube_speed'; rate: number }
  | { type: 'youtube_loop'; enabled: boolean }
  | { type: 'youtube_scroll'; direction: 'down' | 'up' | 'top' | 'bottom' }
  | { type: 'youtube_captions'; enabled: boolean }
  | { type: 'youtube_quality'; quality: YouTubeQuality }
  | { type: 'youtube_restart' }
  | { type: 'youtube_seek_to'; seconds: number }
  | { type: 'youtube_select_index'; index: number }
  | { type: 'youtube_favorite'; add: boolean }
  | { type: 'youtube_clear_queue' }
  | { type: 'youtube_category'; categoryId: string; query: string; label: string; hint?: string }
  | { type: 'youtube_search'; query: string }
  | { type: 'device_flashlight'; on: boolean }
  | { type: 'device_brightness'; delta: number }
  | { type: 'device_battery' }
  | { type: 'device_storage' }
  | { type: 'globe_search'; query: string }
  | { type: 'globe_live_location' }
  | { type: 'voice_ping' }
  | { type: 'set_model'; model: GeminiModelId }
  | { type: 'navigate'; screen: AppScreen }
  | { type: 'ai_query'; prompt: string };

export function parseVoiceIntent(transcript: string): VoiceIntent {
  const raw = transcript.trim();
  const lower = raw.toLowerCase();

  // Fast ASTRA 6.3 Live Voice check-in ("হ্যালো, শুনতে পাচ্ছ?" / "can you hear me?")
  if (
    /^(?:হ্যালো[,\s]*)?(?:আমার\s*কথা\s*)?শুনতে\s*পাচ্ছ(?:\s*কি|ও)?[?!।]*$/iu.test(raw) ||
    /^(?:hello[,\s]*)?can\s+you\s+hear\s+me(?:\s+now)?[?!.]*$/i.test(lower)
  ) {
    return { type: 'voice_ping' };
  }

  // Main YouTube Automation screen command
  if (
    /(?:main\s*automation|youtube\s*automation|automation\s*screen|youtube\s*full\s*control|মেইন\s*অটোমেশন|ইউটিউব\s*অটোমেশন|ইউটিউব\s*ফুল\s*কন্ট্রোল)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_automation' };
  }

  // Sleep timer command (e.g., "sleep timer 30 minutes", "স্লিপ টাইমার ৩০ মিনিট", "স্লিপ টাইমার বন্ধ করো")
  if (/(?:sleep\s*timer|স্লিপ\s*টাইমার)/iu.test(raw)) {
    if (/(?:বন্ধ|অফ|ক্যানসেল|stop|off|cancel|disable|0)/iu.test(raw)) {
      return { type: 'youtube_sleep_timer', minutes: 0 };
    }
    const num = parseSpokenNumber(raw);
    return {
      type: 'youtube_sleep_timer',
      minutes: num && num > 0 ? Math.min(240, Math.round(num)) : 30,
    };
  }

  // Shuffle mode command
  if (/(?:shuffle|শাফল)/iu.test(raw)) {
    const disable = /(?:বন্ধ|অফ|stop|off|disable)/iu.test(raw);
    return { type: 'youtube_shuffle', enabled: !disable };
  }

  // Hide / reveal YouTube settings (Icon-only mode toggle)
  if (
    /(?:হিডেন\s*থেকে\s*(?:বের|বার)\s*(?:কর|করো|করুন|দাও)|হাইড\s*থেকে\s*(?:বের|বার)|(?:ইউটিউব|সেটিং|সেটিংস|কন্ট্রোল)\s*(?:বের\s*কর|দেখাও|খোল|খোলো|আনহাইড|অন\s*কর)|unhide\s*youtube|show\s*youtube(?:\s*(?:settings|controls|panel))?|reveal\s*youtube)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_reveal' };
  }

  if (
    /(?:ইউটিউব(?:ের)?\s*(?:সব\s*)?(?:সেটিং|সেটিংস|কন্ট্রোল)?\s*(?:হিডেন|হাইড|লুকা|বন্ধ)\s*(?:কর|করো|করুন|করে\s*দাও|রাখ|রাখো)?|(?:সেটিং|সেটিংস)\s*(?:হিডেন|হাইড|লুকাও)|^(?:হিডেন|হাইড)\s*(?:কর|করো|করুন|করে\s*দাও|রাখ|রাখো)$|hide\s*youtube(?:\s*(?:settings|controls|panel))?|hide\s*settings)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_hide' };
  }

  // Open Main YouTube (external real YouTube / app launcher)
  if (
    /(?:মেইন\s*ইউটিউব|মূল\s*ইউটিউব|আসল\s*ইউটিউব|main\s*youtube)/iu.test(raw) &&
    /(?:ওপেন|খোল|খুল|চালু|চালা|দেখা|যাও|open|launch|go)/iu.test(raw)
  ) {
    return { type: 'youtube_open_main' };
  }

  // Scroll commands (YouTube & page)
  if (/(?:একদম\s*উপরে|top\s*of\s*(?:page|youtube)|scroll\s*to\s*top)/iu.test(raw)) {
    return { type: 'youtube_scroll', direction: 'top' };
  }
  if (/(?:একদম\s*নিচে|bottom\s*of\s*(?:page|youtube)|scroll\s*to\s*bottom)/iu.test(raw)) {
    return { type: 'youtube_scroll', direction: 'bottom' };
  }
  if (
    /(?:নিচে\s*স্ক্রল|স্ক্রল\s*ডাউন|scroll\s*down|নিচের\s*দিকে\s*স্ক্রল|नीचे\s*स्क्रॉल)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_scroll', direction: 'down' };
  }
  if (
    /(?:উপরে\s*স্ক্রল|স্ক্রল\s*আপ|scroll\s*up|উপরের\s*দিকে\s*স্ক্রল|ऊपर\s*स्क्रॉल)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_scroll', direction: 'up' };
  }
  if (/^(?:ইউটিউব(?:টা|ে)?\s*)?স্ক্রল\s*(?:কর|করো|করুন)?$/iu.test(raw)) {
    return { type: 'youtube_scroll', direction: 'down' };
  }

  // Direct YouTube URL or Video ID command (e.g., "https://youtu.be/..." or "youtube.com/watch?v=... চালাও")
  const directYt = parseYouTubeUrlOrId(
    raw.replace(/(?:প্লে\s*করো?|চালাও|খোলো?|ওপেন\s*করো?|play|open|watch)/giu, '').trim()
  );
  if (directYt && (directYt.videoId || directYt.playlistId)) {
    return { type: 'youtube_search', query: directYt.youtubeUrl };
  }

  // Captions / Subtitles Toggle
  if (/(?:সাবটাইটেল|ক্যাপশন|captions?|subtitles?|cc)/iu.test(raw)) {
    const disable = /(?:বন্ধ|অফ|হাইড|stop|off|disable|hide)/iu.test(raw);
    return { type: 'youtube_captions', enabled: !disable };
  }

  // Video Quality Control (1080p, 720p, 480p, 360p, Auto)
  if (/(?:কোয়ালিটি|রেজোলিউশন|quality|resolution|1080p|720p|480p|360p)/iu.test(raw)) {
    if (/1080|১০৮০|full\s*hd/i.test(raw)) return { type: 'youtube_quality', quality: 'hd1080' };
    if (/720|৭২০|hd/i.test(raw)) return { type: 'youtube_quality', quality: 'hd720' };
    if (/480|৪৮০/i.test(raw)) return { type: 'youtube_quality', quality: 'large' };
    if (/360|৩৬০/i.test(raw)) return { type: 'youtube_quality', quality: 'medium' };
    if (/(?:অটো|auto|default)/iu.test(raw)) return { type: 'youtube_quality', quality: 'default' };
  }

  // Restart video from beginning
  if (
    /(?:শুরু\s*থেকে\s*(?:চালাও|প্লে|শোনাও|দেখাও)|আবার\s*শুরু|restart\s*video|play\s*from\s*(?:start|beginning))/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_restart' };
  }

  // Save / Like or Remove Favorite track
  if (
    /(?:এই\s*(?:গান|ভিডিও)(?:টা|টি)?\s*(?:লাইক|সেভ|ফেভারিট)|ফেভারিট(?:ে)?\s*(?:রাখ|যোগ|অ্যাড|সেভ)|like\s*this\s*(?:video|song|track)|save\s*(?:this\s*)?(?:video|song|to\s*favorites)|remove\s*favorite|unlike\s*video)/iu.test(
      raw
    )
  ) {
    const remove = /(?:remove|unlike|হটাও|বাদ\s*দাও)/iu.test(raw);
    return { type: 'youtube_favorite', add: !remove };
  }

  // Clear Queue
  if (
    /(?:কিউ\s*(?:ক্লিয়ার|খালি|সাফ)\s*(?:কর|করো)?|প্লেলিস্ট\s*খালি|clear\s*(?:youtube\s*)?queue)/iu.test(
      raw
    )
  ) {
    return { type: 'youtube_clear_queue' };
  }

  // Select specific queue item by number (e.g. "2 নম্বর গান চালাও" / "play track 3")
  const trackIndexMatch =
    /(?:([০-৯]+|\d+)\s*(?:নম্বর|নং)\s*(?:গান|ভিডিও|ট্র্যাক)|(?:play|open)\s*(?:track|video|song|number)\s*(\d+))/iu.exec(
      raw
    );
  if (trackIndexMatch) {
    const num = parseSpokenNumber(trackIndexMatch[1] || trackIndexMatch[2] || '');
    if (num && num >= 1 && num <= 25) {
      return { type: 'youtube_select_index', index: Math.round(num) - 1 };
    }
  }

  // YouTube Browse Category Commands (Trending, Bangla Hits, Live News, Shorts, Tech, Cricket)
  if (
    /(?:ইউটিউব|youtube)/iu.test(raw) &&
    /(?:ট্রেন্ডিং|trending|ভাইরাল|শর্টস|shorts|লাইভ\s*নিউজ|live\s*news|ক্রিকেট|cricket|পডকাস্ট|podcast)/iu.test(
      raw
    )
  ) {
    let matchedId = 'trending';
    if (/শর্টস|shorts/iu.test(raw)) matchedId = 'shorts';
    else if (/লাইভ\s*নিউজ|live\s*news/iu.test(raw)) matchedId = 'live-news';
    else if (/ক্রিকেট|cricket/iu.test(raw)) matchedId = 'sports';
    else if (/পডকাস্ট|podcast/iu.test(raw)) matchedId = 'podcasts';
    const feed = YOUTUBE_CATEGORY_FEEDS.find((f) => f.id === matchedId) ?? YOUTUBE_CATEGORY_FEEDS[0];
    return {
      type: 'youtube_category',
      categoryId: feed.id,
      query: feed.query,
      label: feed.labelBn,
      hint: feed.categoryHint,
    };
  }

  // Seek to exact minute:second timestamp (e.g. "2 মিনিট 30 সেকেন্ডে যাও" or "jump to 1:45")
  const colonTsMatch = /(?:jump\s*to|seek\s*to|go\s*to)\s*(\d{1,2}):(\d{2})/i.exec(raw);
  if (colonTsMatch) {
    const secs = Number(colonTsMatch[1]) * 60 + Number(colonTsMatch[2]);
    if (Number.isFinite(secs) && secs >= 0) {
      return { type: 'youtube_seek_to', seconds: secs };
    }
  }
  const bnMinSecMatch =
    /(\d+|[০-৯]+)\s*(?:মিনিট|min(?:utes?)?)\s*(?:(\d+|[০-৯]+)\s*(?:সেকেন্ড|sec(?:onds?)?))?\s*(?:এ\s*যাও|তে\s*যাও|যাও|টানো)?/iu.exec(
      raw
    );
  if (bnMinSecMatch && /(?:যাও|টানো|go\s*to|jump|seek)/iu.test(raw)) {
    const mins = parseSpokenNumber(bnMinSecMatch[1]) ?? 0;
    const secs = bnMinSecMatch[2] ? parseSpokenNumber(bnMinSecMatch[2]) ?? 0 : 0;
    const total = Math.max(0, Math.round(mins * 60 + secs));
    if (total > 0) {
      return { type: 'youtube_seek_to', seconds: total };
    }
  }

  // YouTube Seek forward/backward
  const seekMatch =
    /(?:(forward|skip\s*ahead|আগে\s*যাও|সামনে\s*টানো|ফরওয়ার্ড|আগে\s*টানো)|(rewind|go\s*back|পেছনে\s*যাও|পিছনে\s*টানো|রিওয়াইন্ড|পিছিয়ে\s*দাও)).*?(\d+|[০-৯]+)?/iu.exec(
      raw
    ) ||
    /(\d+|[০-৯]+)\s*(?:সেকেন্ড|sec|seconds?)\s*(?:(আগে|সামনে|forward|ahead)|(পেছনে|পিছনে|back|rewind))/iu.exec(
      raw
    );
  if (
    seekMatch &&
    /(?:সেকেন্ড|sec|seconds?|forward|rewind|আগে\s*যাও|পেছনে\s*যাও|সামনে\s*টানো|পিছনে\s*টানো)/iu.test(
      raw
    )
  ) {
    const parsedNum = parseSpokenNumber(raw);
    const secs = parsedNum && parsedNum > 0 ? Math.min(300, parsedNum) : 10;
    const isBackward = /(?:rewind|back|পেছনে|পিছনে|রিওয়াইন্ড|পিছিয়ে)/iu.test(raw);
    return { type: 'youtube_seek', deltaSec: isBackward ? -secs : secs };
  }

  // Playback Speed
  if (/(?:স্পিড|playback\s*speed|speed)/iu.test(raw)) {
    if (/(?:নরমাল|normal|১x|1x)/iu.test(raw)) {
      return { type: 'youtube_speed', rate: 1 };
    }
    const num = parseSpokenNumber(raw);
    if (num !== null && num >= 0.25 && num <= 2.5) {
      return { type: 'youtube_speed', rate: Math.round(num * 100) / 100 };
    }
    if (/(?:ফাস্ট|দ্রুত|fast)/iu.test(raw)) return { type: 'youtube_speed', rate: 1.5 };
    if (/(?:স্লো|ধীরে|slow)/iu.test(raw)) return { type: 'youtube_speed', rate: 0.75 };
  }

  // Loop / Repeat
  if (/(?:রিপিট|লুপ|repeat|loop)/iu.test(raw)) {
    const disable = /(?:বন্ধ|অফ|stop|off|disable)/iu.test(raw);
    return { type: 'youtube_loop', enabled: !disable };
  }

  // Exact Volume % Set / Relative Increase / Decrease (YouTube & Sound)
  const mentionsVolume = /(?:ভলিউম|সাউন্ড|আওয়াজ|শব্দ|volume|sound|audio)/iu.test(raw);
  if (mentionsVolume) {
    const isFullVol = /(?:ফুল|সর্বোচ্চ|একশো|ম্যাক্স|full|max(?:imum)?)/iu.test(raw);
    const isHalfVol = /(?:অর্ধেক|হাফ|half)/iu.test(raw);
    const isDecrease = /(?:কমা|কমান|কমাও|কম|নিচে|ডাউন|কমিয়ে|decrease|lower|reduce|down|less|kam|कम)/iu.test(
      raw
    );
    const isIncrease = /(?:বাড়া|বাড়াও|বাড়ান|বেশি|উপরে|আপ|বাড়িয়ে|increase|raise|up|louder|more|badha|बढ़ा)/iu.test(
      raw
    );
    const isSet =
      /(?:রাখ|রাখো|রাখুন|সেট|কর|করো|করুন|পার্সেন্ট|শতাংশ|%|percent|set|to|keep|at)/iu.test(
        raw
      );
    const num = parseSpokenNumber(raw);

    if (isFullVol && !isDecrease) {
      return { type: 'youtube_volume_set', level: 100 };
    }
    if (isHalfVol && !isIncrease && !isDecrease) {
      return { type: 'youtube_volume_set', level: 50 };
    }
    if (isDecrease) {
      if (num !== null && num > 0 && num <= 100 && !/(?:পর্যন্ত|টু|to\s+\d)/i.test(raw)) {
        return { type: 'youtube_volume_down', amount: Math.round(num) };
      }
      return { type: 'youtube_volume_down' };
    }
    if (isIncrease) {
      if (num !== null && num > 0 && num <= 100 && !/(?:পর্যন্ত|টু|to\s+\d)/i.test(raw)) {
        return { type: 'youtube_volume_up', amount: Math.round(num) };
      }
      return { type: 'youtube_volume_up' };
    }
    if (isSet && num !== null) {
      return { type: 'youtube_volume_set', level: clampVolume(num) };
    }
  }

  // YouTube search commands (English, Bengali, Hindi)
  const ytSearchMatch =
    /^(?:search\s+youtube\s+(?:for\s+)?|youtube\s+search\s+(?:for\s+)?|play\s+(.+?)\s+on\s+youtube|find\s+(.+?)\s+on\s+youtube|watch\s+(.+?)\s+on\s+youtube)(.+)?$/i.exec(
      raw
    );
  if (ytSearchMatch) {
    const query = (
      ytSearchMatch[1] ||
      ytSearchMatch[2] ||
      ytSearchMatch[3] ||
      ytSearchMatch[4] ||
      ''
    ).trim();
    if (query) {
      return { type: 'youtube_search', query };
    }
  }

  const bnYtSearchMatch =
    /^(?:ইউটিউব(?:ে|-এ|\s+থেকে)?\s+(.+?)\s*(?:গান(?:টা|টি|গুলো)?|ভিডিও(?:টা|টি|গুলো)?)?\s*(?:সার্চ\s*করো?|সার্চ\s*করে\s*দাও|খুঁজে\s*দাও|খুঁজে\s*আন(?:ো|ুন)|প্লে\s*করো?|চালাও|দাও|দেখাও|বাজাও|শোনাও|খোলো?)|(.+?)\s+(?:গান(?:টা|টি|গুলো)?|ভিডিও(?:টা|টি|গুলো)?)\s+(?:ইউটিউব(?:ে|-এ)?\s*)?(?:প্লে\s*করো?|চালাও|দাও|বাজাও|শোনাও|সার্চ\s*করো?|সার্চ\s*করে\s*দাও|খুঁজে\s*দাও))$/iu.exec(
      raw
    );
  if (bnYtSearchMatch) {
    const query = (bnYtSearchMatch[1] || bnYtSearchMatch[2] || '')
      .replace(/^(?:ইউটিউবে|ইউটিউব-এ|ইউটিউব)\s*/iu, '')
      .replace(/[।?!,]+$/, '')
      .trim();
    if (query && !/^(?:ওপেন|খোলো?|চালু|বন্ধ|থামাও|হাইড|হিডেন|সেটিংস?)$/iu.test(query)) {
      return { type: 'youtube_search', query };
    }
  }

  if (/\b(open youtube|launch youtube)\b/.test(lower) || /(?:পুরো\s*)?ইউটিউব\s*(?:ওপেন|খোল|খুল|চালু|কন্ট্রোল)\s*(?:কর|করো|করুন)?/u.test(raw)) {
    return { type: 'youtube_open' };
  }
  if (/\b(next video|skip video|next track|next song)\b/.test(lower) || /(?:পরের\s*(?:গান|ভিডিও|ট্র্যাক)|নেক্সট\s*(?:গান|ভিডিও)|পরবর্তী\s*(?:গান|ভিডিও))/u.test(raw)) {
    return { type: 'youtube_next' };
  }
  if (/\b(previous video|prev video|previous track|previous song|go back video)\b/.test(lower) || /(?:আগের\s*(?:গান|ভিডিও|ট্র্যাক)|পূর্ববর্তী\s*(?:গান|ভিডিও)|প্রিভিয়াস)/u.test(raw)) {
    return { type: 'youtube_previous' };
  }
  if (/\b(pause video|pause youtube|stop video|pause music|pause song|stop music)\b/.test(lower) || /(?:গান|ভিডিও|ইউটিউব)\s*(?:পজ|থামাও|থামান|বন্ধ\s*করো?|স্টপ)/u.test(raw)) {
    return { type: 'youtube_pause' };
  }
  if (/\b(play video|resume video|play youtube|play music|play song|play songs)\b/.test(lower) || /(?:গান(?:গুলো|টা)?|ভিডিও|ইউটিউব|মিউজিক)\s*(?:প্লে\s*করো?|চালাও|বাজাও|শুরু\s*করো?)/u.test(raw)) {
    return { type: 'youtube_play' };
  }
  if (/\b(unmute|sound on)\b/.test(lower) || /(?:আনমিউট|সাউন্ড\s*অন|আওয়াজ\s*খোল)/u.test(raw)) {
    return { type: 'youtube_unmute' };
  }
  if (/\b(mute|silence audio|mute youtube)\b/.test(lower) || /(?:মিউট\s*কর|মিউট|সাউন্ড\s*বন্ধ)/u.test(raw)) {
    return { type: 'youtube_mute' };
  }
  if (/\b(volume up|increase volume|louder)\b/.test(lower)) {
    return { type: 'youtube_volume_up' };
  }
  if (/\b(volume down|decrease volume|quieter|lower volume)\b/.test(lower)) {
    return { type: 'youtube_volume_down' };
  }
  if (/\b(full\s*screen|exit full\s*screen)\b/.test(lower) || /(?:ফুল\s*স্ক্রিন)/u.test(raw)) {
    return { type: 'youtube_fullscreen' };
  }

  // Device controls
  if (/\b(turn on flashlight|flashlight on|torch on)\b/.test(lower)) {
    return { type: 'device_flashlight', on: true };
  }
  if (/\b(turn off flashlight|flashlight off|torch off)\b/.test(lower)) {
    return { type: 'device_flashlight', on: false };
  }
  if (/\b(brightness up|increase brightness|brighter)\b/.test(lower)) {
    return { type: 'device_brightness', delta: 15 };
  }
  if (/\b(brightness down|decrease brightness|dim screen)\b/.test(lower)) {
    return { type: 'device_brightness', delta: -15 };
  }
  if (/\b(battery status|battery level|check battery)\b/.test(lower)) {
    return { type: 'device_battery' };
  }
  if (/\b(storage info|storage status|check storage)\b/.test(lower)) {
    return { type: 'device_storage' };
  }

  // Live globe location & search commands (English, Bengali, Hindi)
  if (
    /\b(my live location|where am i live|find my location|show my location|current gps location)\b/.test(lower) ||
    /(আমার\s*(?:লাইভ\s*)?লোকেশন|আমার\s*বর্তমান\s*অবস্থান|আমি\s*এখন\s*কোথায়\s*লাইভ)/.test(raw) ||
    /(मेरी\s*लाइव\s*लोकेशन|मेरा\s*वर्तमान\s*स्थान|मेरी\s*लोकेशन\s*दिखाओ)/.test(raw)
  ) {
    return { type: 'globe_live_location' };
  }

  const enGlobeMatch =
    /^(?:search(?:\s+on)?\s+(?:the\s+)?globe\s+(?:for\s+)?|find\s+(.+?)\s+on\s+(?:the\s+)?globe|search\s+(.+?)\s+on\s+(?:the\s+)?globe|show\s+(.+?)\s+on\s+(?:the\s+)?globe|zoom\s+(?:in\s+)?to\s+|go\s+to\s+location\s+|locate\s+)(.+)?$/i.exec(
      raw
    );
  if (enGlobeMatch) {
    const query = (enGlobeMatch[1] || enGlobeMatch[2] || enGlobeMatch[3] || enGlobeMatch[4] || '')
      .replace(/^(?:for|the)\s+/i, '')
      .replace(/[?.!]+$/, '')
      .trim();
    if (query && !/\byoutube\b/i.test(query)) {
      return { type: 'globe_search', query };
    }
  }

  const bnGlobeMatch =
    /^(?:গ্লোবে\s+(.+?)(?:\s+(?:সার্চ|খুঁজে|দেখাও|খোঁজো|যাও).*)?|(.+?)\s+(?:গ্লোবে\s+)?(?:সার্চ\s*করো|সার্চ\s*করুন|খুঁজে\s*বের\s*করো|খুঁজে\s*দাও|লোকেশন\s*দেখাও|গ্লোবে\s*দেখাও))$/u.exec(
      raw
    );
  if (bnGlobeMatch) {
    const query = (bnGlobeMatch[1] || bnGlobeMatch[2] || '')
      .replace(/\s*(?:গ্লোবে|লোকেশন|নামটা|নাম)\s*$/u, '')
      .replace(/[।?!,]+$/, '')
      .trim();
    if (query && !/youtube|ইউটিউব/i.test(query)) {
      return { type: 'globe_search', query };
    }
  }

  const hiGlobeMatch =
    /^(?:ग्लोब\s*पर\s+(.+?)(?:\s+(?:खोजो|दिखाओ|सर्च).*)?|(.+?)\s+(?:ग्लोब\s*पर\s+)?(?:सर्च\s*करो|खोजो|लोकेशन\s*दिखाओ|ग्लोब\s*पर\s*दिखाओ))$/u.exec(
      raw
    );
  if (hiGlobeMatch) {
    const query = (hiGlobeMatch[1] || hiGlobeMatch[2] || '')
      .replace(/[।?!,]+$/, '')
      .trim();
    if (query && !/youtube|यूट्यूब/i.test(query)) {
      return { type: 'globe_search', query };
    }
  }

  // Screen navigation
  if (/\b(open chat|chat mode)\b/.test(lower)) {
    return { type: 'navigate', screen: 'chat' };
  }
  if (/\b(open vision|vision mode|camera mode)\b/.test(lower)) {
    return { type: 'navigate', screen: 'vision' };
  }
  if (/\b(open settings|settings)\b/.test(lower)) {
    return { type: 'navigate', screen: 'settings' };
  }
  if (/\b(open tools|tools mode)\b/.test(lower)) {
    return { type: 'navigate', screen: 'tools' };
  }
  if (
    /\b(open premium|premium\s*(?:mode|6\.3|upgrade)?|world\s*master\s*(?:pro\s*)?(?:ai\s*)?6\.3)\b/i.test(
      lower
    ) ||
    /(?:প্রিমিয়াম\s*(?:৬\.৩|আপগ্রেড|খোলো)|আপগ্রেড\s*খোলো|ওয়ার্ল্ড\s*মাস্টার\s*৬\.৩)/iu.test(
      raw
    )
  ) {
    return { type: 'navigate', screen: 'premium' };
  }
  if (
    /(?:chatgpt\s*astra|astra\s*(?:version\s*)?6\.3|অ্যাস্ট্রা\s*৬\.৩)/iu.test(raw) &&
    /(?:upgrade|switch|activate|select|enable|use|open|আপগ্রেড|চালু|সেট|দাও|করো)/iu.test(raw)
  ) {
    return { type: 'set_model', model: 'chatgpt-astra-6.3' };
  }
  if (
    /(?:gemini\s*4\s*hydrogen|gemini\s*hydrogen|gemini\s*deep|উন্নত\s*জেমিনি|বুদ্ধিমান\s*(?:জেমিনি|মডেল)|জেমিনি\s*৪\s*হাইড্রোজেন)/iu.test(
      raw
    )
  ) {
    return { type: 'set_model', model: 'gemini-4-hydrogen' };
  }
  if (/(?:gemini\s*4\s*flash|gemini\s*helium|জেমিনি\s*হিলিয়াম)/iu.test(raw)) {
    return { type: 'set_model', model: 'gemini-helium' };
  }
  if (
    /\b(custom\s*ai(?:\s*studio|\s*builder)?|open\s*(?:ai|code)\s*(?:studio|builder|runner)|(?:build|create|make|write|run|execute)\s+(?:a\s+|an\s+|my\s+(?:own\s+)?)?(?:ai|apps?|websites?|programs?|code|scripts?)|code\s*runner)\b/i.test(
      lower
    ) ||
    /(?:নিজের\s*(?:ai|এআই|অ্যাপ|এ্যাপস?|প্রোগ্রাম)\s*(?:বানাও|বানাবো|তৈরি|চালাও)|(?:ai|এআই|অ্যাপ(?:স)?|এ্যাপস?|ওয়েবসাইট|কোড|প্রোগ্রাম)\s*(?:বানাও|বানাতে\s*চাই|তৈরি\s*করো|লিখো|চালাও|রান\s*করো|স্টুডিও))/iu.test(
      raw
    )
  ) {
    return { type: 'navigate', screen: 'ai-studio' };
  }
  if (
    /\b(build\s+install\s*apps?|generate\s+install\s*apps?|install\s*apps(?:\s+folder)?|open\s+install\s*apps)\b/i.test(
      lower
    ) ||
    /(?:ইনস্টল\s*অ্যাপ(?:স)?|অ্যাপ(?:স)?\s*বিল্ড|নতুন\s*ফোল্ডারে\s*(?:অ্যাপ|ইনস্টল))/iu.test(
      raw
    )
  ) {
    return { type: 'navigate', screen: 'install-apps' };
  }
  if (
    /\b(open device control|device control|android\s*apk|build\s*apk|install\s*apk|download\s*apk)\b/i.test(
      lower
    ) ||
    /(?:অ্যান্ড্রয়েড\s*এপিকে|এপিকে\s*(?:বিল্ড|ইনস্টল|ডাউনলোড)|apk\s*(?:build|install))/iu.test(
      raw
    )
  ) {
    return { type: 'navigate', screen: 'device' };
  }

  return { type: 'ai_query', prompt: raw };
}

export interface SpeakerGateResult {
  micAllowed: boolean;
  reason: 'active' | 'ai_speaking' | 'echo_cooldown';
}

export function computeSpeakerGate(
  isSpeaking: boolean,
  lastSpeechEndedAt: number,
  now: number,
  speakerGuardEnabled = true,
  cooldownMs = 450
): SpeakerGateResult {
  if (!speakerGuardEnabled) {
    return { micAllowed: true, reason: 'active' };
  }
  if (isSpeaking) {
    return { micAllowed: false, reason: 'ai_speaking' };
  }
  if (lastSpeechEndedAt > 0 && now - lastSpeechEndedAt < cooldownMs) {
    return { micAllowed: false, reason: 'echo_cooldown' };
  }
  return { micAllowed: true, reason: 'active' };
}

export interface MouthFrame {
  openness: number; // 0 (closed) to 1 (wide open)
  width: number; // 0.85 to 1.15 horizontal stretch
  smile: number; // -0.2 to 0.8 curvature
}

export function getMouthFrame(
  amplitude: number,
  phase: number,
  isSpeaking: boolean,
  isHappy = false
): MouthFrame {
  const clampedAmp = Math.max(0, Math.min(1, amplitude));
  if (!isSpeaking) {
    return {
      openness: 0.04,
      width: isHappy ? 1.08 : 1.0,
      smile: isHappy ? 0.72 : 0.28,
    };
  }

  const wave = (Math.sin(phase * 1.7) + 1) * 0.5;
  const openness = Math.max(0.12, Math.min(0.95, clampedAmp * 0.72 + wave * 0.28));
  const width = 0.92 + Math.cos(phase * 1.1) * 0.12;
  const smile = 0.24 + (1 - openness) * 0.2;

  return { openness, width, smile };
}

export function buildSystemInstruction(
  settings: AppSettings,
  memories: MemoryItem[],
  markedLocationIds: string[] = [],
  invisibleMemoryBlock?: string,
  liveLocation?: LiveLocationSnapshot | null,
  liveWeatherBlock?: string
): string {
  const langMeta = getLanguageConfig(settings.language);
  const activeProfile = settings.activeFemaleProfileId
    ? BENGALI_FEMALE_PROFILES.find((p) => p.id === settings.activeFemaleProfileId)
    : undefined;
  const persona = ASSISTANT_PERSONAS[settings.assistantPersona || 'genius'] || ASSISTANT_PERSONAS.genius;

  const promptText =
    settings.voiceGender === 'female' && activeProfile
      ? activeProfile.systemPrompt
      : persona.systemPrompt;

  const characterBlock = buildCharacterPromptBlock(
    settings.voiceCharacterId,
    settings.emotionMoodId
  );

  const astraMasterBlock = getGptAstra63Directive({
    languageLabel: `${langMeta.label} (${langMeta.nativeLabel})`,
    webSearchEnabled: settings.webSearchEnabled,
    longTermMemoryEnabled: settings.longTermMemoryConsent,
    mode: 'chat',
  });

  const lines = characterBlock
    ? [
        astraMasterBlock,
        '',
        `[ACTIVE VOICE & CONVERSATION STYLE]`,
        `Keep voice-ready replies natural, warm, and free of raw markdown formatting when spoken. Respond in ${langMeta.label} (${langMeta.nativeLabel}) while preserving this voice character tone and ${GPT_ASTRA_63_IDENTITY} accuracy.`,
      ]
    : [
        astraMasterBlock,
        '',
        `[ACTIVE PERSONA STYLE]`,
        promptText,
        `Respond primarily in ${langMeta.label} (${langMeta.nativeLabel}) matching the user's language (fluent Bengali or English) and keeping spoken answers clear and natural.`,
      ];

  const voiceModeDirective = buildVoiceModeInstructionPatch(settings.voiceModeId);
  if (voiceModeDirective) {
    lines.push(voiceModeDirective);
  }

  if (characterBlock) {
    lines.push('', characterBlock);
  }

  const azVoiceBlock = buildAZVoicePromptBlock(settings.azVoiceId);
  if (azVoiceBlock) {
    lines.push('', azVoiceBlock);
  }

  if (settings.thinkingLevel === 'high') {
    lines.push(
      '',
      '[DEEP INTELLIGENT REASONING MODE]',
      'Analyze complex questions thoroughly step-by-step internally, verify logic/math/code carefully, distinguish verified facts from assumptions, and present clear, insightful, high-value answers.'
    );
  }

  if (settings.longTermMemoryConsent && memories.length > 0) {
    lines.push('User-consented long-term memory facts:');
    for (const mem of memories.slice(-12)) {
      lines.push(`- ${mem.content}`);
    }
  }

  if (invisibleMemoryBlock && invisibleMemoryBlock.trim()) {
    lines.push('', invisibleMemoryBlock);
  }

  lines.push(
    '',
    formatLiveDateTimeBlock(
      Date.now(),
      liveLocation?.timeZone || 'Asia/Kolkata',
      liveLocation
    )
  );

  if (liveWeatherBlock && liveWeatherBlock.trim()) {
    lines.push('', liveWeatherBlock);
  }

  lines.push('', formatGlobeLocationPromptBlock(markedLocationIds));

  return lines.join('\n');
}

export function extractMemoryCandidate(text: string): string | null {
  const trimmed = text.trim();
  const match = /^(?:remember(?:\s+that)?|note\s+that|save\s+to\s+memory)\s+(.+)$/i.exec(trimmed);
  if (match && match[1]) {
    return match[1].trim();
  }
  return null;
}

export function clampVolume(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getModelDisplayName(model: AppSettings['model']): string {
  switch (model) {
    case 'chatgpt-astra-6.3':
      return GPT_ASTRA_63_IDENTITY;
    case 'gemini-4-hydrogen':
      return 'Gemini 4 Hydrogen';
    case 'gemini-3.5-flash-lite':
      return 'Gemini Flash Lite';
    default:
      return 'Gemini 4 Flash';
  }
}

/**
 * Sanitizes markdown, emojis, asterisks, links, and symbols from AI text
 * so speech synthesis sounds completely natural and never stutters over symbols.
 */
export function sanitizeTextForSpeech(text: string): string {
  if (!text) return '';
  return text
    // Remove markdown code blocks and inline code
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    // Remove markdown links [title](url) -> title
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove URLs
    .replace(/https?:\/\/\S+/g, '')
    // Remove markdown headers
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold and italic markers
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    // Remove bullet points, numbered lists, blockquotes
    .replace(/^[\s*•\-–—>]+\s*/gm, '')
    .replace(/^\d+[\.\)]\s+/gm, '')
    // Remove decorative emojis and symbols
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E0}-\u{1F1FF}]/gu, '')
    // Remove technical punctuation symbols that cause speech synth hiccups
    .replace(/[#@$%^*_|\\]+/g, ' ')
    // Collapse multiple whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolves the precise TTS voice name according to the active female profile or persona.
 */
export function resolveSelectedVoice(
  settings: AppSettings
): FemaleStudioVoice {
  if (settings.azVoiceId) {
    const az = findAZVoiceById(settings.azVoiceId);
    if (az?.voiceId) {
      return az.voiceId;
    }
  }
  if (settings.voiceCharacterId) {
    const voiceCfg = getCharacterVoiceConfig(settings);
    if (voiceCfg.character) {
      return voiceCfg.voiceId;
    }
  }
  if (settings.activeFemaleProfileId) {
    const profile = BENGALI_FEMALE_PROFILES.find((p) => p.id === settings.activeFemaleProfileId);
    if (profile?.voiceId) return profile.voiceId;
  }
  if (settings.assistantPersona) {
    const persona = ASSISTANT_PERSONAS[settings.assistantPersona];
    if (persona?.voiceId) return persona.voiceId;
  }
  return settings.femaleVoiceId || 'Kore';
}

