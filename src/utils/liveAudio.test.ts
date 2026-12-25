import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveWsUrl,
  calculateRmsAmplitude,
  downsampleFloat32,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
  selectLiveVoiceName,
} from './liveAudio';

test('float32ToPcm16Base64 and pcm16Base64ToFloat32 round-trip within 16-bit precision', () => {
  const input = new Float32Array([0, 0.5, -0.5, 1.0, -1.0, 0.25]);
  const b64 = float32ToPcm16Base64(input);
  const decoded = pcm16Base64ToFloat32(b64);

  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(decoded[i] - input[i]) < 0.001, `Sample ${i} drifted: ${decoded[i]}`);
  }
});

test('downsampleFloat32 converts 48kHz audio down to 16kHz cleanly', () => {
  const samples48k = new Float32Array(480);
  for (let i = 0; i < samples48k.length; i++) {
    samples48k[i] = 0.5;
  }
  const downsampled = downsampleFloat32(samples48k, 48000, 16000);
  assert.equal(downsampled.length, 160);
  assert.ok(Math.abs(downsampled[0] - 0.5) < 0.001);
});

test('calculateRmsAmplitude computes normalized amplitude clamped between 0 and 1', () => {
  assert.equal(calculateRmsAmplitude(new Float32Array([0, 0, 0, 0])), 0);
  const mid = calculateRmsAmplitude(new Float32Array([0.1, -0.1, 0.1, -0.1]), 3.0);
  assert.ok(mid > 0.25 && mid < 0.35);
  assert.equal(calculateRmsAmplitude(new Float32Array([1, -1, 1, -1]), 5.0), 1);
});

test('buildLiveWsUrl picks wss for https and ws for http', () => {
  assert.equal(buildLiveWsUrl('https:', 'example.com'), 'wss://example.com/ws/live');
  assert.equal(buildLiveWsUrl('http:', 'localhost:3000'), 'ws://localhost:3000/ws/live');
});

test('selectLiveVoiceName always returns a real female preset voice', () => {
  assert.equal(
    selectLiveVoiceName({ voiceGender: 'female', femaleVoiceId: 'Aoede', maleVoiceId: 'Puck' }),
    'Aoede'
  );
  assert.equal(
    selectLiveVoiceName({ voiceGender: 'male', femaleVoiceId: 'Vindemiatrix', maleVoiceId: 'Charon' }),
    'Vindemiatrix'
  );
  assert.equal(
    selectLiveVoiceName({ voiceGender: 'female' }),
    'Kore'
  );
});
