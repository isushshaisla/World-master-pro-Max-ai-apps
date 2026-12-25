import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIC_DESIGNS,
  computeBarScale,
  getNextMicDesignId,
  resolveMicDesign,
} from './micDesigns';
import {
  NEXT_GEN_MODEL_PRESETS,
  VOICE_ASSISTANT_MODES,
  applyModelPresetPatch,
  applyVoiceModePatch,
  buildVoiceModeInstructionPatch,
  findMatchingModelPreset,
  resolveVoiceMode,
} from './modelProfiles';

const SERVER_ALLOWED_MODELS = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

test('MIC_DESIGNS defines 8 distinct futuristic microphone designs with valid fallbacks', () => {
  assert.equal(MIC_DESIGNS.length, 8);
  const ids = new Set(MIC_DESIGNS.map((d) => d.id));
  assert.equal(ids.size, 8);
  assert.equal(resolveMicDesign('unknown-id').id, MIC_DESIGNS[0].id);
  assert.equal(resolveMicDesign('aurora-prism').name, 'Aurora Prism');
  assert.equal(getNextMicDesignId('cyber-orb'), 'quantum-halo');
  assert.equal(getNextMicDesignId('pulse-horizon'), 'cyber-orb');
});

test('computeBarScale clamps idle, listening, and speaking equalizer bar scales', () => {
  const idle = computeBarScale(0.6, 0, false, false);
  const listening = computeBarScale(0.6, 0.8, true, false);
  const speaking = computeBarScale(1.0, 1.5, false, true);
  assert.ok(idle >= 0.25 && idle < listening);
  assert.ok(listening <= 1);
  assert.equal(speaking, 1);
});

test('NEXT_GEN_MODEL_PRESETS map strictly to real server-supported Gemini models', () => {
  assert.ok(NEXT_GEN_MODEL_PRESETS.length >= 4);
  for (const preset of NEXT_GEN_MODEL_PRESETS) {
    assert.ok(
      SERVER_ALLOWED_MODELS.has(preset.model),
      `Unsupported model ID: ${preset.model}`
    );
    const patch = applyModelPresetPatch(preset);
    assert.equal(patch.model, preset.model);
    assert.equal(patch.thinkingLevel, preset.thinkingLevel);
    assert.equal(patch.webSearchEnabled, preset.webSearchEnabled);
  }

  const matched = findMatchingModelPreset({
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
    webSearchEnabled: true,
  });
  assert.equal(matched.id, 'hydrogen-deep');
});

test('VOICE_ASSISTANT_MODES generate real settings patches and system prompt directives', () => {
  assert.ok(VOICE_ASSISTANT_MODES.length >= 4);
  const mode = resolveVoiceMode('prime-architect');
  assert.equal(mode.title, 'Power Strategist');
  const patch = applyVoiceModePatch(mode);
  assert.equal(patch.voiceModeId, 'prime-architect');
  assert.equal(patch.model, 'gemini-4-hydrogen');
  assert.equal(patch.thinkingLevel, 'high');

  const directive = buildVoiceModeInstructionPatch('live-researcher');
  assert.match(directive, /Live Researcher/);
  assert.equal(buildVoiceModeInstructionPatch('non-existent'), '');
});
