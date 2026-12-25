export const OWNER_NAME_STORAGE_KEY = 'wm_owner_display_name';

export type WriterScenePhase =
  | 'writing-wrong'
  | 'bonk'
  | 'flee'
  | 'writing-right'
  | 'celebrate';

/**
 * Splits Bengali or English text into visual grapheme clusters so vowel signs
 * (matras/কার) stay attached to their base consonant when animating letter by letter.
 */
export function splitNameGraphemes(text: string): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(seg.segment(clean), (s) => s.segment);
  }
  return Array.from(clean);
}

/**
 * Creates a playful misspelled version of the name so the guard doll has a
 * clear funny reason to bonk the writer doll and chase it away.
 */
export function buildMisspelledName(name: string): string {
  const chars = splitNameGraphemes(name);
  if (chars.length === 0) return '???';
  const hasBengali = /[\u0980-\u09FF]/.test(name);
  if (chars.length === 1) {
    return hasBengali ? 'খ' : 'X';
  }
  const next = [...chars];
  // Swap two visible non-space characters or garble the last visible character
  const nonSpaceIdx: number[] = [];
  for (let i = 0; i < next.length; i++) {
    if (next[i].trim()) nonSpaceIdx.push(i);
  }
  if (nonSpaceIdx.length >= 2) {
    const a = nonSpaceIdx[Math.max(0, nonSpaceIdx.length - 2)];
    const b = nonSpaceIdx[nonSpaceIdx.length - 1];
    if (next[a] !== next[b]) {
      const tmp = next[a];
      next[a] = next[b];
      next[b] = tmp;
    } else {
      next[b] = hasBengali ? 'ঝ' : 'Z';
    }
  } else {
    next[nonSpaceIdx[0]] = hasBengali ? 'ঝ' : 'Z';
  }
  return next.join('');
}

const LETTER_PALETTE = [
  '#22d3ee', // cyan
  '#f472b6', // pink
  '#fde047', // yellow
  '#4ade80', // emerald
  '#a78bfa', // violet
  '#fb923c', // orange
  '#38bdf8', // sky
  '#fb7185', // rose
];

export function getLetterAccentColor(index: number): string {
  return LETTER_PALETTE[Math.abs(index) % LETTER_PALETTE.length];
}
