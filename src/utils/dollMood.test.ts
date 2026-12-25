import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDollMood } from './dollMood';

test('funny Bengali and English phrases make the doll run around', () => {
  assert.equal(classifyDollMood('খুব হাস্যকর একটা জোক বলো', false, false, false), 'running');
  assert.equal(classifyDollMood('তুমি খুব মজার কথা বলো', true, false, false), 'running');
  assert.equal(classifyDollMood('haha that was so funny', false, false, false), 'running');
  assert.equal(classifyDollMood('tell me a joke lol', false, true, false), 'running');
});

test('nonsense, rude, or gibberish talk makes the doll sit down', () => {
  assert.equal(classifyDollMood('তুমি উল্টাপাল্টা কথা বলছো', false, false, false), 'sitting');
  assert.equal(classifyDollMood('একদম ফালতু আর বাজে কথা', true, false, false), 'sitting');
  assert.equal(classifyDollMood('stop talking nonsense stupid', false, false, false), 'sitting');
  assert.equal(classifyDollMood('aaaaaaa', false, false, false), 'sitting');
});

test('normal active conversation makes the doll walk and silence leaves it in idle stroll', () => {
  assert.equal(classifyDollMood('আজকের আবহাওয়া কেমন?', true, false, false), 'walking');
  assert.equal(classifyDollMood('', false, true, false), 'walking');
  assert.equal(classifyDollMood('', false, false, true), 'walking');
  assert.equal(classifyDollMood('আজকের আবহাওয়া কেমন?', false, false, false), 'idle');
  assert.equal(classifyDollMood('', false, false, false), 'idle');
});
