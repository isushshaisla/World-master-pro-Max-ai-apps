import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMisspelledName,
  getLetterAccentColor,
  splitNameGraphemes,
} from './nameWriterLogic';

test('splitNameGraphemes preserves Bengali conjuncts/matras and English characters', () => {
  assert.deepEqual(splitNameGraphemes('Abc'), ['A', 'b', 'c']);
  const bn = splitNameGraphemes('রাহুল');
  assert.equal(bn.join(''), 'রাহুল');
  assert.ok(bn.length <= 4, 'Vowel signs must stay attached to their consonant');
});

test('buildMisspelledName produces a different playful typo for both Bengali and English names', () => {
  const enWrong = buildMisspelledName('Rahim');
  assert.notEqual(enWrong, 'Rahim');
  assert.equal(enWrong.length, 5);

  const bnWrong = buildMisspelledName('সুমাইয়া');
  assert.notEqual(bnWrong, 'সুমাইয়া');

  const repeatedWrong = buildMisspelledName('AA');
  assert.notEqual(repeatedWrong, 'AA');
});

test('getLetterAccentColor cycles cleanly across vibrant colors', () => {
  const c0 = getLetterAccentColor(0);
  const c1 = getLetterAccentColor(1);
  assert.notEqual(c0, c1);
  assert.equal(getLetterAccentColor(8), c0);
});
