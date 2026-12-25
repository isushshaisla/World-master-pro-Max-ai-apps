import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_ORB_THEMES,
  createCustomTheme,
  getBatteryOptimizedBudget,
  getOrbStateTargets,
  getTargetOrbScale,
  lerpColorHex,
  smoothAmplitude,
} from './voiceOrbLogic';

test('orb expands on conversation start (LISTENING/SPEAKING) and shrinks on SPEECH_END/IDLE', () => {
  const idleScale = getTargetOrbScale('IDLE', 1.0, 0);
  const listeningScale = getTargetOrbScale('LISTENING', 1.0, 0.5);
  const speakingScale = getTargetOrbScale('SPEAKING', 1.0, 0.6);
  const speechEndScale = getTargetOrbScale('SPEECH_END', 1.0, 0);

  assert.ok(listeningScale > idleScale, 'LISTENING must expand beyond IDLE');
  assert.ok(speakingScale > idleScale, 'SPEAKING must expand beyond IDLE');
  assert.ok(speechEndScale < speakingScale, 'SPEECH_END must shrink from SPEAKING');
  assert.ok(idleScale <= speechEndScale, 'IDLE settles smaller than or equal to SPEECH_END');
});

test('lerpColorHex smoothly interpolates RGB channels without abrupt jumps', () => {
  assert.equal(lerpColorHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpColorHex('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(lerpColorHex('#000000', '#ffffff', 0.5), '#808080');
});

test('smoothAmplitude applies fast attack and smooth release', () => {
  const rising = smoothAmplitude(0.1, 0.9, 0.5, 0.1);
  assert.equal(rising, 0.5);
  const falling = smoothAmplitude(0.9, 0.1, 0.5, 0.25);
  assert.equal(falling, 0.7);
});

test('getOrbStateTargets configures spinning rings in THINKING and synchronized waveform in SPEAKING', () => {
  const theme = BUILTIN_ORB_THEMES[0];
  const thinking = getOrbStateTargets('THINKING', theme, 0);
  const speaking = getOrbStateTargets('SPEAKING', theme, 0.8);
  const idle = getOrbStateTargets('IDLE', theme, 0);

  assert.ok(thinking.ringSpeedMultiplier > idle.ringSpeedMultiplier * 3);
  assert.ok(speaking.waveformStrength > thinking.waveformStrength * 2);
});

test('getBatteryOptimizedBudget throttles FPS and particle count in IDLE when batterySaver is enabled', () => {
  const idleSaver = getBatteryOptimizedBudget('IDLE', 'stardust', true);
  const activeSaver = getBatteryOptimizedBudget('SPEAKING', 'stardust', true);
  assert.equal(idleSaver.targetFps, 24);
  assert.equal(activeSaver.targetFps, 60);
  assert.ok(idleSaver.particleCount < activeSaver.particleCount);
});

test('createCustomTheme validates non-empty names and preserves config', () => {
  assert.equal(createCustomTheme('   ', BUILTIN_ORB_THEMES[0]), null);
  const created = createCustomTheme('Midnight Prism', BUILTIN_ORB_THEMES[0]);
  assert.ok(created !== null);
  assert.equal(created.name, 'Midnight Prism');
  assert.equal(created.primaryColor, BUILTIN_ORB_THEMES[0].primaryColor);
});
