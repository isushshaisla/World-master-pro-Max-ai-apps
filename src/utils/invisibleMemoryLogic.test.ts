import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryEntry,
  extractImplicitMemoryFact,
  extractQueryDateKeys,
  formatInvisibleMemoryPromptBlock,
  normalizeDigits,
  retrieveRelevantMemories,
} from './invisibleMemoryLogic';

test('normalizeDigits converts Bengali and Hindi digits to ASCII', () => {
  assert.equal(normalizeDigits('২১শে ডিসেম্বর ২০২৬'), '21শে ডিসেম্বর 2026');
  assert.equal(normalizeDigits('१५/११/२०२६'), '15/11/2026');
});

test('extractQueryDateKeys parses English, Bengali, relative, and numeric dates', () => {
  const fixedNow = new Date(2026, 11, 21, 14, 0, 0).getTime(); // 2026-12-21

  assert.deepEqual(extractQueryDateKeys('আজ আমি কী বলেছিলাম?', fixedNow), ['2026-12-21']);
  assert.deepEqual(extractQueryDateKeys('গতকাল কী কথা হয়েছিল?', fixedNow), ['2026-12-20']);
  assert.deepEqual(extractQueryDateKeys('yesterday what did I say?', fixedNow), ['2026-12-20']);
  assert.deepEqual(extractQueryDateKeys('গত পরশু কী বলেছিলাম?', fixedNow), ['2026-12-19']);
  assert.deepEqual(extractQueryDateKeys('3 days ago', fixedNow), ['2026-12-18']);
  assert.deepEqual(extractQueryDateKeys('৫ দিন আগে কী বলেছিলাম?', fixedNow), ['2026-12-16']);
  assert.deepEqual(extractQueryDateKeys('2026-11-15 তারিখে কী বলেছিলাম?', fixedNow), ['2026-11-15']);
  assert.deepEqual(extractQueryDateKeys('15/12/2026', fixedNow), ['2026-12-15']);
  assert.deepEqual(extractQueryDateKeys('১৫/১২ তারিখে আমি কী বলেছিলাম?', fixedNow), ['2026-12-15']);
  assert.deepEqual(extractQueryDateKeys('১০ ডিসেম্বর আমি কী বলেছিলাম?', fixedNow), ['2026-12-10']);
  assert.deepEqual(extractQueryDateKeys('What did we discuss on December 5, 2026?', fixedNow), ['2026-12-05']);
  assert.deepEqual(extractQueryDateKeys('৫ই জানুয়ারি ২০২৬', fixedNow), ['2026-01-05']);
  assert.deepEqual(extractQueryDateKeys('আগামীকাল কী হবে?', fixedNow), []);
});

test('extractImplicitMemoryFact extracts explicit and natural personal facts without capturing questions', () => {
  assert.equal(extractImplicitMemoryFact('মনে রেখো আমার পরীক্ষার তারিখ ১৫ জানুয়ারি'), 'আমার পরীক্ষার তারিখ ১৫ জানুয়ারি');
  assert.equal(extractImplicitMemoryFact('Remember that I love green tea'), 'I love green tea');
  assert.equal(extractImplicitMemoryFact('আমার নাম রাহুল'), 'আমার নাম রাহুল');
  assert.equal(extractImplicitMemoryFact('আমি কলকাতায় থাকি'), 'আমি কলকাতায় থাকি');
  assert.equal(extractImplicitMemoryFact('আমার নাম কী?'), null);
  assert.equal(extractImplicitMemoryFact('What is my name?'), null);
});

test('retrieveRelevantMemories and formatInvisibleMemoryPromptBlock recall exact dated conversations and missing dates honestly', () => {
  const fixedNow = new Date(2026, 11, 21, 14, 0, 0).getTime();
  const entries = [
    createMemoryEntry('fact', 'আমার নাম রাহুল', new Date(2026, 10, 1, 9, 0, 0).getTime(), 'bn', 'f1'),
    createMemoryEntry('user', 'আজ আমার নতুন বাইক কিনেছি লাল রঙের', new Date(2026, 11, 10, 18, 30, 0).getTime(), 'bn', 'u1'),
    createMemoryEntry('assistant', 'বাহ! লাল বাইকের জন্য অভিনন্দন!', new Date(2026, 11, 10, 18, 31, 0).getTime(), 'bn', 'a1'),
    createMemoryEntry('user', 'আজ বাজার থেকে মাছ আনলাম', new Date(2026, 11, 20, 11, 0, 0).getTime(), 'bn', 'u2'),
  ];

  // Query by specific Bengali date
  const recall10 = retrieveRelevantMemories(entries, '১০ ডিসেম্বর আমি কী বলেছিলাম?', fixedNow);
  assert.deepEqual(recall10.matchedDateKeys, ['2026-12-10']);
  assert.equal(recall10.dateEntries.length, 2);
  assert.equal(recall10.dateEntries[0].id, 'u1');

  const block10 = formatInvisibleMemoryPromptBlock(recall10, fixedNow);
  assert.match(block10, /EXACT RECORDS FOR REQUESTED DATE\(S\) \[2026-12-10\]/);
  assert.match(block10, /লাল রঙের/);
  assert.match(block10, /আমার নাম রাহুল/);
  assert.match(block10, /PERMANENT INVISIBLE CONVERSATION & DATE MEMORY/);

  // Query by keyword without date
  const recallBike = retrieveRelevantMemories(entries, 'আমার বাইকের রঙ কী ছিল?', fixedNow);
  assert.ok(recallBike.keywordEntries.some((e) => e.id === 'u1'));

  // Query a date with NO conversations
  const recallEmpty = retrieveRelevantMemories(entries, '৩ ডিসেম্বর কী কথা হয়েছিল?', fixedNow);
  assert.deepEqual(recallEmpty.matchedDateKeys, ['2026-12-03']);
  assert.equal(recallEmpty.dateEntries.length, 0);
  const blockEmpty = formatInvisibleMemoryPromptBlock(recallEmpty, fixedNow);
  assert.match(blockEmpty, /No conversations were recorded on the requested date/);
});
