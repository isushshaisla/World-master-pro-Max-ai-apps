import type { AppSettings, AssistantLanguage, AssistantPersona } from '../types/assistant';
import { BENGALI_FEMALE_PROFILES, type FemaleProfile } from '../data/femaleProfiles';
import { INFO_INDIA_FEMALE_VOICES } from '../data/infoIndiaFemaleVoices';
import { ASSISTANT_PERSONAS } from './assistantLogic';
import {
  EMOTION_MOODS,
  EMOTION_SOUL_ASSISTANT,
  NEW_27_BENGALI_VOICES,
  NEW_MODEL_ASSISTANTS,
  OLD_CLASSIC_ASSISTANTS,
  PREMIUM_SIGNATURE_ASSISTANT,
  PREMIUM_MANAGER_ASSISTANT,
  INFO_INDIA_ASSISTANT,
  VIRTUAL_VOICE_ASSISTANT,
  PREMIUM_VOICE_ASSISTANTS,
  applyCharacterSelectionPatch,
  buildCharacterIntroText,
  findCharacterById,
  getEmotionMoodById,
  type StudioVoiceName,
  type VoiceCharacter,
} from '../voice_universe/roster';
import {
  AZ_ALPHABET_VOICES,
  applyAZVoicePatch,
  buildAZVoiceIntro,
  findAZVoiceById,
  type AlphabetVoiceSpec,
} from '../az_voices/alphabetVoices';

export const FEMALE_STUDIO_VOICES = new Set<StudioVoiceName>([
  'Kore',
  'Aoede',
  'Leda',
  'Callirrhoe',
  'Autonoe',
  'Despina',
  'Sulafat',
  'Gacrux',
  'Vindemiatrix',
  'Achernar',
  'Laomedeia',
]);

export type UnifiedVoiceSource =
  | 'premium'
  | 'india-voices'
  | 'new-bn-27'
  | 'new-female'
  | 'classic-female'
  | 'emotion'
  | 'az-female'
  | 'profile-female';

export interface UnifiedVoiceSpeakPayload {
  text: string;
  voiceId: StudioVoiceName;
  speechRate: number;
  pitch: number;
  style: string;
}

export interface UnifiedVoiceEntry {
  key: string;
  id: string;
  gender: 'female' | 'male';
  source: UnifiedVoiceSource;
  nameBn: string;
  nameEn: string;
  subtitle: string;
  badge: string;
  voiceId: StudioVoiceName;
  speechRate: number;
  pitch: number;
  ttsStyle: string;
  character?: VoiceCharacter;
  azSpec?: AlphabetVoiceSpec;
  profile?: FemaleProfile;
}

const PROFILE_CATEGORY_TUNING: Record<
  FemaleProfile['category'],
  { speechRate: number; pitch: number; style: string }
> = {
  বুদ্ধিমত্তা: { speechRate: 0.95, pitch: 1.0, style: 'Crystal-clear digital studio intelligent Bengali female scholar voice: razor-sharp diction, calm poised melody, thoughtful clarity, accurate effortless delivery' },
  রাগী: { speechRate: 1.13, pitch: 1.07, style: 'Crystal-clear digital studio hot-angry fiery Bengali female voice: brisk sharp-edged impatience, sizzling intense attitude, passionate punch, yet gorgeous expressive vocal tone' },
  'হট মেজাজি': { speechRate: 1.03, pitch: 1.15, style: 'Crystal-clear digital studio glamorous hot-tempered Bengali diva voice: velvety bold confidence, dramatic flair, teasing sweet-hot tone completely distinct from shouting anger' },
  গ্রামীণ: { speechRate: 0.94, pitch: 1.06, style: 'Crystal-clear digital studio authentic Murshidabad rural Bengal young woman voice: sweet lively folk melody, intimate colloquial village warmth' },
  প্রফেশনাল: { speechRate: 0.99, pitch: 0.97, style: 'Crystal-clear digital studio executive corporate Bengali female leader voice: crisp diction, poised confidence, and calm gravitas' },
  রোমান্টিক: { speechRate: 0.92, pitch: 1.06, style: 'Crystal-clear digital studio romantic Bengali female voice: soft, affectionate, silky tender warmth with natural breathing' },
  কবিসুলভ: { speechRate: 0.9, pitch: 1.03, style: 'Crystal-clear digital studio poetic Bengali female narrator voice: lyrical, graceful, dreamy artistic rhythm' },
  'টেক-সেভি': { speechRate: 1.05, pitch: 1.09, style: 'Crystal-clear digital studio futuristic tech-savvy Bengali female voice: sharp, sleek, upbeat modern clarity' },
};

export function getProfileVoiceTuning(profile: FemaleProfile): {
  speechRate: number;
  pitch: number;
  style: string;
} {
  const base = PROFILE_CATEGORY_TUNING[profile.category] ?? PROFILE_CATEGORY_TUNING['বুদ্ধিমত্তা'];
  const idxNum = Number(profile.id.replace(/\D+/g, '')) || 0;
  // Tiny deterministic offset so each of the 40 profiles feels distinctly voiced
  const rateOffset = ((idxNum % 5) - 2) * 0.015;
  const pitchOffset = ((idxNum % 5) - 2) * 0.015;
  return {
    speechRate: Math.round(Math.max(0.85, Math.min(1.18, base.speechRate + rateOffset)) * 100) / 100,
    pitch: Math.round(Math.max(0.9, Math.min(1.2, base.pitch + pitchOffset)) * 100) / 100,
    style: `${base.style}, personalized as ${profile.name}`,
  };
}

export function buildProfileIntroText(
  profile: FemaleProfile,
  language: AssistantLanguage
): string {
  if (language === 'en') {
    return `Hello, my name is ${profile.name}. I am your ${profile.category} voice assistant. How can I help you?`;
  }
  if (language === 'hi') {
    return `नमस्ते, मेरा नाम ${profile.name} है। बताइए, मैं आपकी क्या मदद कर सकती हूँ?`;
  }
  return `নমস্কার, আমার নাম ${profile.name}। আমি আপনার ${profile.category} ভয়েস অ্যাসিস্ট্যান্ট। বলো, কীভাবে সাহায্য করতে পারি?`;
}

export function buildProfileSelectionPatch(profile: FemaleProfile): Partial<AppSettings> {
  const tuning = getProfileVoiceTuning(profile);
  return {
    activeFemaleProfileId: profile.id,
    femaleVoiceId: profile.voiceId,
    voiceGender: 'female',
    voiceCharacterId: undefined,
    azVoiceId: undefined,
    speechRate: tuning.speechRate,
  };
}

export function buildPersonaIntroText(
  personaId: AssistantPersona,
  language: AssistantLanguage
): string {
  const meta = ASSISTANT_PERSONAS[personaId] ?? ASSISTANT_PERSONAS.genius;
  if (language === 'en') {
    return `Hello, I am ${meta.title}. ${meta.subtitle}. Ready to talk!`;
  }
  if (language === 'hi') {
    return `नमस्ते, मैं ${meta.title} हूँ। बताइए, क्या बात करनी है?`;
  }
  return `নমস্কার, আমি ${meta.title}। বলো, কী কথা বলতে চাও?`;
}

export function buildPersonaSelectionPatch(personaId: AssistantPersona): Partial<AppSettings> {
  const meta = ASSISTANT_PERSONAS[personaId] ?? ASSISTANT_PERSONAS.genius;
  return {
    assistantPersona: personaId,
    voiceGender: 'female',
    femaleVoiceId: meta.voiceId,
    activeFemaleProfileId: '',
    voiceCharacterId: undefined,
    azVoiceId: undefined,
    speechRate: meta.speechRate,
  };
}

export function resolveNonCharacterVoiceTuning(settings: Partial<AppSettings>): {
  speechRate: number;
  pitch: number;
  style: string;
} | null {
  if (settings.activeFemaleProfileId) {
    const profile = BENGALI_FEMALE_PROFILES.find((p) => p.id === settings.activeFemaleProfileId);
    if (profile) {
      return getProfileVoiceTuning(profile);
    }
  }
  const persona = ASSISTANT_PERSONAS[settings.assistantPersona || 'genius'];
  if (persona) {
    return {
      speechRate: persona.speechRate,
      pitch: persona.pitch,
      style: persona.ttsStyle,
    };
  }
  return null;
}

export function buildUnifiedVoiceCatalog(): {
  female: UnifiedVoiceEntry[];
  male: UnifiedVoiceEntry[];
} {
  const female: UnifiedVoiceEntry[] = [];
  const male: UnifiedVoiceEntry[] = [];

  female.push({
    key: `char:${PREMIUM_SIGNATURE_ASSISTANT.id}`,
    id: PREMIUM_SIGNATURE_ASSISTANT.id,
    gender: 'female',
    source: 'premium',
    nameBn: PREMIUM_SIGNATURE_ASSISTANT.nameBn,
    nameEn: PREMIUM_SIGNATURE_ASSISTANT.nameEn,
    subtitle: PREMIUM_SIGNATURE_ASSISTANT.roleBn,
    badge: 'সিগনেচার প্রিমিয়াম',
    voiceId: PREMIUM_SIGNATURE_ASSISTANT.voiceId,
    speechRate: PREMIUM_SIGNATURE_ASSISTANT.speechRate,
    pitch: PREMIUM_SIGNATURE_ASSISTANT.pitch,
    ttsStyle: PREMIUM_SIGNATURE_ASSISTANT.ttsStyle,
    character: PREMIUM_SIGNATURE_ASSISTANT,
  });

  female.push({
    key: `char:${PREMIUM_MANAGER_ASSISTANT.id}`,
    id: PREMIUM_MANAGER_ASSISTANT.id,
    gender: 'female',
    source: 'premium',
    nameBn: PREMIUM_MANAGER_ASSISTANT.nameBn,
    nameEn: PREMIUM_MANAGER_ASSISTANT.nameEn,
    subtitle: PREMIUM_MANAGER_ASSISTANT.roleBn,
    badge: 'ম্যানেজার AI',
    voiceId: PREMIUM_MANAGER_ASSISTANT.voiceId,
    speechRate: PREMIUM_MANAGER_ASSISTANT.speechRate,
    pitch: PREMIUM_MANAGER_ASSISTANT.pitch,
    ttsStyle: PREMIUM_MANAGER_ASSISTANT.ttsStyle,
    character: PREMIUM_MANAGER_ASSISTANT,
  });

  female.push({
    key: `char:${INFO_INDIA_ASSISTANT.id}`,
    id: INFO_INDIA_ASSISTANT.id,
    gender: 'female',
    source: 'premium',
    nameBn: INFO_INDIA_ASSISTANT.nameBn,
    nameEn: INFO_INDIA_ASSISTANT.nameEn,
    subtitle: INFO_INDIA_ASSISTANT.roleBn,
    badge: 'Info India Pro',
    voiceId: INFO_INDIA_ASSISTANT.voiceId,
    speechRate: INFO_INDIA_ASSISTANT.speechRate,
    pitch: INFO_INDIA_ASSISTANT.pitch,
    ttsStyle: INFO_INDIA_ASSISTANT.ttsStyle,
    character: INFO_INDIA_ASSISTANT,
  });

  female.push({
    key: `char:${VIRTUAL_VOICE_ASSISTANT.id}`,
    id: VIRTUAL_VOICE_ASSISTANT.id,
    gender: 'female',
    source: 'premium',
    nameBn: VIRTUAL_VOICE_ASSISTANT.nameBn,
    nameEn: VIRTUAL_VOICE_ASSISTANT.nameEn,
    subtitle: VIRTUAL_VOICE_ASSISTANT.roleBn,
    badge: 'ভার্চুয়াল AI',
    voiceId: VIRTUAL_VOICE_ASSISTANT.voiceId,
    speechRate: VIRTUAL_VOICE_ASSISTANT.speechRate,
    pitch: VIRTUAL_VOICE_ASSISTANT.pitch,
    ttsStyle: VIRTUAL_VOICE_ASSISTANT.ttsStyle,
    character: VIRTUAL_VOICE_ASSISTANT,
  });

  for (const ch of INFO_INDIA_FEMALE_VOICES) {
    female.push({
      key: `char:${ch.id}`,
      id: ch.id,
      gender: 'female',
      source: 'india-voices',
      nameBn: ch.nameBn,
      nameEn: ch.nameEn,
      subtitle: ch.roleBn,
      badge: 'নারী কণ্ঠ',
      voiceId: ch.voiceId,
      speechRate: ch.speechRate,
      pitch: ch.pitch,
      ttsStyle: ch.ttsStyle,
      character: ch,
    });
  }

  for (const ch of PREMIUM_VOICE_ASSISTANTS) {
    female.push({
      key: `char:${ch.id}`,
      id: ch.id,
      gender: 'female',
      source: 'premium',
      nameBn: ch.nameBn,
      nameEn: ch.nameEn,
      subtitle: ch.roleBn,
      badge: 'প্রিমিয়াম',
      voiceId: ch.voiceId,
      speechRate: ch.speechRate,
      pitch: ch.pitch,
      ttsStyle: ch.ttsStyle,
      character: ch,
    });
  }

  for (const ch of NEW_27_BENGALI_VOICES) {
    female.push({
      key: `char:${ch.id}`,
      id: ch.id,
      gender: 'female',
      source: 'new-bn-27',
      nameBn: ch.nameBn,
      nameEn: ch.nameEn,
      subtitle: ch.roleBn,
      badge: 'বাংলা AI',
      voiceId: ch.voiceId,
      speechRate: ch.speechRate,
      pitch: ch.pitch,
      ttsStyle: ch.ttsStyle,
      character: ch,
    });
  }

  for (const ch of NEW_MODEL_ASSISTANTS) {
    female.push({
      key: `char:${ch.id}`,
      id: ch.id,
      gender: 'female',
      source: 'new-female',
      nameBn: ch.nameBn,
      nameEn: ch.nameEn,
      subtitle: ch.roleBn,
      badge: 'New AI',
      voiceId: ch.voiceId,
      speechRate: ch.speechRate,
      pitch: ch.pitch,
      ttsStyle: ch.ttsStyle,
      character: ch,
    });
  }

  for (const ch of OLD_CLASSIC_ASSISTANTS) {
    if (ch.gender !== 'female') continue;
    female.push({
      key: `char:${ch.id}`,
      id: ch.id,
      gender: 'female',
      source: 'classic-female',
      nameBn: ch.nameBn,
      nameEn: ch.nameEn,
      subtitle: ch.roleBn,
      badge: 'Classic',
      voiceId: ch.voiceId,
      speechRate: ch.speechRate,
      pitch: ch.pitch,
      ttsStyle: ch.ttsStyle,
      character: ch,
    });
  }

  // Emotion Soul Assistant (female)
  female.push({
    key: `char:${EMOTION_SOUL_ASSISTANT.id}`,
    id: EMOTION_SOUL_ASSISTANT.id,
    gender: 'female',
    source: 'emotion',
    nameBn: EMOTION_SOUL_ASSISTANT.nameBn,
    nameEn: EMOTION_SOUL_ASSISTANT.nameEn,
    subtitle: EMOTION_SOUL_ASSISTANT.roleBn,
    badge: 'Emotion',
    voiceId: EMOTION_SOUL_ASSISTANT.voiceId,
    speechRate: EMOTION_SOUL_ASSISTANT.speechRate,
    pitch: EMOTION_SOUL_ASSISTANT.pitch,
    ttsStyle: EMOTION_SOUL_ASSISTANT.ttsStyle,
    character: EMOTION_SOUL_ASSISTANT,
  });

  // A–Z Letter Voices (strictly female)
  for (const spec of AZ_ALPHABET_VOICES) {
    if (spec.gender !== 'female') continue;
    female.push({
      key: `az:${spec.id}`,
      id: spec.id,
      gender: 'female',
      source: 'az-female',
      nameBn: `${spec.letter} · ${spec.nameBn}`,
      nameEn: `${spec.letter} · ${spec.nameEn}`,
      subtitle: `${spec.voiceId} · Letter Voice`,
      badge: spec.letter,
      voiceId: spec.voiceId,
      speechRate: spec.speechRate,
      pitch: spec.pitch,
      ttsStyle: spec.ttsStyle,
      azSpec: spec,
    });
  }

  // 40 Bengali Female Profiles
  for (const p of BENGALI_FEMALE_PROFILES) {
    const tuning = getProfileVoiceTuning(p);
    female.push({
      key: `profile:${p.id}`,
      id: p.id,
      gender: 'female',
      source: 'profile-female',
      nameBn: p.name,
      nameEn: p.name,
      subtitle: p.description,
      badge: p.category,
      voiceId: p.voiceId,
      speechRate: tuning.speechRate,
      pitch: tuning.pitch,
      ttsStyle: tuning.style,
      profile: p,
    });
  }

  return { female, male };
}

export function selectUnifiedVoice(
  entry: UnifiedVoiceEntry,
  language: AssistantLanguage,
  emotionMoodId?: string
): { patch: Partial<AppSettings>; speak: UnifiedVoiceSpeakPayload } {
  if (entry.character) {
    const moodId =
      entry.character.category === 'emotion' ? emotionMoodId || EMOTION_MOODS[0].id : undefined;
    const mood = entry.character.category === 'emotion' ? getEmotionMoodById(moodId) : undefined;
    return {
      patch: {
        ...applyCharacterSelectionPatch(entry.character, moodId),
        voiceGender: entry.gender,
      },
      speak: {
        text: buildCharacterIntroText(entry.character, language, moodId),
        voiceId: entry.character.voiceId,
        speechRate: mood ? mood.speechRate : entry.character.speechRate,
        pitch: mood ? mood.pitch : entry.character.pitch,
        style: mood ? mood.ttsStyle : entry.character.ttsStyle,
      },
    };
  }

  if (entry.azSpec) {
    return {
      patch: applyAZVoicePatch(entry.azSpec),
      speak: {
        text: buildAZVoiceIntro(entry.azSpec, language),
        voiceId: entry.azSpec.voiceId,
        speechRate: entry.azSpec.speechRate,
        pitch: entry.azSpec.pitch,
        style: entry.azSpec.ttsStyle,
      },
    };
  }

  const profile = entry.profile ?? BENGALI_FEMALE_PROFILES[0];
  const tuning = getProfileVoiceTuning(profile);
  return {
    patch: buildProfileSelectionPatch(profile),
    speak: {
      text: buildProfileIntroText(profile, language),
      voiceId: profile.voiceId,
      speechRate: tuning.speechRate,
      pitch: tuning.pitch,
      style: tuning.style,
    },
  };
}

export function getActiveVoiceKey(settings: Partial<AppSettings>): string {
  if (settings.azVoiceId && findAZVoiceById(settings.azVoiceId)) {
    return `az:${settings.azVoiceId}`;
  }
  if (settings.voiceCharacterId && findCharacterById(settings.voiceCharacterId)) {
    return `char:${settings.voiceCharacterId}`;
  }
  if (settings.voiceGender === 'female' && settings.activeFemaleProfileId) {
    return `profile:${settings.activeFemaleProfileId}`;
  }
  return '';
}

export function getActiveVoiceDisplay(settings: Partial<AppSettings>): {
  label: string;
  gender: 'female' | 'male';
  voiceId: StudioVoiceName;
  speakPayload: UnifiedVoiceSpeakPayload;
} {
  const lang = settings.language || 'bn';
  if (settings.azVoiceId) {
    const az = findAZVoiceById(settings.azVoiceId);
    if (az) {
      return {
        label: `${az.letter} · ${lang === 'bn' ? az.nameBn : az.nameEn}`,
        gender: az.gender,
        voiceId: az.voiceId,
        speakPayload: {
          text: buildAZVoiceIntro(az, lang),
          voiceId: az.voiceId,
          speechRate: az.speechRate,
          pitch: az.pitch,
          style: az.ttsStyle,
        },
      };
    }
  }

  if (settings.voiceCharacterId) {
    const ch = findCharacterById(settings.voiceCharacterId);
    if (ch) {
      const mood = ch.category === 'emotion' ? getEmotionMoodById(settings.emotionMoodId) : undefined;
      return {
        label: lang === 'bn' ? ch.nameBn : ch.nameEn,
        gender: ch.gender,
        voiceId: ch.voiceId,
        speakPayload: {
          text: buildCharacterIntroText(ch, lang, settings.emotionMoodId),
          voiceId: ch.voiceId,
          speechRate: mood ? mood.speechRate : ch.speechRate,
          pitch: mood ? mood.pitch : ch.pitch,
          style: mood ? mood.ttsStyle : ch.ttsStyle,
        },
      };
    }
  }

  if (settings.activeFemaleProfileId) {
    const profile = BENGALI_FEMALE_PROFILES.find((p) => p.id === settings.activeFemaleProfileId);
    if (profile) {
      const tuning = getProfileVoiceTuning(profile);
      return {
        label: profile.name,
        gender: 'female',
        voiceId: profile.voiceId,
        speakPayload: {
          text: buildProfileIntroText(profile, lang),
          voiceId: profile.voiceId,
          speechRate: tuning.speechRate,
          pitch: tuning.pitch,
          style: tuning.style,
        },
      };
    }
  }

  const persona = ASSISTANT_PERSONAS[settings.assistantPersona || 'genius'] || ASSISTANT_PERSONAS.genius;
  const personaVoice: StudioVoiceName = persona.voiceId;
  return {
    label: persona.title,
    gender: 'female',
    voiceId: personaVoice,
    speakPayload: {
      text: buildPersonaIntroText(persona.id, lang),
      voiceId: personaVoice,
      speechRate: persona.speechRate,
      pitch: persona.pitch,
      style: persona.ttsStyle,
    },
  };
}
