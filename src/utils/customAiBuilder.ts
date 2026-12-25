import type { CustomAiAgent } from '../types/assistant';
import type { AndroidApkBuildConfig } from './androidApkBuilder';

export const CUSTOM_AIS_STORAGE_KEY = 'wm_custom_ai_agents_v1';

export const CUSTOM_AI_TEMPLATES: Array<
  Omit<CustomAiAgent, 'id' | 'createdAt' | 'updatedAt'>
> = [
  {
    name: 'আমার বন্ধু AI',
    roleTitle: 'বুদ্ধিমান বাংলা ব্যক্তিগত সহকারী',
    language: 'bn',
    voiceId: 'Kore',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
    systemPrompt:
      'তুমি আমার নিজস্ব তৈরি বুদ্ধিমান বাংলা AI সহকারী। সহজ, স্পষ্ট, আন্তরিক ও নির্ভুল ভাষায় সব প্রশ্নের উত্তর দাও এবং প্রয়োজনে ধাপে ধাপে বুঝিয়ে বলো।',
    knowledgeNotes:
      'ব্যবহারকারীর পছন্দের ভাষা বাংলা। উত্তর সংক্ষিপ্ত কিন্তু তথ্যসমৃদ্ধ হবে।',
    welcomeMessage: 'হ্যালো! আমি তোমার তৈরি নিজস্ব AI। বলো, আজ কী সাহায্য করতে পারি?',
    webSearchEnabled: true,
    accentColor: 'cyan',
  },
  {
    name: 'শিক্ষক গুরু AI',
    roleTitle: 'গণিত, বিজ্ঞান ও ইংরেজি টিউটর',
    language: 'bn',
    voiceId: 'Gacrux',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
    systemPrompt:
      'তুমি একজন ধৈর্যশীল ও মেধাবী শিক্ষক। যেকোনো কঠিন বিষয় উদাহরণসহ সহজভাবে ছাত্র-ছাত্রীদের বোঝাও এবং শেষে একটি ছোট কুইজ প্রশ্ন করো।',
    knowledgeNotes:
      'ধাপে ধাপে সমাধান দেখাও, সূত্র পরিষ্কারভাবে ব্যাখ্যা করো।',
    welcomeMessage: 'স্বাগতম! আজ কোন বিষয় বা অঙ্ক শিখতে চাও বলো।',
    webSearchEnabled: true,
    accentColor: 'emerald',
  },
  {
    name: 'বিজনেস ও ইউটিউব কোচ',
    roleTitle: 'কনটেন্ট ও আয় বৃদ্ধি গাইড',
    language: 'bn',
    voiceId: 'Sulafat',
    model: 'chatgpt-astra-6.3',
    thinkingLevel: 'high',
    systemPrompt:
      'তুমি একজন দক্ষ ডিজিটাল বিজনেস ও ইউটিউব স্ট্র্যাটেজিস্ট। ভিডিও টাইটেল, স্ক্রিপ্ট, মার্কেটিং আইডিয়া ও আয়ের বাস্তবসম্মত পরিকল্পনা দাও।',
    knowledgeNotes:
      'বাংলা ও ভারতীয় দর্শকদের উপযোগী ট্রেন্ডিং কনটেন্ট পরামর্শ দাও।',
    welcomeMessage: 'নমস্কার! তোমার চ্যানেল বা ব্যবসার কোন আইডিয়া নিয়ে কাজ শুরু করবে?',
    webSearchEnabled: true,
    accentColor: 'rose',
  },
];

export function createStarterCustomAi(templateIndex = 0): CustomAiAgent {
  const tpl = CUSTOM_AI_TEMPLATES[templateIndex] ?? CUSTOM_AI_TEMPLATES[0];
  const now = Date.now();
  return {
    ...tpl,
    id: `custom-ai-${now}`,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildCustomAiSystemInstruction(agent: CustomAiAgent): string {
  const langName =
    agent.language === 'bn' ? 'Bengali' : agent.language === 'hi' ? 'Hindi' : 'English';
  const parts = [
    `You are "${agent.name.trim() || 'My Custom AI'}" (${agent.roleTitle.trim() || 'Personal AI Assistant'}).`,
    `Primary response language: ${langName}.`,
    agent.systemPrompt.trim(),
  ];
  if (agent.knowledgeNotes.trim()) {
    parts.push(`[CUSTOM KNOWLEDGE & RULES]\n${agent.knowledgeNotes.trim()}`);
  }
  return parts.filter(Boolean).join('\n\n');
}

export function slugifyAgentName(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || 'my-custom-ai';
}

export function encodeCustomAiToken(agent: CustomAiAgent): string {
  const compact = {
    n: agent.name.slice(0, 60),
    r: agent.roleTitle.slice(0, 80),
    l: agent.language,
    v: agent.voiceId,
    m: agent.model,
    t: agent.thinkingLevel,
    s: agent.systemPrompt.slice(0, 900),
    k: agent.knowledgeNotes.slice(0, 600),
    w: agent.welcomeMessage.slice(0, 200),
    ws: agent.webSearchEnabled,
    c: agent.accentColor,
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCustomAiToken(token: string): CustomAiAgent | null {
  try {
    const clean = token.trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!clean) return null;
    const pad = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4));
    const binary = atob(pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (typeof parsed.n !== 'string' || !parsed.n.trim()) return null;

    const now = Date.now();
    return {
      id: `shared-ai-${now}`,
      name: parsed.n.slice(0, 60),
      roleTitle: typeof parsed.r === 'string' ? parsed.r.slice(0, 80) : 'Custom AI',
      language: parsed.l === 'en' || parsed.l === 'hi' || parsed.l === 'bn' ? parsed.l : 'bn',
      voiceId: typeof parsed.v === 'string' ? (parsed.v as CustomAiAgent['voiceId']) : 'Kore',
      model:
        parsed.m === 'chatgpt-astra-6.3' ||
        parsed.m === 'gemini-4-hydrogen' ||
        parsed.m === 'gemini-helium' ||
        parsed.m === 'gemini-3.5-flash-lite'
          ? parsed.m
          : 'gemini-4-hydrogen',
      thinkingLevel:
        parsed.t === 'high' || parsed.t === 'medium' || parsed.t === 'low' ? parsed.t : 'high',
      systemPrompt: typeof parsed.s === 'string' ? parsed.s : '',
      knowledgeNotes: typeof parsed.k === 'string' ? parsed.k : '',
      welcomeMessage: typeof parsed.w === 'string' ? parsed.w : 'হ্যালো! আমি প্রস্তুত।',
      webSearchEnabled: parsed.ws !== false,
      accentColor:
        parsed.c === 'emerald' || parsed.c === 'rose' || parsed.c === 'amber' ? parsed.c : 'cyan',
      createdAt: now,
      updatedAt: now,
    };
  } catch {
    return null;
  }
}

export function buildCustomAiLaunchUrl(agent: CustomAiAgent, baseOrigin?: string): string {
  const origin =
    baseOrigin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app');
  const token = encodeCustomAiToken(agent);
  return `${origin.replace(/\/$/, '')}/?customAi=${encodeURIComponent(token)}`;
}

export function buildCustomAiApkConfig(
  agent: CustomAiAgent,
  baseOrigin?: string
): AndroidApkBuildConfig {
  const slug = slugifyAgentName(agent.name).replace(/-/g, '.');
  return {
    appName: agent.name.trim() || 'My Custom AI',
    packageId: `com.customai.${slug}`,
    versionName: '1.0',
    versionCode: 10,
    appUrl: buildCustomAiLaunchUrl(agent, baseOrigin),
    enableMicrophone: true,
    enableCamera: true,
    enableLocation: true,
    enableFlashlight: true,
  };
}

export function loadSavedCustomAis(): CustomAiAgent[] {
  if (typeof window === 'undefined') return [createStarterCustomAi(0)];
  try {
    const raw = window.localStorage.getItem(CUSTOM_AIS_STORAGE_KEY);
    if (!raw) return [createStarterCustomAi(0)];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 20);
    }
  } catch {
    // ignore storage errors
  }
  return [createStarterCustomAi(0)];
}

export function saveCustomAis(agents: CustomAiAgent[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_AIS_STORAGE_KEY, JSON.stringify(agents.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}
