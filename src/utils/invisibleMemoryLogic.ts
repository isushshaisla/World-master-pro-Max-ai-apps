import type { AssistantLanguage } from '../types/assistant';

export type InvisibleMemoryRole = 'user' | 'assistant' | 'fact';

export interface InvisibleMemoryEntry {
  id: string;
  role: InvisibleMemoryRole;
  text: string;
  timestamp: number;
  /** Local calendar date key YYYY-MM-DD */
  dateKey: string;
  /** Human-readable local date + weekday + time label */
  timeLabel: string;
  language?: AssistantLanguage;
}

export interface MemoryRecallResult {
  matchedDateKeys: string[];
  dateEntries: InvisibleMemoryEntry[];
  factEntries: InvisibleMemoryEntry[];
  keywordEntries: InvisibleMemoryEntry[];
  recentEntries: InvisibleMemoryEntry[];
  totalArchivedCount: number;
  dateCountsSummary: Array<{ dateKey: string; count: number }>;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const HI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function normalizeDigits(input: string): string {
  let out = input;
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(BN_DIGITS[i], String(i)).replaceAll(HI_DIGITS[i], String(i));
  }
  return out;
}

export function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatEntryTimeLabel(timestamp: number): string {
  const d = new Date(timestamp);
  const dateKey = toLocalDateKey(timestamp);
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${dateKey} (${weekday}) ${time}`;
}

export function createMemoryEntry(
  role: InvisibleMemoryRole,
  text: string,
  timestamp: number = Date.now(),
  language?: AssistantLanguage,
  customId?: string
): InvisibleMemoryEntry {
  const cleaned = text.trim();
  return {
    id: customId || `imem-${role}-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    text: cleaned,
    timestamp,
    dateKey: toLocalDateKey(timestamp),
    timeLabel: formatEntryTimeLabel(timestamp),
    language,
  };
}

const MONTH_ALIASES: Array<{ month: number; patterns: string[] }> = [
  { month: 1, patterns: ['january', 'jan', 'জানুয়ারি', 'জানুয়ারি', 'জানুয়ারী', 'জনুয়ারি', 'जनवरी'] },
  { month: 2, patterns: ['february', 'feb', 'ফেব্রুয়ারি', 'ফেব্রুয়ারি', 'ফেব্রুয়ারী', 'फरवरी'] },
  { month: 3, patterns: ['march', 'mar', 'মার্চ', 'मार्च'] },
  { month: 4, patterns: ['april', 'apr', 'এপ্রিল', 'अप्रैल'] },
  { month: 5, patterns: ['may', 'মে', 'मई'] },
  { month: 6, patterns: ['june', 'jun', 'জুন', 'जून'] },
  { month: 7, patterns: ['july', 'jul', 'জুলাই', 'जुलाई'] },
  { month: 8, patterns: ['august', 'aug', 'আগস্ট', 'আগষ্ট', 'अगस्त'] },
  { month: 9, patterns: ['september', 'sept', 'sep', 'সেপ্টেম্বর', 'सितंबर'] },
  { month: 10, patterns: ['october', 'oct', 'অক্টোবর', 'অক্টোবর', 'अक्टूबर'] },
  { month: 11, patterns: ['november', 'nov', 'নভেম্বর', 'नवंबर'] },
  { month: 12, patterns: ['december', 'dec', 'ডিসেম্বর', 'दिसंबर'] },
];

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) {
    return false;
  }
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

function makeDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function shiftDateKey(nowMs: number, deltaDays: number): string {
  const d = new Date(nowMs);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d.getTime());
}

/**
 * Extracts explicit or relative calendar dates (YYYY-MM-DD) from Bengali,
 * Banglish, Hindi, or English user prompts.
 */
export function extractQueryDateKeys(
  rawQuery: string,
  nowMs: number = Date.now()
): string[] {
  if (!rawQuery.trim()) return [];
  const norm = normalizeDigits(rawQuery).toLowerCase();
  const nowDate = new Date(nowMs);
  const currentYear = nowDate.getFullYear();
  const currentMonth = nowDate.getMonth() + 1;
  const currentDay = nowDate.getDate();
  const found = new Set<string>();

  // 1. Relative date phrases
  if (/\b(day before yesterday)\b/.test(norm) || /(গত\s*পরশু|পরশু|porshu|परसों)/u.test(norm)) {
    found.add(shiftDateKey(nowMs, -2));
  }
  if (
    /\b(yesterday)\b/.test(norm) ||
    /(গতকাল|গত\s*কাল|কালকে|gatokal|yesterday|कल(?:\s|$))/u.test(norm)
  ) {
    // Avoid matching future "আগামীকাল" / "tomorrow"
    if (!/(আগামীকাল|আগামী\s*কাল|tomorrow)/u.test(norm)) {
      found.add(shiftDateKey(nowMs, -1));
    }
  }
  if (/\b(today)\b/.test(norm) || /(আজকে|আজ(?:\s|$|কের)|aaj|आज)/u.test(norm)) {
    found.add(shiftDateKey(nowMs, 0));
  }
  if (
    /\b(last week|past week)\b/.test(norm) ||
    /(গত\s*সপ্তাহ|pichle\s*hafte|पिछले\s*सप्ताह|पिछले\s*हफ्ते)/u.test(norm)
  ) {
    for (let i = 1; i <= 7; i++) {
      found.add(shiftDateKey(nowMs, -i));
    }
  }

  // "N days ago" / "N দিন আগে" / "N din age" / "N दिन पहले"
  const daysAgoRegex = /(\d{1,3})\s*(?:days?\s*ago|দিন\s*আগে|din\s*age|দিন\s*পূর্বে|दिन\s*पहले)/giu;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = daysAgoRegex.exec(norm)) !== null) {
    const n = parseInt(relMatch[1], 10);
    if (n >= 0 && n <= 3650) {
      found.add(shiftDateKey(nowMs, -n));
    }
  }

  // 2. ISO date: YYYY-MM-DD or YYYY/MM/DD
  const isoRegex = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/g;
  let isoMatch: RegExpExecArray | null;
  while ((isoMatch = isoRegex.exec(norm)) !== null) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (isValidCalendarDate(y, m, d)) {
      found.add(makeDateKey(y, m, d));
    }
  }

  // 3. DMY or DM numeric date: 21/12/2026, 21-12-26, 21/12
  const dmyRegex = /(?<!\d)(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?(?!\d)/g;
  let dmyMatch: RegExpExecArray | null;
  while ((dmyMatch = dmyRegex.exec(norm)) !== null) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    let year = dmyMatch[3] ? parseInt(dmyMatch[3], 10) : currentYear;
    if (year < 100) year += 2000;
    if (!dmyMatch[3]) {
      // If DD/MM is in the future this year, assume last year
      if (month > currentMonth || (month === currentMonth && day > currentDay)) {
        year -= 1;
      }
    }
    if (isValidCalendarDate(year, month, day)) {
      found.add(makeDateKey(year, month, day));
    }
  }

  // 4. Named months (English / Bengali / Hindi): "21 December", "২১শে ডিসেম্বর 2026", "December 21, 2026"
  for (const { month, patterns } of MONTH_ALIASES) {
    const escaped = patterns.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const dayFirst = new RegExp(
      `(\\d{1,2})(?:st|nd|rd|th|শে|ই|রা|লা|তা|তারিখ)?\\s*(?:of\\s+|তারিখ\\s*)?(?:${escaped})(?:[\\s,]+(20\\d{2}))?`,
      'giu'
    );
    let m1: RegExpExecArray | null;
    while ((m1 = dayFirst.exec(norm)) !== null) {
      const day = parseInt(m1[1], 10);
      let year = m1[2] ? parseInt(m1[2], 10) : currentYear;
      if (!m1[2] && (month > currentMonth || (month === currentMonth && day > currentDay))) {
        year -= 1;
      }
      if (isValidCalendarDate(year, month, day)) {
        found.add(makeDateKey(year, month, day));
      }
    }

    const monthFirst = new RegExp(
      `(?:${escaped})\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th|শে|ই|রা|লা|তা)?(?:[\\s,]+(20\\d{2}))?`,
      'giu'
    );
    let m2: RegExpExecArray | null;
    while ((m2 = monthFirst.exec(norm)) !== null) {
      const day = parseInt(m2[1], 10);
      let year = m2[2] ? parseInt(m2[2], 10) : currentYear;
      if (!m2[2] && (month > currentMonth || (month === currentMonth && day > currentDay))) {
        year -= 1;
      }
      if (isValidCalendarDate(year, month, day)) {
        found.add(makeDateKey(year, month, day));
      }
    }
  }

  return Array.from(found).sort();
}

/**
 * Passively extracts personal/important facts the user wants remembered forever,
 * in English, Bengali, or Hindi.
 */
export function extractImplicitMemoryFact(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (trimmed.length < 4 || trimmed.length > 400) return null;

  // Explicit "remember" cues
  const explicit =
    /^(?:remember(?:\s+that)?|note\s+that|save\s+to\s+memory|don'?t\s+forget(?:\s+that)?|মনে\s*রেখো(?:\s+যে)?|মনে\s*রাখবে(?:\s+যে)?|মনে\s*রাখো(?:\s+যে)?|याद\s*रखना(?:\s+कि)?|याद\s*रखो(?:\s+कि)?)\s+(.+)$/iu.exec(
      trimmed
    );
  if (explicit?.[1]) return explicit[1].trim();

  // Natural personal identity / location / preference statements (not questions!)
  if (trimmed.endsWith('?') || /(কী|কি\s+আমার|কোন|কবে|কোথায়|কেমন|what|where|when|who|why)\b/iu.test(trimmed)) {
    return null;
  }

  const factPatterns = [
    /(?:^|\s)(my\s+name\s+is\s+[^.!?,]{2,40})/i,
    /(?:^|\s)(i\s+live\s+in\s+[^.!?,]{2,40})/i,
    /(?:^|\s)(my\s+birthday\s+is\s+[^.!?]{3,40})/i,
    /(?:^|\s)(i\s+prefer\s+[^.!?]{3,60})/i,
    /(আমার\s+নাম\s+[^।!?,]{2,40})/u,
    /(আমার\s+বাড়ি\s+[^।!?,]{2,40})/u,
    /(আমি\s+[^।!?,]{2,35}\s+থাকি)/u,
    /(আমার\s+জন্মদিন\s+[^।!?]{3,40})/u,
    /(আমার\s+প্রিয়\s+[^।!?]{2,50})/u,
    /(मेरा\s+नाम\s+[^।!?,]{2,40})/u,
    /(मैं\s+[^।!?,]{2,35}\s+रहता|रहती\s+हूँ)/u,
  ];

  for (const pat of factPatterns) {
    const m = pat.exec(trimmed);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

const STOPWORDS = new Set([
  'the', 'is', 'am', 'are', 'was', 'were', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'for', 'with',
  'what', 'did', 'do', 'does', 'i', 'you', 'we', 'my', 'me', 'said', 'say', 'tell', 'about', 'before', 'earlier',
  'that', 'this', 'it', 'why', 'how', 'when', 'had', 'have', 'has', 'please', 'can', 'could',
  'আমি', 'তুমি', 'আমরা', 'আমার', 'তোমার', 'কী', 'কি', 'কেন', 'কবে', 'কোন', 'কোথায়', 'তারিখ', 'তারিখে', 'দিন',
  'বলেছিলাম', 'বলেছিলে', 'কথা', 'বলো', 'বল', 'মনে', 'আছে', 'আগে', 'কিছ', 'একটা', 'সেই', 'ওই', 'এই', 'এবং', 'আর',
  'कि', 'क्या', 'क्यों', 'कब', 'मैंने', 'तुमने', 'मेरा', 'बात', 'बोला', 'था', 'थी', 'बताओ', 'पहले', 'तारीख',
]);

function extractSearchKeywords(query: string): string[] {
  const norm = normalizeDigits(query).toLowerCase();
  const tokens = norm
    .split(/[\s,.;:!?।"'()\[\]{}/\\-]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 14);
}

/**
 * Retrieves the most relevant memories from the entire unlimited archive
 * based on exact date matches, topic keyword relevance, saved facts, and recency.
 */
export function retrieveRelevantMemories(
  entries: InvisibleMemoryEntry[],
  query: string,
  nowMs: number = Date.now(),
  options?: {
    maxDateEntries?: number;
    maxKeywordEntries?: number;
    maxFactEntries?: number;
    maxRecentEntries?: number;
  }
): MemoryRecallResult {
  const maxDateEntries = options?.maxDateEntries ?? 60;
  const maxKeywordEntries = options?.maxKeywordEntries ?? 20;
  const maxFactEntries = options?.maxFactEntries ?? 25;
  const maxRecentEntries = options?.maxRecentEntries ?? 14;

  const sorted = [...entries].sort((a, b) => a.timestamp - b.timestamp);

  // Build date summary map across entire archive
  const countsMap = new Map<string, number>();
  for (const e of sorted) {
    countsMap.set(e.dateKey, (countsMap.get(e.dateKey) ?? 0) + 1);
  }
  const dateCountsSummary = Array.from(countsMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 30)
    .map(([dateKey, count]) => ({ dateKey, count }));

  const matchedDateKeys = extractQueryDateKeys(query, nowMs);
  const dateKeySet = new Set(matchedDateKeys);

  // 1. Exact date matches
  const dateEntries =
    matchedDateKeys.length > 0
      ? sorted.filter((e) => dateKeySet.has(e.dateKey)).slice(-maxDateEntries)
      : [];

  const usedIds = new Set(dateEntries.map((e) => e.id));

  // 2. Permanent saved facts
  const factEntries = sorted
    .filter((e) => e.role === 'fact' && !usedIds.has(e.id))
    .slice(-maxFactEntries);
  for (const f of factEntries) usedIds.add(f.id);

  // 3. Keyword search across entire archive
  const keywords = extractSearchKeywords(query);
  const scored: Array<{ entry: InvisibleMemoryEntry; score: number }> = [];
  if (keywords.length > 0) {
    const qLower = normalizeDigits(query).toLowerCase().trim();
    for (const e of sorted) {
      if (usedIds.has(e.id)) continue;
      const hay = normalizeDigits(e.text).toLowerCase();
      let score = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) {
          score += kw.length >= 4 ? 3 : 2;
        }
      }
      if (qLower.length >= 6 && hay.includes(qLower)) {
        score += 8;
      }
      if (score > 0) {
        if (e.role === 'user') score += 0.5;
        scored.push({ entry: e, score });
      }
    }
  }
  scored.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : b.entry.timestamp - a.entry.timestamp
  );
  const keywordEntries = scored
    .slice(0, maxKeywordEntries)
    .map((s) => s.entry)
    .sort((a, b) => a.timestamp - b.timestamp);
  for (const k of keywordEntries) usedIds.add(k.id);

  // 4. Most recent conversation turns for natural continuity
  const recentEntries = sorted
    .filter((e) => e.role !== 'fact' && !usedIds.has(e.id))
    .slice(-maxRecentEntries);

  return {
    matchedDateKeys,
    dateEntries,
    factEntries,
    keywordEntries,
    recentEntries,
    totalArchivedCount: sorted.length,
    dateCountsSummary,
  };
}

function formatRoleLabel(role: InvisibleMemoryRole): string {
  if (role === 'user') return 'User';
  if (role === 'assistant') return 'You (Assistant)';
  return 'Fact';
}

export function formatInvisibleMemoryPromptBlock(
  recall: MemoryRecallResult,
  nowMs: number = Date.now()
): string {
  const todayKey = toLocalDateKey(nowMs);
  const lines: string[] = [
    '[PERMANENT INVISIBLE CONVERSATION & DATE MEMORY]',
    `Today's Local Date: ${todayKey}. Total archived memory records: ${recall.totalArchivedCount}.`,
    'BEHAVIOR RULES:',
    '- You have a seamless, permanent personal memory of every past conversation with this user.',
    '- NEVER mention "IndexedDB", "localStorage", "archive", "Settings", or technical storage details. Speak naturally like a real human who genuinely remembers.',
    '- When the user asks what they said on a specific date or why they said something earlier, answer clearly using the exact dated records below.',
    '- If the user asks about a date that has NO recorded messages below, honestly say you have no memory of talking about anything on that specific date—never invent fake memories.',
  ];

  if (recall.dateCountsSummary.length > 0) {
    const summaryStr = recall.dateCountsSummary
      .map((item) => `${item.dateKey} (${item.count})`)
      .join(', ');
    lines.push(`Dates with recorded conversations (newest first): ${summaryStr}.`);
  }

  if (recall.matchedDateKeys.length > 0) {
    lines.push('', `EXACT RECORDS FOR REQUESTED DATE(S) [${recall.matchedDateKeys.join(', ')}]:`);
    if (recall.dateEntries.length === 0) {
      lines.push('(No conversations were recorded on the requested date(s).)');
    } else {
      for (const e of recall.dateEntries) {
        lines.push(`- [${e.timeLabel}] ${formatRoleLabel(e.role)}: ${e.text}`);
      }
    }
  }

  if (recall.factEntries.length > 0) {
    lines.push('', 'PERMANENT PERSONAL FACTS REMEMBERED:');
    for (const f of recall.factEntries) {
      lines.push(`- [${f.dateKey}] ${f.text}`);
    }
  }

  if (recall.keywordEntries.length > 0) {
    lines.push('', 'RELEVANT PAST CONVERSATIONS MATCHING TOPIC:');
    for (const k of recall.keywordEntries) {
      lines.push(`- [${k.timeLabel}] ${formatRoleLabel(k.role)}: ${k.text}`);
    }
  }

  if (recall.recentEntries.length > 0) {
    lines.push('', 'RECENT CONVERSATION CONTINUITY:');
    for (const r of recall.recentEntries) {
      lines.push(`- [${r.timeLabel}] ${formatRoleLabel(r.role)}: ${r.text}`);
    }
  }

  return lines.join('\n');
}
