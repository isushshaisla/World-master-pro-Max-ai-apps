import type {
  AssistantLanguage,
  CustomAiAgent,
  FemaleStudioVoice,
  GeminiModelId,
} from '../types/assistant';

export type StudioPromptIntent = 'custom-ai' | 'website' | 'mobile-app' | 'code-program';
export type StudioPromptModeChoice = 'auto' | StudioPromptIntent;

export const ALLOWED_STUDIO_VOICES: FemaleStudioVoice[] = [
  'Kore',
  'Gacrux',
  'Leda',
  'Sulafat',
  'Callirrhoe',
  'Aoede',
];

export function detectStudioPromptIntent(
  prompt: string,
  choice: StudioPromptModeChoice = 'auto'
): StudioPromptIntent {
  if (choice !== 'auto') return choice;
  const raw = (prompt || '').trim();
  const lower = raw.toLowerCase();

  const wantsWebsite =
    /\b(website|web\s*page|landing\s*page|portfolio\s*site|e-?commerce\s*site|blog\s*site)\b/i.test(
      lower
    ) || /(?:ওয়েবসাইট|ওয়েব\s*পেজ|পোর্টফোলিও\s*সাইট|ব্লগ\s*সাইট)/iu.test(raw);

  const wantsCode =
    /\b(program|script|algorithm|console\.log|javascript\s*code|run\s*code|write\s*code|coding)\b/i.test(
      lower
    ) || /(?:প্রোগ্রাম|স্ক্রিপ্ট|কোড\s*(?:লিখো|লিখে|চালাও|বানাও)|অ্যালগরিদম)/iu.test(raw);

  const wantsCustomAi =
    /\b(ai\s*(?:agent|assistant|bot|tutor|helper|friend|coach)|chatbot|custom\s*ai|my\s*own\s*ai)\b/i.test(
      lower
    ) ||
    /(?:(?:একটি|একটা|নিজের|আমার)\s*ai|ai\s*(?:বানাও|বানাবো|তৈরি)|এআই\s*(?:বানাও|তৈরি)|চ্যাটবট|সহকারী\s*ai|টিউটর\s*ai|বন্ধু\s*ai)/iu.test(
      raw
    );

  if (wantsWebsite && !wantsCustomAi) return 'website';
  if (wantsCode && !wantsWebsite) return 'code-program';
  if (wantsCustomAi) return 'custom-ai';
  if (wantsWebsite) return 'website';
  return 'mobile-app';
}

export function buildCustomAiCreatorSystemInstruction(language: AssistantLanguage): string {
  const defaultLang = language === 'hi' ? 'hi' : language === 'en' ? 'en' : 'bn';
  return [
    'You are an AI Architect that converts a user natural-language idea into a complete Custom AI Agent configuration.',
    'Return ONLY a valid JSON object (optionally wrapped in ```json) matching this exact schema:',
    '{',
    '  "name": "Short creative name for the AI (max 40 chars)",',
    '  "roleTitle": "Short clear role subtitle (max 60 chars)",',
    `  "language": "${defaultLang}" | "bn" | "en" | "hi",`,
    '  "voiceId": "Kore" | "Gacrux" | "Leda" | "Sulafat" | "Callirrhoe" | "Aoede",',
    '  "thinkingLevel": "high" | "medium" | "low",',
    '  "systemPrompt": "Detailed, expert behavioral instructions defining personality, tone, capabilities, and rules.",',
    '  "knowledgeNotes": "Specific domain facts, structured rules, and examples mentioned by the user.",',
    '  "welcomeMessage": "Friendly first greeting message this AI will show on the phone screen.",',
    '  "accentColor": "cyan" | "emerald" | "rose" | "amber",',
    '  "webSearchEnabled": true',
    '}',
    'Match the language requested by the user prompt accurately.',
  ].join('\n');
}

export function parseGeneratedCustomAiJson(
  rawText: string,
  fallbackPrompt: string,
  model: GeminiModelId,
  defaultLanguage: AssistantLanguage
): CustomAiAgent {
  const now = Date.now();
  let cleaned = (rawText || '').trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fence && fence[1]) {
    cleaned = fence[1].trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  let parsed: Record<string, unknown> = {};
  try {
    const obj = JSON.parse(cleaned);
    if (obj && typeof obj === 'object') {
      parsed = obj as Record<string, unknown>;
    }
  } catch {
    // fallback gracefully using prompt details
  }

  const pickStr = (key: string, maxLen: number, fallback: string) => {
    const v = parsed[key];
    return typeof v === 'string' && v.trim() ? v.trim().slice(0, maxLen) : fallback;
  };

  const langVal: AssistantLanguage =
    parsed.language === 'en' || parsed.language === 'hi' || parsed.language === 'bn'
      ? parsed.language
      : defaultLanguage;

  const voiceVal: FemaleStudioVoice = ALLOWED_STUDIO_VOICES.includes(
    parsed.voiceId as FemaleStudioVoice
  )
    ? (parsed.voiceId as FemaleStudioVoice)
    : 'Kore';

  const thinkingVal =
    parsed.thinkingLevel === 'low' ||
    parsed.thinkingLevel === 'medium' ||
    parsed.thinkingLevel === 'high'
      ? parsed.thinkingLevel
      : 'high';

  const accentVal =
    parsed.accentColor === 'emerald' ||
    parsed.accentColor === 'rose' ||
    parsed.accentColor === 'amber'
      ? parsed.accentColor
      : 'cyan';

  return {
    id: `custom-ai-${now}`,
    name: pickStr('name', 50, fallbackPrompt.slice(0, 32) || 'আমার তৈরি AI'),
    roleTitle: pickStr('roleTitle', 70, 'কাস্টম ব্যক্তিগত AI সহকারী'),
    language: langVal,
    voiceId: voiceVal,
    model,
    thinkingLevel: thinkingVal,
    systemPrompt: pickStr(
      'systemPrompt',
      900,
      `তুমি "${fallbackPrompt.trim()}" কাজের জন্য তৈরি বিশেষজ্ঞ AI সহকারী। সহজ ও নির্ভুলভাবে সাহায্য করো।`
    ),
    knowledgeNotes: pickStr('knowledgeNotes', 600, fallbackPrompt.trim()),
    welcomeMessage: pickStr(
      'welcomeMessage',
      200,
      'হ্যালো! তোমার দেওয়া নির্দেশনা অনুযায়ী আমি তৈরি আছি। কী সাহায্য করতে পারি?'
    ),
    webSearchEnabled: parsed.webSearchEnabled !== false,
    accentColor: accentVal,
    createdAt: now,
    updatedAt: now,
  };
}
