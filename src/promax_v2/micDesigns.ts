export type MicDesignId =
  | 'cyber-orb'
  | 'quantum-halo'
  | 'studio-capsule'
  | 'aurora-prism'
  | 'matrix-wave'
  | 'nova-crown'
  | 'sonic-hex'
  | 'pulse-horizon';

export interface MicDesignSpec {
  id: MicDesignId;
  name: string;
  banglaName: string;
  subtitle: string;
  accentHex: string;
  secondaryHex: string;
  ringGlow: string;
  shapeLabel: string;
}

export const MIC_DESIGNS: MicDesignSpec[] = [
  {
    id: 'cyber-orb',
    name: 'Orbital Core',
    banglaName: 'অরবিটাল রিং',
    subtitle: 'Dual gyro ring around a glowing studio center',
    accentHex: '#22d3ee',
    secondaryHex: '#6366f1',
    ringGlow: 'rgba(34, 211, 238, 0.42)',
    shapeLabel: 'Circular Gyro',
  },
  {
    id: 'quantum-halo',
    name: 'Quantum Halo',
    banglaName: 'কোয়ান্টাম হ্যালো',
    subtitle: 'Segmented precision dial framing a crisp voice hub',
    accentHex: '#38bdf8',
    secondaryHex: '#a855f7',
    ringGlow: 'rgba(168, 85, 247, 0.4)',
    shapeLabel: 'Segmented Arc',
  },
  {
    id: 'studio-capsule',
    name: 'Studio Condenser',
    banglaName: 'স্টুডিও ক্যাপসুল',
    subtitle: 'Broadcast pill silhouette with acoustic side waves',
    accentHex: '#2dd4bf',
    secondaryHex: '#3b82f6',
    ringGlow: 'rgba(45, 212, 191, 0.4)',
    shapeLabel: 'Capsule Mic',
  },
  {
    id: 'aurora-prism',
    name: 'Aurora Prism',
    banglaName: 'অরোরা প্রিজম',
    subtitle: 'Faceted diamond frame with harmonic aura',
    accentHex: '#f472b6',
    secondaryHex: '#60a5fa',
    ringGlow: 'rgba(244, 114, 182, 0.4)',
    shapeLabel: 'Diamond Core',
  },
  {
    id: 'matrix-wave',
    name: 'Wave Pad',
    banglaName: 'ওয়েভ ইকুয়ালাইজার',
    subtitle: 'Minimal dark pad driven by live voice bars',
    accentHex: '#34d399',
    secondaryHex: '#0ea5e9',
    ringGlow: 'rgba(52, 211, 153, 0.42)',
    shapeLabel: 'Equalizer Bar',
  },
  {
    id: 'nova-crown',
    name: 'Nova Crown',
    banglaName: 'নোভা ক্রাউন',
    subtitle: 'Golden solar starburst halo for flagship voice presence',
    accentHex: '#fbbf24',
    secondaryHex: '#f97316',
    ringGlow: 'rgba(251, 191, 36, 0.42)',
    shapeLabel: 'Solar Crown',
  },
  {
    id: 'sonic-hex',
    name: 'Sonic Hex',
    banglaName: 'সনিক হেক্সাগন',
    subtitle: 'Precision hexagonal acoustic shield frame',
    accentHex: '#60a5fa',
    secondaryHex: '#22d3ee',
    ringGlow: 'rgba(96, 165, 250, 0.42)',
    shapeLabel: 'Hex Shield',
  },
  {
    id: 'pulse-horizon',
    name: 'Horizon Arc',
    banglaName: 'হরাইজন আর্ক',
    subtitle: 'Sleek horizontal studio pill with twin sonic wings',
    accentHex: '#c084fc',
    secondaryHex: '#38bdf8',
    ringGlow: 'rgba(192, 132, 252, 0.42)',
    shapeLabel: 'Horizon Pill',
  },
];

export const DEFAULT_MIC_DESIGN_ID: MicDesignId = 'cyber-orb';

export function resolveMicDesign(id?: string): MicDesignSpec {
  if (!id) return MIC_DESIGNS[0];
  return MIC_DESIGNS.find((item) => item.id === id) ?? MIC_DESIGNS[0];
}

export function getNextMicDesignId(currentId?: string): MicDesignId {
  const idx = MIC_DESIGNS.findIndex((item) => item.id === currentId);
  if (idx < 0) return MIC_DESIGNS[1].id;
  return MIC_DESIGNS[(idx + 1) % MIC_DESIGNS.length].id;
}

export function computeBarScale(
  baseRatio: number,
  amplitude: number,
  isActive: boolean,
  isSpeaking: boolean
): number {
  const clamped = Math.max(0, Math.min(1, amplitude));
  if (!isActive && !isSpeaking) return Math.max(0.28, baseRatio * 0.55);
  const boost = isSpeaking ? 0.55 + clamped * 0.45 : 0.35 + clamped * 0.65;
  return Math.max(0.3, Math.min(1, baseRatio * 0.45 + boost * 0.65));
}
