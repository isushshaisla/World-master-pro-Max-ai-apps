import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUICK_VOICE_PROMPTS_85,
  RELEASE_85_INFO,
  STUDIO_ROUTES_85,
  isValidStudioRoute,
} from './releaseConfig';
import { MIC_DESIGNS, resolveMicDesign } from '../promax_v2/micDesigns';

test('RELEASE_85_INFO exposes World Master Pro Max AI 8.5 branding cleanly', () => {
  assert.equal(RELEASE_85_INFO.brandTitle, 'World Master Pro Max AI 8.5');
  assert.equal(RELEASE_85_INFO.editionLabel, '8.5');
});

test('STUDIO_ROUTES_85 maps uniquely to real workspace screens', () => {
  assert.equal(STUDIO_ROUTES_85.length, 6);
  const ids = new Set(STUDIO_ROUTES_85.map((r) => r.id));
  assert.equal(ids.size, 6);
  assert.equal(isValidStudioRoute('chat'), true);
  assert.equal(isValidStudioRoute('vision'), true);
  assert.equal(isValidStudioRoute('youtube'), true);
  assert.equal(isValidStudioRoute('nonexistent'), false);
});

test('QUICK_VOICE_PROMPTS_85 provides bilingual English and Bengali voice prompts', () => {
  assert.ok(QUICK_VOICE_PROMPTS_85.length >= 3);
  for (const item of QUICK_VOICE_PROMPTS_85) {
    assert.ok(item.promptEn.length > 10);
    assert.ok(item.promptBn.length > 10);
  }
});

test('Pro Max 8.5 ships 8 unique futuristic microphone styles', () => {
  assert.equal(MIC_DESIGNS.length, 8);
  assert.equal(resolveMicDesign('nova-crown').name, 'Nova Crown');
  assert.equal(resolveMicDesign('sonic-hex').name, 'Sonic Hex');
  assert.equal(resolveMicDesign('pulse-horizon').name, 'Horizon Arc');
});
