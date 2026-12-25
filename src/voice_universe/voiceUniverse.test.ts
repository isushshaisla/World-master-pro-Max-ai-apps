import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_VOICE_CHARACTERS,
  EMOTION_MOODS,
  EMOTION_SOUL_ASSISTANT,
  INFO_INDIA_ASSISTANT,
  NEW_27_BENGALI_VOICES,
  NEW_MODEL_ASSISTANTS,
  OLD_CLASSIC_ASSISTANTS,
  PREMIUM_MANAGER_ASSISTANT,
  PREMIUM_SIGNATURE_ASSISTANT,
  PREMIUM_VOICE_ASSISTANTS,
  VIRTUAL_VOICE_ASSISTANT,
  applyCharacterSelectionPatch,
  buildCharacterIntroText,
  buildCharacterPromptBlock,
  findCharacterById,
  getCharacterVoiceConfig,
} from './roster';
import { INFO_INDIA_FEMALE_VOICES } from '../data/infoIndiaFemaleVoices';

const ALLOWED_MODELS = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

const ALLOWED_FEMALE_VOICES = new Set([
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

test('roster contains signature, manager AI, info india, virtual voice assistant, 10 premium, 27 new Bengali, 15 new-model, 10 classic female, and 1 emotion soul assistant (67 unique female total)', () => {
  assert.equal(PREMIUM_SIGNATURE_ASSISTANT.category, 'premium');
  assert.equal(PREMIUM_MANAGER_ASSISTANT.category, 'premium');
  assert.equal(INFO_INDIA_ASSISTANT.category, 'premium');
  assert.equal(VIRTUAL_VOICE_ASSISTANT.category, 'premium');
  assert.equal(PREMIUM_VOICE_ASSISTANTS.length, 10);
  assert.equal(NEW_27_BENGALI_VOICES.length, 27);
  assert.equal(NEW_MODEL_ASSISTANTS.length, 15);
  assert.equal(OLD_CLASSIC_ASSISTANTS.length, 10);
  assert.equal(EMOTION_SOUL_ASSISTANT.category, 'emotion');
  assert.equal(ALL_VOICE_CHARACTERS.length, 67);

  const ids = new Set(ALL_VOICE_CHARACTERS.map((c) => c.id));
  const namesEn = new Set(ALL_VOICE_CHARACTERS.map((c) => c.nameEn));
  const namesBn = new Set(ALL_VOICE_CHARACTERS.map((c) => c.nameBn));
  assert.equal(ids.size, 67);
  assert.equal(namesEn.size, 67);
  assert.equal(namesBn.size, 67);
});

test('all 67 characters are strictly female, map to real Gemini models and 11 female voices (zero Zephyr, Erinome, or male), and have distinct logo specs', () => {
  const logoSignatures = new Set<string>();
  for (const ch of ALL_VOICE_CHARACTERS) {
    assert.equal(ch.gender, 'female', `${ch.nameEn} must be female`);
    assert.ok(ALLOWED_MODELS.has(ch.model), `Invalid model ${ch.model}`);
    assert.notEqual(ch.voiceId as string, 'Zephyr', `${ch.nameEn} must not use Zephyr`);
    assert.notEqual(ch.voiceId as string, 'Erinome', `${ch.nameEn} must not use Erinome`);
    assert.ok(ALLOWED_FEMALE_VOICES.has(ch.voiceId), `Invalid female voice ${ch.voiceId}`);
    assert.ok(ch.speechRate >= 0.8 && ch.speechRate <= 1.25);
    assert.ok(ch.logo.monogram.length >= 1);
    const sig = `${ch.logo.frame}-${ch.logo.motif}-${ch.logo.monogram}`;
    logoSignatures.add(sig);
  }
  assert.equal(logoSignatures.size, 67, 'Every assistant must have a unique logo signature');
});

test('all 14 premium assistants (signature + manager AI + info india + virtual + 10) have distinct rates, pitches, and styles', () => {
  const allPremium = [
    PREMIUM_SIGNATURE_ASSISTANT,
    PREMIUM_MANAGER_ASSISTANT,
    INFO_INDIA_ASSISTANT,
    VIRTUAL_VOICE_ASSISTANT,
    ...PREMIUM_VOICE_ASSISTANTS,
  ];
  const rates = new Set<number>();
  const pitches = new Set<number>();
  const styles = new Set<string>();
  for (const ch of allPremium) {
    assert.equal(ch.category, 'premium');
    assert.equal(ch.gender, 'female');
    assert.ok(ALLOWED_FEMALE_VOICES.has(ch.voiceId));
    assert.doesNotMatch(ch.id, /^human-/);
    rates.add(ch.speechRate);
    pitches.add(ch.pitch);
    styles.add(ch.ttsStyle);
  }
  assert.equal(rates.size, 14, 'All 14 premium voices must have distinct speech rates');
  assert.equal(pitches.size, 14, 'All 14 premium voices must have distinct pitches');
  assert.equal(styles.size, 14, 'All 14 premium voices must have distinct vocal styles');
  assert.equal(PREMIUM_MANAGER_ASSISTANT.webSearchEnabled, true);
  assert.equal(INFO_INDIA_ASSISTANT.webSearchEnabled, true);
  assert.equal(VIRTUAL_VOICE_ASSISTANT.webSearchEnabled, true);
});

test('all 27 new Bengali voices are female, thoughtful (medium/high thinking), and uniquely tuned', () => {
  const rates = new Set<number>();
  const pitches = new Set<number>();
  const styles = new Set<string>();
  for (const ch of NEW_27_BENGALI_VOICES) {
    assert.equal(ch.category, 'new-bn-27');
    assert.equal(ch.gender, 'female', `${ch.nameEn} must be female`);
    assert.ok(ALLOWED_FEMALE_VOICES.has(ch.voiceId), `${ch.nameEn} must use a real female studio voice`);
    assert.ok(
      ch.thinkingLevel === 'high' || ch.thinkingLevel === 'medium',
      `${ch.nameEn} must think carefully before replying`
    );
    const patch = applyCharacterSelectionPatch(ch);
    assert.equal(patch.language, 'bn');
    const prompt = buildCharacterPromptBlock(ch.id);
    assert.match(prompt, /NATURAL HUMAN BENGALI CONVERSATION PROTOCOL/);
    rates.add(ch.speechRate);
    pitches.add(ch.pitch);
    styles.add(ch.ttsStyle);
  }
  assert.equal(rates.size, 27, 'All 27 Bengali female voices must have distinct speech rates');
  assert.equal(pitches.size, 27, 'All 27 Bengali female voices must have distinct pitches');
  assert.equal(styles.size, 27, 'All 27 Bengali female voices must have distinct vocal styles');
});

test('all 15 new-model assistants are female with unique speech rates, pitches, and vocal styles', () => {
  const rates = new Set<number>();
  const pitches = new Set<number>();
  const styles = new Set<string>();
  for (const ch of NEW_MODEL_ASSISTANTS) {
    assert.equal(ch.gender, 'female', `${ch.nameEn} must be female`);
    assert.ok(ALLOWED_FEMALE_VOICES.has(ch.voiceId), `${ch.nameEn} must use a real female studio voice`);
    rates.add(ch.speechRate);
    pitches.add(ch.pitch);
    styles.add(ch.ttsStyle);
  }
  assert.equal(rates.size, 15, 'All 15 female assistants must have distinct speech rates');
  assert.equal(pitches.size, 15, 'All 15 female assistants must have distinct pitches');
  assert.equal(styles.size, 15, 'All 15 female assistants must have distinct vocal styles');
});

test('characters introduce themselves by their exact name in Bengali and English', () => {
  const anika = NEW_MODEL_ASSISTANTS[0];
  assert.match(buildCharacterIntroText(anika, 'bn'), /আনিকা প্রাইম/);
  assert.match(buildCharacterIntroText(anika, 'en'), /Anika Prime/);

  const classic = OLD_CLASSIC_ASSISTANTS[1];
  assert.match(buildCharacterIntroText(classic, 'bn'), /প্রিয়া মেলোডি/);

  assert.match(buildCharacterIntroText(PREMIUM_SIGNATURE_ASSISTANT, 'bn'), /রাজনন্দিনী রয়্যাল/);
  assert.match(buildCharacterIntroText(PREMIUM_MANAGER_ASSISTANT, 'bn'), /প্রিমিয়াম ম্যানেজার AI/);
  assert.match(buildCharacterIntroText(INFO_INDIA_ASSISTANT, 'bn'), /নিউ ইনফো ইন্ডিয়া/);
  assert.match(buildCharacterIntroText(VIRTUAL_VOICE_ASSISTANT, 'bn'), /ভার্চুয়াল ভয়েস অ্যাসিস্ট্যান্ট/);

  const soul = EMOTION_SOUL_ASSISTANT;
  assert.match(buildCharacterIntroText(soul, 'bn', 'deep-pain'), /অন্তরাত্মা/);
  assert.match(buildCharacterIntroText(soul, 'bn', 'deep-pain'), /গভীর কষ্ট/);
});

test('emotion soul assistant exposes 8 human feelings with real prompt & voice changes', () => {
  assert.equal(EMOTION_MOODS.length, 8);
  const patch = applyCharacterSelectionPatch(EMOTION_SOUL_ASSISTANT, 'deep-pain');
  assert.equal(patch.voiceCharacterId, 'emotion-antaratma');
  assert.equal(patch.emotionMoodId, 'deep-pain');

  const voiceCfg = getCharacterVoiceConfig(patch);
  assert.equal(voiceCfg.speechRate, 0.88);
  assert.match(voiceCfg.ttsStyle, /sorrowful|heartbreak/i);

  const promptBlock = buildCharacterPromptBlock('emotion-antaratma', 'deep-pain');
  assert.match(promptBlock, /Antaratma/);
  assert.match(promptBlock, /Deep Pain/);

  assert.equal(findCharacterById('missing'), undefined);
});

test('6 standalone female voices live in their own file and Info India Pro stays cleanly decoupled', () => {
  assert.equal(INFO_INDIA_ASSISTANT.model, 'gemini-4-hydrogen');
  assert.equal(INFO_INDIA_ASSISTANT.thinkingLevel, 'high');
  assert.equal(INFO_INDIA_ASSISTANT.webSearchEnabled, true);
  assert.doesNotMatch(INFO_INDIA_ASSISTANT.roleBn, /৬টি নারী কণ্ঠ/);

  const infoCfg = getCharacterVoiceConfig({
    voiceCharacterId: INFO_INDIA_ASSISTANT.id,
    femaleVoiceId: 'Sulafat',
  });
  assert.equal(infoCfg.voiceId, 'Gacrux');

  assert.equal(INFO_INDIA_FEMALE_VOICES.length, 6);
  const uniqueIds = new Set(INFO_INDIA_FEMALE_VOICES.map((v) => v.id));
  const uniqueVoices = new Set(INFO_INDIA_FEMALE_VOICES.map((v) => v.voiceId));
  assert.equal(uniqueIds.size, 6);
  assert.equal(uniqueVoices.size, 6);
  for (const v of INFO_INDIA_FEMALE_VOICES) {
    assert.ok(ALLOWED_FEMALE_VOICES.has(v.voiceId));
    assert.ok(findCharacterById(v.id), `${v.id} must resolve via findCharacterById`);
    const cfg = getCharacterVoiceConfig({ voiceCharacterId: v.id });
    assert.equal(cfg.voiceId, v.voiceId);
    assert.equal(cfg.speechRate, v.speechRate);
    assert.equal(cfg.pitch, v.pitch);
  }
});
