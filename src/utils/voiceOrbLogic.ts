export type OrbState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'SPEECH_END';

export type OrbRingStyle = 'gyro' | 'dual-halo' | 'segmented' | 'none';

export type OrbParticleStyle = 'stardust' | 'sparks' | 'audio-burst' | 'off';

export interface OrbThemeConfig {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  orbSize: number; // 0.65 to 1.35
  animationSpeed: number; // 0.4 to 2.0
  glowIntensity: number; // 0.1 to 1.0
  ringStyle: OrbRingStyle;
  particleStyle: OrbParticleStyle;
  batterySaver: boolean;
}

export const BUILTIN_ORB_THEMES: OrbThemeConfig[] = [
  {
    id: 'powerful-cyber',
    name: 'Cyber Indigo',
    primaryColor: '#22d3ee',
    secondaryColor: '#8b5cf6',
    accentColor: '#38bdf8',
    orbSize: 1.0,
    animationSpeed: 1.0,
    glowIntensity: 0.78,
    ringStyle: 'gyro',
    particleStyle: 'stardust',
    batterySaver: true,
  },
  {
    id: 'solar-amber',
    name: 'Solar Flare',
    primaryColor: '#fbbf24',
    secondaryColor: '#f97316',
    accentColor: '#fde047',
    orbSize: 1.05,
    animationSpeed: 1.15,
    glowIntensity: 0.85,
    ringStyle: 'dual-halo',
    particleStyle: 'sparks',
    batterySaver: true,
  },
  {
    id: 'nebula-rose',
    name: 'Nebula Pulse',
    primaryColor: '#f472b6',
    secondaryColor: '#6366f1',
    accentColor: '#38bdf8',
    orbSize: 0.95,
    animationSpeed: 0.95,
    glowIntensity: 0.72,
    ringStyle: 'segmented',
    particleStyle: 'audio-burst',
    batterySaver: true,
  },
  {
    id: 'emerald-core',
    name: 'Emerald Matrix',
    primaryColor: '#34d399',
    secondaryColor: '#0ea5e9',
    accentColor: '#a7f3d0',
    orbSize: 1.0,
    animationSpeed: 0.9,
    glowIntensity: 0.68,
    ringStyle: 'gyro',
    particleStyle: 'stardust',
    batterySaver: true,
  },
];

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return { r, g, b };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) {
    return { r: 34, g: 211, b: 238 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(rgb.r), clamp(rgb.g), clamp(rgb.b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function lerpColorHex(fromHex: string, toHex: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = hexToRgb(fromHex);
  const b = hexToRgb(toHex);
  return rgbToHex({
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  });
}

export function smoothAmplitude(
  current: number,
  target: number,
  attack = 0.32,
  release = 0.14
): number {
  const clampedTarget = Math.max(0, Math.min(1, target));
  const factor = clampedTarget > current ? attack : release;
  return Math.max(0, Math.min(1, current + (clampedTarget - current) * factor));
}

export function getTargetOrbScale(
  state: OrbState,
  baseSize: number,
  amplitude: number
): number {
  const safeBase = Math.max(0.65, Math.min(1.35, baseSize));
  const amp = Math.max(0, Math.min(1, amplitude));

  switch (state) {
    case 'IDLE':
      return safeBase * 0.78;
    case 'LISTENING':
      return safeBase * (1.08 + amp * 0.24);
    case 'THINKING':
      return safeBase * 1.02;
    case 'SPEAKING':
      return safeBase * (1.14 + amp * 0.26);
    case 'SPEECH_END':
      return safeBase * 0.84;
  }
}

export interface OrbAnimationTargets {
  targetScale: number;
  ringSpeedMultiplier: number;
  ringOpacity: number;
  waveformStrength: number;
  glowMultiplier: number;
}

export function getOrbStateTargets(
  state: OrbState,
  config: OrbThemeConfig,
  amplitude: number
): OrbAnimationTargets {
  const amp = Math.max(0, Math.min(1, amplitude));
  const targetScale = getTargetOrbScale(state, config.orbSize, amp);

  switch (state) {
    case 'IDLE':
      return {
        targetScale,
        ringSpeedMultiplier: 0.28,
        ringOpacity: 0.25,
        waveformStrength: 0.05,
        glowMultiplier: 0.65,
      };
    case 'LISTENING':
      return {
        targetScale,
        ringSpeedMultiplier: 0.8 + amp * 0.7,
        ringOpacity: 0.65 + amp * 0.3,
        waveformStrength: 0.45 + amp * 0.55,
        glowMultiplier: 0.9 + amp * 0.35,
      };
    case 'THINKING':
      return {
        targetScale,
        ringSpeedMultiplier: 2.1,
        ringOpacity: 0.92,
        waveformStrength: 0.18,
        glowMultiplier: 1.05,
      };
    case 'SPEAKING':
      return {
        targetScale,
        ringSpeedMultiplier: 1.15 + amp * 0.5,
        ringOpacity: 0.82,
        waveformStrength: 0.55 + amp * 0.45,
        glowMultiplier: 1.0 + amp * 0.35,
      };
    case 'SPEECH_END':
      return {
        targetScale,
        ringSpeedMultiplier: 0.42,
        ringOpacity: 0.38,
        waveformStrength: 0.1,
        glowMultiplier: 0.72,
      };
  }
}

export interface BatteryBudget {
  targetFps: number;
  particleCount: number;
  spherePoints: number;
}

export function getBatteryOptimizedBudget(
  state: OrbState,
  particleStyle: OrbParticleStyle,
  batterySaver: boolean
): BatteryBudget {
  if (particleStyle === 'off') {
    return {
      targetFps: batterySaver && state === 'IDLE' ? 24 : 60,
      particleCount: 0,
      spherePoints: batterySaver && state === 'IDLE' ? 72 : 120,
    };
  }

  if (batterySaver && state === 'IDLE') {
    return {
      targetFps: 24,
      particleCount: 18,
      spherePoints: 76,
    };
  }

  return {
    targetFps: 60,
    particleCount: particleStyle === 'audio-burst' ? 44 : 34,
    spherePoints: 124,
  };
}

export function createCustomTheme(
  name: string,
  base: OrbThemeConfig
): OrbThemeConfig | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  return {
    ...base,
    id: `custom-${Date.now()}`,
    name: trimmed.slice(0, 36),
  };
}
