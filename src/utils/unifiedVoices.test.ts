import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSISTANT_PERSONAS } from './assistantLogic';
import {
  FEMALE_STUDIO_VOICES,
  buildPersonaIntroText,
  buildPersonaSelectionPatch,
  buildUnifiedVoiceCatalog,
  getActiveVoiceDisplay,
  selectUnifiedVoice,
} from './unifiedVoices';

test('unified catalog is 100% female-only with 11 real Gemini female voices, zero Erinome/Zephyr/Human 3.8, and zero male voices', () => {
  const catalog = buildUnifiedVoiceCatalog();
  assert.equal(catalog.female.length, 127); // 14 premium + 6 standalone india-voices + 27 new BN + 15 new + 10 classic + 1 emotion + 14 A-Z + 40 profiles
  assert.equal(catalog.male.length, 0);

  for (const v of catalog.female) {
    assert.equal(v.gender, 'female');
    assert.notEqual(v.badge, 'Human 3.8', `Voice ${v.nameEn} must not keep old Human 3.8 badge`);
    assert.notEqual(v.voiceId as string, 'Zephyr');
    assert.notEqual(v.voiceId as string, 'Erinome');
    assert.ok(
      FEMALE_STUDIO_VOICES.has(v.voiceId),
      `Female voice ${v.nameEn} must use a real female studio voice, got ${v.voiceId}`
    );
  }
});

test('all 4 female personas strictly use real female studio voices without Erinome and introduce themselves', () => {
  for (const persona of Object.values(ASSISTANT_PERSONAS)) {
    assert.notEqual(persona.voiceId as string, 'Zephyr');
    assert.notEqual(persona.voiceId as string, 'Erinome');
    assert.ok(
      FEMALE_STUDIO_VOICES.has(persona.voiceId),
      `Persona ${persona.id} must use a female voice, got ${persona.voiceId}`
    );
    const intro = buildPersonaIntroText(persona.id, 'bn');
    assert.ok(intro.includes(persona.title));
    const patch = buildPersonaSelectionPatch(persona.id);
    assert.equal(patch.voiceGender, 'female');
    assert.equal(patch.femaleVoiceId, persona.voiceId);
    assert.equal(patch.voiceCharacterId, undefined);
    assert.equal(patch.azVoiceId, undefined);
  }
});

test('every voice selection produces a spoken self-introduction including Manager AI and New Info India', () => {
  const catalog = buildUnifiedVoiceCatalog();

  const premiumVoices = catalog.female.filter((v) => v.source === 'premium');
  assert.equal(premiumVoices.length, 14);

  const signature = premiumVoices.find((v) => v.id === 'premium-signature-rajnandini')!;
  const resSig = selectUnifiedVoice(signature, 'bn');
  assert.ok(resSig.speak.text.includes('রাজনন্দিনী রয়্যাল'));

  const manager = premiumVoices.find((v) => v.id === 'premium-manager-ai')!;
  const resMgr = selectUnifiedVoice(manager, 'bn');
  assert.equal(resMgr.patch.voiceGender, 'female');
  assert.equal(resMgr.patch.webSearchEnabled, true);
  assert.ok(resMgr.speak.text.includes('প্রিমিয়াম ম্যানেজার AI'));

  const india = premiumVoices.find((v) => v.id === 'info-india-bharati')!;
  const resIn = selectUnifiedVoice(india, 'bn');
  assert.equal(resIn.patch.voiceGender, 'female');
  assert.equal(resIn.patch.webSearchEnabled, true);
  assert.ok(resIn.speak.text.includes('নিউ ইনফো ইন্ডিয়া'));

  const virtualVa = premiumVoices.find((v) => v.id === 'virtual-voice-assistant')!;
  const resVa = selectUnifiedVoice(virtualVa, 'bn');
  assert.equal(resVa.patch.voiceGender, 'female');
  assert.equal(resVa.patch.webSearchEnabled, true);
  assert.ok(resVa.speak.text.includes('ভার্চুয়াল ভয়েস অ্যাসিস্ট্যান্ট'));

  const standaloneVoices = catalog.female.filter((v) => v.source === 'india-voices');
  assert.equal(standaloneVoices.length, 6);
  const resStandalone = selectUnifiedVoice(standaloneVoices[0], 'bn');
  assert.equal(resStandalone.patch.voiceGender, 'female');
  assert.equal(resStandalone.patch.voiceCharacterId, 'ind-voice-saumya');

  const profileFemale = catalog.female.find((v) => v.source === 'profile-female')!;
  const res3 = selectUnifiedVoice(profileFemale, 'bn');
  assert.equal(res3.patch.voiceGender, 'female');
  assert.equal(res3.patch.voiceCharacterId, undefined);
  assert.equal(res3.patch.azVoiceId, undefined);
  assert.ok(res3.speak.text.includes(profileFemale.nameBn));

  const azFemale = catalog.female.find((v) => v.source === 'az-female')!;
  const res4 = selectUnifiedVoice(azFemale, 'bn');
  assert.equal(res4.patch.voiceGender, 'female');
  assert.equal(res4.patch.voiceCharacterId, undefined);
  assert.ok(res4.speak.text.includes(azFemale.azSpec!.nameBn));

  const active = getActiveVoiceDisplay({
    language: 'bn',
    voiceGender: 'male',
    assistantPersona: 'genius',
  });
  assert.equal(active.gender, 'female');
  assert.ok(FEMALE_STUDIO_VOICES.has(active.voiceId));
});
