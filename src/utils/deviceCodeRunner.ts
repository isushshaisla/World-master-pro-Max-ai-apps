import type { AssistantLanguage, GeminiModelId } from '../types/assistant';
import { extractHtmlFromAiResponse } from './appWebsiteBuilder';

export type ProgramCodeMode = 'js' | 'html';

export interface ConsoleOutputLine {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info' | 'system';
  text: string;
  timestamp: string;
}

export interface SavedCodeProgram {
  id: string;
  title: string;
  mode: ProgramCodeMode;
  prompt: string;
  code: string;
  model: GeminiModelId;
  updatedAt: number;
}

export const CODE_PROGRAMS_STORAGE_KEY = 'wm_device_code_programs_v1';

export interface StarterProgramPreset {
  id: string;
  titleBn: string;
  titleEn: string;
  mode: ProgramCodeMode;
  promptBn: string;
  promptEn: string;
  starterCode: string;
}

export const STARTER_PROGRAMS: StarterProgramPreset[] = [
  {
    id: 'prime-calculator',
    titleBn: '১-১০০ মৌলিক সংখ্যা ও গুণিতক প্রোগ্রাম',
    titleEn: 'Prime Number & Math Runner',
    mode: 'js',
    promptBn: '১ থেকে ১০০ পর্যন্ত সব মৌলিক সংখ্যা বের করে যোগফল ও পরিসংখ্যান দেখাও।',
    promptEn: 'Find all prime numbers from 1 to 100 and print count and sum.',
    starterCode: `// ১ থেকে ১০০ পর্যন্ত মৌলিক সংখ্যা নির্ণয় প্রোগ্রাম
function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

const primes = [];
for (let i = 1; i <= 100; i++) {
  if (isPrime(i)) primes.push(i);
}

const totalSum = primes.reduce((a, b) => a + b, 0);
console.log('মোট মৌলিক সংখ্যা:', primes.length);
console.log('সংখ্যাগুলো:', primes.join(', '));
console.log('সবগুলোর যোগফল:', totalSum);
`,
  },
  {
    id: 'device-diagnostics',
    titleBn: 'ডিভাইস তথ্য ও পারফরম্যান্স প্রোগ্রাম',
    titleEn: 'Device Metrics & Benchmark',
    mode: 'js',
    promptBn: 'আমার ডিভাইসের CPU থ্রেড, স্ক্রিন সাইজ, ভাষা ও টাইমজোন পরীক্ষা করে দেখাও।',
    promptEn: 'Inspect device screen, hardware concurrency, timezone and benchmark calculation speed.',
    starterCode: `// ডিভাইস হার্ডওয়্যার ও স্পিড বেঞ্চমার্ক
console.log('স্ক্রিন রেজোলিউশন:', window.screen.width + 'x' + window.screen.height);
console.log('ভাষা (Locale):', navigator.language);
console.log('CPU কোর / থ্রেড:', navigator.hardwareConcurrency || 'N/A');
console.log('টাইমজোন:', Intl.DateTimeFormat().resolvedOptions().timeZone);

const t0 = performance.now();
let calc = 0;
for (let i = 0; i < 500000; i++) calc += Math.sqrt(i);
const ms = (performance.now() - t0).toFixed(2);
console.log('৫ লক্ষ হিসাব সম্পন্ন হয়েছে:', ms + ' ms', '| ফল:', Math.round(calc));
`,
  },
  {
    id: 'canvas-particle-app',
    titleBn: 'ভিজ্যুয়াল ক্যানভাস ও ইন্টার‍্যাক্টিভ প্রোগ্রাম',
    titleEn: 'Interactive Canvas Visualizer',
    mode: 'html',
    promptBn: 'রঙিন অ্যানিমেটেড সোলার অরবিট ও স্পিড কন্ট্রোলসহ একটি লাইভ ক্যানভাস প্রোগ্রাম বানাও।',
    promptEn: 'Build an animated interactive orbital canvas visualizer with speed controls.',
    starterCode: `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Live Orbit Program</title>
  <style>
    body { margin: 0; background: #060814; color: #f8fafc; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 14px; }
    canvas { width: 100%; max-width: 420px; height: 280px; border-radius: 18px; border: 1px solid rgba(34,211,238,0.35); background: radial-gradient(circle at center, #0f172a, #040610); }
    .bar { margin-top: 12px; display: flex; gap: 10px; align-items: center; font-size: 13px; }
    button { min-height: 38px; padding: 0 14px; border-radius: 10px; border: none; background: #22d3ee; color: #05101a; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <canvas id="cv" width="420" height="280"></canvas>
  <div class="bar">
    <button id="toggle">Pause / Play</button>
    <span id="spdText">গতি: 1x</span>
    <button id="faster">+ Speed</button>
  </div>
  <script>
    const c = document.getElementById('cv');
    const ctx = c.getContext('2d');
    let angle = 0, running = true, speed = 1;
    function frame() {
      ctx.fillStyle = 'rgba(4, 6, 16, 0.22)';
      ctx.fillRect(0, 0, c.width, c.height);
      const cx = c.width / 2, cy = c.height / 2;
      ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fillStyle = '#38bdf8'; ctx.fill();
      for (let r = 1; r <= 4; r++) {
        const radius = r * 28;
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.stroke();
        const a = angle * (1.4 - r * 0.2);
        const px = cx + Math.cos(a) * radius, py = cy + Math.sin(a) * radius;
        ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fillStyle = ['#22d3ee','#34d399','#f472b6','#fbbf24'][r-1]; ctx.fill();
      }
      if (running) angle += 0.03 * speed;
      requestAnimationFrame(frame);
    }
    document.getElementById('toggle').onclick = () => { running = !running; console.log('Animation running:', running); };
    document.getElementById('faster').onclick = () => { speed = speed >= 4 ? 1 : speed + 1; document.getElementById('spdText').textContent = 'গতি: ' + speed + 'x'; console.log('Speed changed:', speed + 'x'); };
    console.log('Orbit Canvas Program Started');
    frame();
  </script>
</body>
</html>`,
  },
];

export function buildCodeProgramSystemInstruction(
  mode: ProgramCodeMode,
  language: AssistantLanguage
): string {
  const langLabel =
    language === 'bn' ? 'Bengali (বাংলা) and clean English' : language === 'hi' ? 'Hindi or English' : 'English';

  if (mode === 'js') {
    return [
      'You are an expert JavaScript Programmer & Device Automation Coder.',
      `Write clean, immediately executable modern browser JavaScript code tailored to the user's request (${langLabel} logs).`,
      'RULES:',
      '1. Output ONLY runnable JavaScript code inside one ```javascript block (or plain JS without commentary prose).',
      '2. Always print clear, meaningful results using console.log(...).',
      '3. Never use alert(), confirm(), prompt(), Node.js-only require(), or external network fetches unless asked.',
      '4. Handle edge cases safely without infinite loops.',
    ].join('\n');
  }

  return [
    'You are an expert Full-Stack Interactive Program & UI Builder.',
    `Generate a complete, single-file runnable HTML5 + CSS + JavaScript program (${langLabel}).`,
    'RULES:',
    '1. Output ONLY complete HTML5 starting with <!DOCTYPE html> and ending with </html>.',
    '2. Log key build/runtime milestones with console.log(...) so the device console displays live telemetry.',
    '3. Keep all styles & JS self-contained inside the HTML with touch-friendly interactive UI and zero external dependencies.',
    '4. Never use alert(), confirm(), or prompt().',
  ].join('\n');
}

export function extractProgramCodeFromResponse(
  rawText: string,
  mode: ProgramCodeMode
): string {
  if (mode === 'html') {
    return extractHtmlFromAiResponse(rawText, 'AI Program Build');
  }
  let cleaned = (rawText || '').trim();
  const fenceMatch = /```(?:javascript|js|ts|typescript)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }
  return cleaned;
}

export function buildCodeFixPrompt(
  code: string,
  errorText: string,
  mode: ProgramCodeMode
): string {
  return [
    `The ${mode === 'js' ? 'JavaScript' : 'HTML5/JS'} program below threw this error when running on the device:`,
    `ERROR: ${errorText}`,
    'Fix the bug cleanly and return the complete corrected runnable code only:',
    '```' + (mode === 'js' ? 'javascript' : 'html'),
    code.slice(0, 22000),
    '```',
  ].join('\n\n');
}

/**
 * Generates an isolated HTML5 sandbox harness that runs user/AI JS or HTML programs
 * cleanly inside `<iframe sandbox="allow-scripts">` and streams console/error/timing events
 * back via `window.parent.postMessage`.
 */
export function buildSandboxedRunnerHtml(
  code: string,
  mode: ProgramCodeMode,
  runId: string
): string {
  const safeRunId = JSON.stringify(runId);

  const bridgeScript = `
<script>
(function(){
  var RUN_ID = ${safeRunId};
  var startedAt = performance.now();
  function serialize(val) {
    if (typeof val === 'string') return val;
    if (val instanceof Error) return val.stack || val.message || String(val);
    try { return JSON.stringify(val); } catch (e) { return String(val); }
  }
  function emit(level, args) {
    var msg = Array.prototype.slice.call(args).map(serialize).join(' ');
    try {
      window.parent.postMessage({ source: 'wm_code_runner', runId: RUN_ID, level: level, text: msg }, '*');
    } catch (e) {}
  }
  ['log','info','warn','error'].forEach(function(fn){
    var orig = console[fn] ? console[fn].bind(console) : function(){};
    console[fn] = function() {
      emit(fn, arguments);
      try { orig.apply(console, arguments); } catch (e) {}
    };
  });
  window.print = function() { emit('log', arguments); };
  window.alert = function(m) { emit('info', ['[Dialog]', m]); };
  window.onerror = function(msg, src, line, col, err) {
    emit('error', [msg + (line ? ' (line ' + line + ')' : '')]);
    return true;
  };
  window.addEventListener('unhandledrejection', function(ev) {
    emit('error', ['Unhandled Promise Rejection:', ev.reason]);
  });
  window.addEventListener('load', function() {
    var elapsed = Math.round(performance.now() - startedAt);
    try {
      window.parent.postMessage({ source: 'wm_code_runner', runId: RUN_ID, level: 'done', durationMs: elapsed }, '*');
    } catch (e) {}
  });
})();
</script>`;

  if (mode === 'js') {
    // Prevent </script> tag breakout inside embedded JS code
    const safeJs = (code || '').replace(/<\/script/gi, '<\\/script');
    return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #070b16; color: #cbd5e1; padding: 14px; font-size: 12px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 8px; background: rgba(34,211,238,0.14); color: #67e8f9; border: 1px solid rgba(34,211,238,0.35); margin-bottom: 10px; }
    pre { margin: 0; white-space: pre-wrap; word-break: break-word; line-height: 1.55; color: #e2e8f0; }
  </style>
  ${bridgeScript}
</head>
<body>
  <div class="badge">Device JS Sandbox Active</div>
  <pre id="visualOut"></pre>
  <script>
    (function(){
      var outEl = document.getElementById('visualOut');
      var origLog = console.log;
      console.log = function() {
        origLog.apply(console, arguments);
        if (outEl) {
          var line = Array.prototype.slice.call(arguments).map(function(v){
            if (typeof v === 'string') return v;
            try { return JSON.stringify(v); } catch(e) { return String(v); }
          }).join(' ');
          outEl.textContent += line + '\\n';
        }
      };
    })();
  </script>
  <script>
${safeJs}
  </script>
</body>
</html>`;
  }

  // HTML mode: inject telemetry bridge inside <head> or prepend safely
  const rawHtml = (code || '').trim();
  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${bridgeScript}`);
  }
  if (/<html[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${bridgeScript}</head>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="UTF-8" />${bridgeScript}</head><body>${rawHtml}</body></html>`;
}

export function loadSavedPrograms(): SavedCodeProgram[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CODE_PROGRAMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.slice(0, 15);
  } catch {
    // ignore storage errors
  }
  return [];
}

export function savePrograms(programs: SavedCodeProgram[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CODE_PROGRAMS_STORAGE_KEY, JSON.stringify(programs.slice(0, 15)));
  } catch {
    // ignore storage errors
  }
}
