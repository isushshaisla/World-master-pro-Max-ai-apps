import type { AppSettings } from '../types/assistant';
import { findCharacterById } from '../voice_universe/roster';
import { findAZVoiceById } from '../az_voices/alphabetVoices';

export type LiveVoiceStatus = 'idle' | 'connecting' | 'live' | 'error';

/**
 * Downsamples Float32 audio samples from an arbitrary input sample rate (e.g. 48kHz)
 * to a target rate (e.g. 16kHz) required by Gemini Live API.
 */
export function downsampleFloat32(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): Float32Array {
  if (inputSampleRate <= 0 || targetSampleRate <= 0 || input.length === 0) {
    return new Float32Array(0);
  }
  if (inputSampleRate === targetSampleRate) {
    return input;
  }
  if (inputSampleRate < targetSampleRate) {
    // Linear upsample if hardware runs slower than 16kHz
    const ratio = inputSampleRate / targetSampleRate;
    const outLength = Math.max(1, Math.round(input.length / ratio));
    const result = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[Math.min(idx, input.length - 1)];
      const s1 = input[Math.min(idx + 1, input.length - 1)];
      result[i] = s0 + (s1 - s0) * frac;
    }
    return result;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

/**
 * Encodes normalized Float32 [-1, 1] samples to 16-bit little-endian PCM base64.
 */
export function float32ToPcm16Base64(samples: Float32Array): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(i * 2, int16, true);
  }

  const bytes = new Uint8Array(buffer);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Decodes 16-bit little-endian PCM base64 into normalized Float32 [-1, 1] samples.
 */
export function pcm16Base64ToFloat32(base64: string): Float32Array {
  if (!base64) return new Float32Array(0);
  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
    bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  } else {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
  }

  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    const val = view.getInt16(i * 2, true);
    out[i] = val < 0 ? val / 32768 : val / 32767;
  }
  return out;
}

/**
 * Computes clamped [0, 1] RMS amplitude for real-time 3D orb reactivity.
 */
export function calculateRmsAmplitude(samples: Float32Array, gain = 3.2): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sum / samples.length);
  return Math.max(0, Math.min(1, rms * gain));
}

export function buildLiveWsUrl(protocol: string, host: string): string {
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${host}/ws/live`;
}

/**
 * Creates an instantaneous Object URL from a base64 WAV string for stutter-free audio playback.
 */
export function base64ToAudioBlobUrl(base64Data: string, mimeType = 'audio/wav'): string {
  if (typeof window === 'undefined' || !base64Data) return '';
  const binaryString = window.atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function selectLiveVoiceName(settings: Partial<AppSettings>): string {
  const az = findAZVoiceById(settings.azVoiceId);
  if (az?.voiceId) {
    return az.voiceId;
  }
  const ch = findCharacterById(settings.voiceCharacterId);
  if (ch?.voiceId) {
    return ch.voiceId;
  }
  return settings.femaleVoiceId || 'Kore';
}

