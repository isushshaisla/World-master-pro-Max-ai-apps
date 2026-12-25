/**
 * Pure Web Audio synthesizer for a lush, crystal-clear digital tap chime.
 * Generates zero-latency harmonic chimes with smooth envelopes and a soft echo tail.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export type ChimeMode = 'start' | 'end';

const START_NOTES = [
  { freq: 523.25, delay: 0.0, dur: 0.72, gain: 0.14 }, // C5 warm base
  { freq: 659.25, delay: 0.055, dur: 0.72, gain: 0.12 }, // E5
  { freq: 783.99, delay: 0.11, dur: 0.78, gain: 0.11 }, // G5
  { freq: 1046.5, delay: 0.165, dur: 0.85, gain: 0.1 }, // C6 sparkle
  { freq: 1318.51, delay: 0.22, dur: 0.9, gain: 0.075 }, // E6 crystal tail
];

const END_NOTES = [
  { freq: 1046.5, delay: 0.0, dur: 0.58, gain: 0.11 }, // C6 sparkle close
  { freq: 783.99, delay: 0.065, dur: 0.65, gain: 0.12 }, // G5
  { freq: 659.25, delay: 0.135, dur: 0.72, gain: 0.11 }, // E5
  { freq: 523.25, delay: 0.21, dur: 0.88, gain: 0.1 }, // C5 warm velvet tail
];

/**
 * Plays a silky harmonic digital chime immediately on user tap.
 */
export function playDigitalTapChime(mode: ChimeMode = 'start'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.005;

    // Master bus with soft lowpass shimmer + gentle delay echo for spacious beauty
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(mode === 'start' ? 5200 : 3200, now);
    filter.Q.setValueAtTime(0.8, now);

    const delay = ctx.createDelay(0.5);
    delay.delayTime.setValueAtTime(0.14, now);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.22, now);
    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.26, now);

    filter.connect(master);
    filter.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);
    master.connect(ctx.destination);

    const notes = mode === 'start' ? START_NOTES : END_NOTES;

    for (const note of notes) {
      const startTime = now + note.delay;
      const stopTime = startTime + note.dur;

      // Fundamental sine tone
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, startTime);

      // Delicate bell overtone (2x frequency, quieter, faster decay)
      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(note.freq * 2, startTime);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.exponentialRampToValueAtTime(note.gain, startTime + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0001, stopTime);

      const overEnv = ctx.createGain();
      overEnv.gain.setValueAtTime(0.0001, startTime);
      overEnv.gain.exponentialRampToValueAtTime(note.gain * 0.24, startTime + 0.014);
      overEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + note.dur * 0.48);

      osc.connect(env);
      env.connect(filter);

      overtone.connect(overEnv);
      overEnv.connect(filter);

      osc.start(startTime);
      overtone.start(startTime);
      osc.stop(stopTime + 0.05);
      overtone.stop(startTime + note.dur * 0.55);
    }
  } catch {
    // Gracefully ignore audio errors on restricted devices or headless environments
  }
}
