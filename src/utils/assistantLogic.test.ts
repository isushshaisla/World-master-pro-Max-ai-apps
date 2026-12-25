import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectWakeWord,
  parseVoiceIntent,
  computeSpeakerGate,
  getMouthFrame,
  buildSystemInstruction,
  extractMemoryCandidate,
  clampVolume,
  getLanguageConfig,
  getModelDisplayName,
  resolveSelectedVoice,
  sanitizeTextForSpeech,
} from './assistantLogic';
import { parseYouTubeUrlOrId } from './youtubeControl';
import {
  buildCustomAiApkConfig,
  buildCustomAiSystemInstruction,
  createStarterCustomAi,
  decodeCustomAiToken,
  encodeCustomAiToken,
} from './customAiBuilder';
import {
  buildAppGeneratorSystemInstruction,
  buildFallbackStarterHtml,
  buildGeneratedProjectApkConfig,
  extractHtmlFromAiResponse,
  extractHtmlTitle,
  STARTER_APP_WEBSITE_IDEAS,
} from './appWebsiteBuilder';
import { buildAndroidStudioProjectFiles } from './androidApkBuilder';
import {
  buildCodeFixPrompt,
  buildCodeProgramSystemInstruction,
  buildSandboxedRunnerHtml,
  extractProgramCodeFromResponse,
  STARTER_PROGRAMS,
} from './deviceCodeRunner';
import {
  buildCustomAiCreatorSystemInstruction,
  detectStudioPromptIntent,
  parseGeneratedCustomAiJson,
} from './aiStudioPromptRouter';
import type { AppSettings, MemoryItem } from '../types/assistant';

const baseSettings: AppSettings = {
  language: 'en',
  voiceGender: 'female',
  femaleVoiceId: 'Kore',
  maleVoiceId: 'Puck',
  voiceEngine: 'gemini-tts',
  speechRate: 1.0,
  listeningMode: 'tap',
  wakeWordEnabled: true,
  wakeWordPhrase: 'Hey Master',
  speakerGuardEnabled: true,
  noiseSuppression: true,
  echoCancellation: true,
  model: 'gemini-helium',
  thinkingLevel: 'low',
  webSearchEnabled: true,
  longTermMemoryConsent: true,
  theme: 'cyber-cyan',
  glassIntensity: 'high',
  proMaxPreview: false,
  assistantPersona: 'genius',
  activeFemaleProfileId: 'profile-1',
};

test('detectWakeWord matches Hey Master and extracts trailing command', () => {
  const res1 = detectWakeWord('Hey Master, play synthwave on YouTube');
  assert.equal(res1.detected, true);
  assert.equal(res1.remainder, 'play synthwave on YouTube');

  const res2 = detectWakeWord('hey master');
  assert.equal(res2.detected, true);
  assert.equal(res2.remainder, '');

  const res3 = detectWakeWord('What is the weather today?');
  assert.equal(res3.detected, false);
});

test('parseVoiceIntent resolves YouTube, device, navigation, and AI queries', () => {
  assert.deepEqual(parseVoiceIntent('Search YouTube for cosmic ambient'), {
    type: 'youtube_search',
    query: 'cosmic ambient',
  });
  assert.deepEqual(parseVoiceIntent('Play lofi beats on YouTube'), {
    type: 'youtube_search',
    query: 'lofi beats',
  });
  assert.deepEqual(parseVoiceIntent('next video'), { type: 'youtube_next' });
  assert.deepEqual(parseVoiceIntent('volume up'), { type: 'youtube_volume_up' });
  assert.deepEqual(parseVoiceIntent('turn on flashlight'), {
    type: 'device_flashlight',
    on: true,
  });
  assert.deepEqual(parseVoiceIntent('open vision mode'), {
    type: 'navigate',
    screen: 'vision',
  });
  assert.deepEqual(parseVoiceIntent('Explain photosynthesis'), {
    type: 'ai_query',
    prompt: 'Explain photosynthesis',
  });
  assert.deepEqual(parseVoiceIntent('Search London on globe'), {
    type: 'globe_search',
    query: 'London',
  });
  assert.deepEqual(parseVoiceIntent('show Tokyo on the globe'), {
    type: 'globe_search',
    query: 'Tokyo',
  });
  assert.deepEqual(parseVoiceIntent('জাপান সার্চ করো'), {
    type: 'globe_search',
    query: 'জাপান',
  });
  assert.deepEqual(parseVoiceIntent('গ্লোবে ঢাকা দেখাও'), {
    type: 'globe_search',
    query: 'ঢাকা',
  });
  assert.deepEqual(parseVoiceIntent('আমার লাইভ লোকেশন দেখাও'), {
    type: 'globe_live_location',
  });
  assert.deepEqual(parseVoiceIntent('my live location'), {
    type: 'globe_live_location',
  });
});

test('computeSpeakerGate blocks mic while AI speaks and during cooldown', () => {
  assert.deepEqual(computeSpeakerGate(true, 0, 1000, true, 450), {
    micAllowed: false,
    reason: 'ai_speaking',
  });
  assert.deepEqual(computeSpeakerGate(false, 1000, 1200, true, 450), {
    micAllowed: false,
    reason: 'echo_cooldown',
  });
  assert.deepEqual(computeSpeakerGate(false, 1000, 1600, true, 450), {
    micAllowed: true,
    reason: 'active',
  });
  assert.deepEqual(computeSpeakerGate(true, 0, 1000, false, 450), {
    micAllowed: true,
    reason: 'active',
  });
});

test('getMouthFrame keeps mouth closed when silent and animates when speaking', () => {
  const idle = getMouthFrame(0.8, 1.0, false, false);
  assert.equal(idle.openness, 0.04);

  const happy = getMouthFrame(0, 0, false, true);
  assert.ok(happy.smile > 0.6);

  const speaking = getMouthFrame(0.7, 1.2, true, false);
  assert.ok(speaking.openness >= 0.12 && speaking.openness <= 0.95);
});

test('buildSystemInstruction respects language and long-term memory consent', () => {
  const memories: MemoryItem[] = [
    { id: '1', content: 'User prefers concise sci-fi analogies', createdAt: 100 },
  ];
  const bnPrompt = buildSystemInstruction({ ...baseSettings, language: 'bn' }, memories);
  assert.match(bnPrompt, /Bengali/);
  assert.match(bnPrompt, /concise sci-fi analogies/);

  const noConsentPrompt = buildSystemInstruction(
    { ...baseSettings, longTermMemoryConsent: false },
    memories
  );
  assert.equal(noConsentPrompt.includes('concise sci-fi analogies'), false);
  assert.match(noConsentPrompt, /ACTIVE GREEN MARKS: NONE/);

  const markedPrompt = buildSystemInstruction(baseSettings, [], ['in-wb']);
  assert.match(markedPrompt, /ACTIVE GREEN MARKS \(1\)/);
  assert.match(markedPrompt, /West Bengal/);
});

test('extractMemoryCandidate and clampVolume behave predictably', () => {
  assert.equal(extractMemoryCandidate('Remember that I live in Kolkata'), 'I live in Kolkata');
  assert.equal(extractMemoryCandidate('Tell me a joke'), null);
  assert.equal(clampVolume(140), 100);
  assert.equal(clampVolume(-15), 0);
  assert.equal(getLanguageConfig('hi').bcp47, 'hi-IN');
  assert.equal(getLanguageConfig('bn').bcp47, 'bn-IN');
});

test('sanitizeTextForSpeech strips markdown formatting, emojis, and symbols smoothly', () => {
  const dirty = '## **নমস্কার!** আমি এআই সহকারী ✨। [ওয়েবসাইট](https://example.com) - ১. পয়েন্ট';
  const clean = sanitizeTextForSpeech(dirty);
  assert.equal(clean.includes('*'), false);
  assert.equal(clean.includes('#'), false);
  assert.equal(clean.includes('✨'), false);
  assert.equal(clean.includes('https://'), false);
  assert.equal(clean.includes('নমস্কার! আমি এআই সহকারী'), true);
});

test('resolveSelectedVoice always picks a real female voice without Zephyr, Erinome, or male fallback', () => {
  const allowed = ['Kore', 'Aoede', 'Leda', 'Callirrhoe', 'Autonoe', 'Despina', 'Sulafat', 'Gacrux', 'Vindemiatrix', 'Achernar', 'Laomedeia'];
  const v1 = resolveSelectedVoice({ ...baseSettings, voiceGender: 'female', activeFemaleProfileId: 'profile-6' });
  assert.notEqual(v1 as string, 'Zephyr');
  assert.notEqual(v1 as string, 'Erinome');
  assert.ok(allowed.includes(v1));

  const v2 = resolveSelectedVoice({
    ...baseSettings,
    activeFemaleProfileId: '',
    assistantPersona: 'genius',
    voiceGender: 'male',
    femaleVoiceId: 'Leda',
    maleVoiceId: 'Charon',
  });
  assert.equal(v2, 'Gacrux');

  const { assistantPersona: _ignored, ...withoutPersona } = baseSettings;
  void _ignored;
  const v3 = resolveSelectedVoice({
    ...withoutPersona,
    activeFemaleProfileId: '',
    voiceGender: 'male',
    femaleVoiceId: 'Leda',
    maleVoiceId: 'Charon',
  } as AppSettings);
  assert.equal(v3, 'Leda');
});

test('parseVoiceIntent handles Bengali hidden YouTube, volume %, scroll, seek, speed, loop, and song search', () => {
  assert.deepEqual(parseVoiceIntent('হিডেন থেকে বের করো'), { type: 'youtube_reveal' });
  assert.deepEqual(parseVoiceIntent('ইউটিউব সেটিংস হাইড করো'), { type: 'youtube_hide' });
  assert.deepEqual(parseVoiceIntent('মেইন ইউটিউব ওপেন করো'), { type: 'youtube_open_main' });

  assert.deepEqual(parseVoiceIntent('ভলিউম ৩০ পার্সেন্ট রাখো'), {
    type: 'youtube_volume_set',
    level: 30,
  });
  assert.deepEqual(parseVoiceIntent('সাউন্ড ২৫ কমাও'), {
    type: 'youtube_volume_down',
    amount: 25,
  });
  assert.deepEqual(parseVoiceIntent('ভলিউম ২০ বাড়াও'), {
    type: 'youtube_volume_up',
    amount: 20,
  });

  assert.deepEqual(parseVoiceIntent('নিচে স্ক্রল করো'), {
    type: 'youtube_scroll',
    direction: 'down',
  });
  assert.deepEqual(parseVoiceIntent('উপরে স্ক্রল করো'), {
    type: 'youtube_scroll',
    direction: 'up',
  });
  assert.deepEqual(parseVoiceIntent('২০ সেকেন্ড আগে যাও'), {
    type: 'youtube_seek',
    deltaSec: 20,
  });
  assert.deepEqual(parseVoiceIntent('স্পিড 1.5x করো'), {
    type: 'youtube_speed',
    rate: 1.5,
  });
  assert.deepEqual(parseVoiceIntent('রিপিট চালু করো'), {
    type: 'youtube_loop',
    enabled: true,
  });
  assert.deepEqual(parseVoiceIntent('রবীন্দ্রসংগীত গানগুলো প্লে করো'), {
    type: 'youtube_search',
    query: 'রবীন্দ্রসংগীত',
  });
  assert.deepEqual(parseVoiceIntent('main automation screen'), { type: 'youtube_automation' });
  assert.deepEqual(parseVoiceIntent('মেইন অটোমেশন খোলো'), { type: 'youtube_automation' });
  assert.deepEqual(parseVoiceIntent('স্লিপ টাইমার ৩০ মিনিট'), {
    type: 'youtube_sleep_timer',
    minutes: 30,
  });
  assert.deepEqual(parseVoiceIntent('sleep timer off'), {
    type: 'youtube_sleep_timer',
    minutes: 0,
  });
  assert.deepEqual(parseVoiceIntent('শাফল চালু করো'), {
    type: 'youtube_shuffle',
    enabled: true,
  });
  assert.deepEqual(parseVoiceIntent('open premium 6.3'), {
    type: 'navigate',
    screen: 'premium',
  });
  assert.deepEqual(parseVoiceIntent('প্রিমিয়াম ৬.৩ খোলো'), {
    type: 'navigate',
    screen: 'premium',
  });
});

test('buildSystemInstruction injects live location, 7-day date mandate, and weather forecast block', () => {
  const prompt = buildSystemInstruction(
    { ...baseSettings, language: 'bn' },
    [],
    [],
    undefined,
    {
      label: 'Murshidabad, West Bengal, India',
      lat: 24.1759,
      lng: 88.2802,
      timeZone: 'Asia/Kolkata',
      updatedAt: Date.now(),
    },
    '[LIVE VERIFIED WEATHER REPORT — Murshidabad]\n7-Day Forecast With Dates:\n- ২২ ডিসেম্বর ২০২৬: পরিষ্কার রোদ্রোজ্জ্বল আকাশ'
  );
  assert.match(prompt, /Murshidabad, West Bengal, India/);
  assert.match(prompt, /DATE & TIME MANDATE/);
  assert.match(prompt, /LIVE VERIFIED WEATHER REPORT/);
});

test('ASTRA 6.3 resolves display name, master Bengali instructions, runtime tool honesty, and voice commands', () => {
  assert.equal(getModelDisplayName('chatgpt-astra-6.3'), 'ASTRA 6.3');
  const astraPrompt = buildSystemInstruction({
    ...baseSettings,
    model: 'chatgpt-astra-6.3',
    webSearchEnabled: true,
  }, []);
  assert.match(astraPrompt, /তোমার নাম ASTRA 6\.3/);
  assert.match(astraPrompt, /Web Search Tool: CONNECTED/);

  const offlineSearchPrompt = buildSystemInstruction({
    ...baseSettings,
    model: 'chatgpt-astra-6.3',
    webSearchEnabled: false,
  }, []);
  assert.match(offlineSearchPrompt, /Web Search Tool: DISCONNECTED/);

  assert.deepEqual(parseVoiceIntent('হ্যালো, শুনতে পাচ্ছ?'), { type: 'voice_ping' });
  assert.deepEqual(parseVoiceIntent('can you hear me'), { type: 'voice_ping' });

  assert.deepEqual(parseVoiceIntent('upgrade chatgpt astra 6.3'), {
    type: 'set_model',
    model: 'chatgpt-astra-6.3',
  });
  assert.deepEqual(parseVoiceIntent('অ্যাস্ট্রা ৬.৩ চালু করো'), {
    type: 'set_model',
    model: 'chatgpt-astra-6.3',
  });
  assert.deepEqual(parseVoiceIntent('build apk'), {
    type: 'navigate',
    screen: 'device',
  });
  assert.deepEqual(parseVoiceIntent('build install apps'), {
    type: 'navigate',
    screen: 'install-apps',
  });
  assert.deepEqual(parseVoiceIntent('ইনস্টল অ্যাপস খোলো'), {
    type: 'navigate',
    screen: 'install-apps',
  });
  assert.deepEqual(parseVoiceIntent('উন্নত জেমিনি মডেল চালু করো'), {
    type: 'set_model',
    model: 'gemini-4-hydrogen',
  });
  assert.deepEqual(parseVoiceIntent('gemini 4 hydrogen'), {
    type: 'set_model',
    model: 'gemini-4-hydrogen',
  });
  assert.deepEqual(parseVoiceIntent('gemini helium'), {
    type: 'set_model',
    model: 'gemini-helium',
  });

  const deepPrompt = buildSystemInstruction({
    ...baseSettings,
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'high',
  }, []);
  assert.match(deepPrompt, /DEEP INTELLIGENT REASONING MODE/);
});

test('Full YouTube controller parses captions, quality, restart, timestamps, queue index, favorites, categories, and direct links', () => {
  assert.deepEqual(parseVoiceIntent('সাবটাইটেল অন করো'), {
    type: 'youtube_captions',
    enabled: true,
  });
  assert.deepEqual(parseVoiceIntent('captions off'), {
    type: 'youtube_captions',
    enabled: false,
  });
  assert.deepEqual(parseVoiceIntent('কোয়ালিটি ৭২০p করো'), {
    type: 'youtube_quality',
    quality: 'hd720',
  });
  assert.deepEqual(parseVoiceIntent('quality 1080p'), {
    type: 'youtube_quality',
    quality: 'hd1080',
  });
  assert.deepEqual(parseVoiceIntent('ভিডিও শুরু থেকে চালাও'), {
    type: 'youtube_restart',
  });
  assert.deepEqual(parseVoiceIntent('২ মিনিট ৩০ সেকেন্ডে যাও'), {
    type: 'youtube_seek_to',
    seconds: 150,
  });
  assert.deepEqual(parseVoiceIntent('jump to 1:45'), {
    type: 'youtube_seek_to',
    seconds: 105,
  });
  assert.deepEqual(parseVoiceIntent('৩ নম্বর গান চালাও'), {
    type: 'youtube_select_index',
    index: 2,
  });
  assert.deepEqual(parseVoiceIntent('এই গানটা লাইক করো'), {
    type: 'youtube_favorite',
    add: true,
  });
  assert.deepEqual(parseVoiceIntent('কিউ ক্লিয়ার করো'), {
    type: 'youtube_clear_queue',
  });
  assert.deepEqual(parseVoiceIntent('ভলিউম ফুল করো'), {
    type: 'youtube_volume_set',
    level: 100,
  });
  assert.deepEqual(parseVoiceIntent('ভলিউম অর্ধেক করো'), {
    type: 'youtube_volume_set',
    level: 50,
  });

  const trendingIntent = parseVoiceIntent('ইউটিউবে ট্রেন্ডিং দেখাও');
  assert.equal(trendingIntent.type, 'youtube_category');

  const directParsed = parseYouTubeUrlOrId('https://youtu.be/dQw4w9WgXcQ?list=PL1234567890abcd');
  assert.ok(directParsed);
  assert.equal(directParsed?.videoId, 'dQw4w9WgXcQ');
  assert.equal(directParsed?.playlistId, 'PL1234567890abcd');

  const directVoice = parseVoiceIntent('https://www.youtube.com/shorts/dQw4w9WgXcQ চালাও');
  assert.deepEqual(directVoice, {
    type: 'youtube_search',
    query: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  });
});

test('Custom AI Builder encodes/decodes Bengali UTF-8 tokens & builds APK config cleanly', () => {
  const starter = createStarterCustomAi(0);
  const custom = {
    ...starter,
    name: 'আমার দোকান AI',
    roleTitle: 'ব্যবসা ও কাস্টমার সহকারী',
    knowledgeNotes: 'সকাল ৯টা থেকে রাত ১০টা দোকান খোলা।',
  };

  const token = encodeCustomAiToken(custom);
  assert.ok(token.length > 20);
  const decoded = decodeCustomAiToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.name, custom.name);
  assert.equal(decoded?.roleTitle, custom.roleTitle);
  assert.equal(decoded?.knowledgeNotes, custom.knowledgeNotes);
  assert.equal(decoded?.language, 'bn');

  const instr = buildCustomAiSystemInstruction(custom);
  assert.match(instr, /আমার দোকান AI/);
  assert.match(instr, /সকাল ৯টা থেকে রাত ১০টা/);

  const apkCfg = buildCustomAiApkConfig(custom, 'https://example.test');
  assert.match(apkCfg.appUrl, /^https:\/\/example\.test\/\?customAi=/);
  assert.match(apkCfg.packageId, /^com\.customai\./);
});

test('App & Website AI Builder extracts HTML, packages offline APK assets, and routes voice commands', () => {
  const sysWebsite = buildAppGeneratorSystemInstruction('website', 'bn');
  assert.match(sysWebsite, /modern website/i);

  const fencedHtml = extractHtmlFromAiResponse(
    'Here is your website:\n```html\n<!DOCTYPE html><html><head><title>Amar Dokan Web</title></head><body><h1>Hello</h1></body></html>\n```'
  );
  assert.match(fencedHtml, /^<!DOCTYPE html>/i);
  assert.equal(extractHtmlTitle(fencedHtml, 'Fallback'), 'Amar Dokan Web');

  const starterIdea = STARTER_APP_WEBSITE_IDEAS[0];
  const fallbackHtml = buildFallbackStarterHtml(starterIdea);
  const project = {
    id: 'proj-1',
    title: starterIdea.titleBn,
    target: starterIdea.target,
    prompt: starterIdea.promptBn,
    model: 'gemini-4-hydrogen' as const,
    htmlCode: fallbackHtml,
    summary: starterIdea.titleBn,
    createdAt: 1000,
    updatedAt: 1000,
  };

  const apkCfg = buildGeneratedProjectApkConfig(project, 'https://example.test');
  const apkFiles = buildAndroidStudioProjectFiles(apkCfg);
  assert.ok(apkFiles['app/src/main/assets/index.html']);
  assert.match(
    apkFiles['app/src/main/java/com/aiapp/my/ai/built/app/MainActivity.kt'],
    /file:\/\/\/android_asset\/index\.html/
  );

  assert.deepEqual(parseVoiceIntent('নিজের AI বানাও'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
  assert.deepEqual(parseVoiceIntent('একটি ওয়েবসাইট তৈরি করো'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
  assert.deepEqual(parseVoiceIntent('নিজের এ্যাপস বানাতে চাই'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
  assert.deepEqual(parseVoiceIntent('build a website'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
});

test('Device Program Runner extracts JS/HTML code, builds isolated sandbox HTML & handles voice intents', () => {
  const sysJs = buildCodeProgramSystemInstruction('js', 'bn');
  assert.match(sysJs, /JavaScript/i);

  const extractedJs = extractProgramCodeFromResponse(
    '```javascript\nconsole.log("Hello Device");\n```',
    'js'
  );
  assert.equal(extractedJs, 'console.log("Hello Device");');

  const runnerHtml = buildSandboxedRunnerHtml(
    'console.log("Test</script>");',
    'js',
    'run-test-1'
  );
  assert.match(runnerHtml, /wm_code_runner/);
  assert.match(runnerHtml, /run-test-1/);
  assert.ok(!runnerHtml.includes('Test</script>'));

  const starterHtml = STARTER_PROGRAMS[2].starterCode;
  const wrappedHtml = buildSandboxedRunnerHtml(starterHtml, 'html', 'run-html-1');
  assert.match(wrappedHtml, /wm_code_runner/);
  assert.match(wrappedHtml, /Orbit Canvas/);

  const fixPrompt = buildCodeFixPrompt('const x = ;', 'SyntaxError', 'js');
  assert.match(fixPrompt, /SyntaxError/);

  assert.deepEqual(parseVoiceIntent('প্রোগ্রাম চালাও'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
  assert.deepEqual(parseVoiceIntent('কোড লিখো'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
  assert.deepEqual(parseVoiceIntent('run a program'), {
    type: 'navigate',
    screen: 'ai-studio',
  });
});

test('AI Studio Prompt Message Box smart router detects AI, website, program & app prompts and builds Custom AI cleanly', () => {
  assert.equal(detectStudioPromptIntent('আমার দোকানের জন্য একটা হিসাব AI বানাও'), 'custom-ai');
  assert.equal(detectStudioPromptIntent('একটি সুন্দর রেস্টুরেন্ট ওয়েবসাইট বানাও'), 'website');
  assert.equal(detectStudioPromptIntent('১ থেকে ১০০ মৌলিক সংখ্যার প্রোগ্রাম চালাও'), 'code-program');
  assert.equal(detectStudioPromptIntent('একটি ক্যালকুলেটর মোবাইল অ্যাপ বানাও'), 'mobile-app');
  assert.equal(detectStudioPromptIntent('যেটাই লিখি', 'custom-ai'), 'custom-ai');

  const creatorSys = buildCustomAiCreatorSystemInstruction('bn');
  assert.match(creatorSys, /systemPrompt/);

  const parsedAi = parseGeneratedCustomAiJson(
    '```json\n{"name":"দোকান গুরু AI","roleTitle":"হিসাব সহকারী","language":"bn","voiceId":"Gacrux","thinkingLevel":"high","systemPrompt":"দোকানের সব হিসাব সহজে দাও।","knowledgeNotes":"দৈনিক বিক্রয় নোট রাখবে।","welcomeMessage":"স্বাগতম!","accentColor":"emerald"}\n```',
    'দোকান গুরু',
    'gemini-4-hydrogen',
    'bn'
  );
  assert.equal(parsedAi.name, 'দোকান গুরু AI');
  assert.equal(parsedAi.voiceId, 'Gacrux');
  assert.equal(parsedAi.accentColor, 'emerald');
});
