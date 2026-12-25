import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AZ_ALPHABET_VOICES,
  AZ_CARD_STYLES,
  applyAZVoicePatch,
  buildAZVoiceIntro,
  buildAZVoicePromptBlock,
  findAZVoiceById,
  popScreenHistory,
  pushScreenHistory,
  resolveAZCardStyle,
} from './alphabetVoices';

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

test('AZ_ALPHABET_VOICES contains 14 strictly female letter voices using real Gemini female voices', () => {
  assert.equal(AZ_ALPHABET_VOICES.length, 14);
  const ids = new Set(AZ_ALPHABET_VOICES.map((v) => v.id));
  assert.equal(ids.size, 14);

  for (const spec of AZ_ALPHABET_VOICES) {
    assert.equal(spec.gender, 'female');
    assert.notEqual(spec.voiceId as string, 'Zephyr');
    assert.notEqual(spec.voiceId as string, 'Erinome');
    assert.ok(ALLOWED_FEMALE_VOICES.has(spec.voiceId), `Invalid female voice: ${spec.voiceId}`);
    assert.ok(spec.speechRate >= 0.85 && spec.speechRate <= 1.2);
    assert.ok(spec.pitch >= 0.9 && spec.pitch <= 1.2);
  }
});

test('AZ_CARD_STYLES exposes 4 distinct visual styles with safe fallback', () => {
  assert.equal(AZ_CARD_STYLES.length, 4);
  assert.equal(resolveAZCardStyle('orbital'), 'orbital');
  assert.equal(resolveAZCardStyle('prism'), 'prism');
  assert.equal(resolveAZCardStyle('horizon'), 'horizon');
  assert.equal(resolveAZCardStyle('unknown'), 'glass');
});

test('applyAZVoicePatch, intro, and prompt block behave cleanly', () => {
  const spec = findAZVoiceById('az-a');
  assert.ok(spec);
  assert.equal(spec.nameEn, 'Aurora');

  const patch = applyAZVoicePatch(spec);
  assert.equal(patch.azVoiceId, 'az-a');
  assert.equal(patch.voiceCharacterId, undefined);
  assert.equal(patch.voiceGender, 'female');

  assert.match(buildAZVoiceIntro(spec, 'bn'), /A — অরোরা/);
  assert.match(buildAZVoicePromptBlock('az-a'), /A \(Aurora/);
  assert.equal(buildAZVoicePromptBlock('missing'), '');
});

test('navigation history stack supports Back and ignores duplicate consecutive screens', () => {
  let hist = pushScreenHistory([], 'home', 'chat');
  assert.deepEqual(hist, ['home']);
  hist = pushScreenHistory(hist, 'chat', 'chat');
  assert.deepEqual(hist, ['home']);
  hist = pushScreenHistory(hist, 'chat', 'settings');
  assert.deepEqual(hist, ['home', 'chat']);

  const firstPop = popScreenHistory(hist);
  assert.equal(firstPop.target, 'chat');
  assert.deepEqual(firstPop.remaining, ['home']);

  const secondPop = popScreenHistory(firstPop.remaining);
  assert.equal(secondPop.target, 'home');
  assert.deepEqual(secondPop.remaining, []);

  const emptyPop = popScreenHistory([]);
  assert.equal(emptyPop.target, 'home');
});
