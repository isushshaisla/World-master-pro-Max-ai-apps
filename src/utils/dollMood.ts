export type DollMood = 'idle' | 'walking' | 'running' | 'sitting';

const FUNNY_PATTERN =
  /হাস্যকর|হাসি|হাসছ|হাসতে|হাসলাম|মজার|মজা\s*লাগ|জোক|জোক্স|কৌতুক|খিলখিল|ফানি|হিহি|হাহা|হেহে|চরম\s*হাসি|পেট\s*ফেটে|\blol\b|\blmao\b|\brofl\b|\bhaha+\b|\bhehe+\b|\bfunny\b|\bjoke\b|\bhilarious\b|\bcomedy\b/i;

const NONSENSE_PATTERN =
  /উল্টাপাল্টা|উল্টা\s*পাল্টা|উলটো\s*পালটো|ফালতু|বাজে\s*কথা|আজেবাজে|বোকা|গাধা|পাগল|ছাগল|ধুত্তোরি|বিরক্ত|চুপ\s*কর|থাম\s*তো|বাজে\s*বক|\bnonsense\b|\brubbish\b|\bbullshit\b|\bgarbage\b|\bstupid\b|\bidiot\b|\bshut\s*up\b|\bdumb\b|\bblah\s*blah\b|\basdf\b|\bqwerty\b/i;

const REPEATED_GIBBERISH = /(.)\1{5,}/;

/**
 * Classifies how the animated companion doll should behave from live speech text and voice activity.
 * - Funny/joke talk -> 'running' (runs back and forth joyfully)
 * - Nonsense/rude/gibberish talk -> 'sitting' (sits down sulking)
 * - Normal active talk (listening/speaking/thinking) -> 'walking'
 * - Silent standby -> 'idle' (gentle slow stroll)
 */
export function classifyDollMood(
  userText: string,
  isListening: boolean,
  isSpeaking: boolean,
  isThinking: boolean
): DollMood {
  const cleaned = (userText || '').trim();
  if (cleaned) {
    if (FUNNY_PATTERN.test(cleaned)) {
      return 'running';
    }
    if (NONSENSE_PATTERN.test(cleaned) || REPEATED_GIBBERISH.test(cleaned)) {
      return 'sitting';
    }
  }
  if (isListening || isSpeaking || isThinking) {
    return 'walking';
  }
  return 'idle';
}
