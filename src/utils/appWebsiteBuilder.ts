import type { AssistantLanguage, GeminiModelId } from '../types/assistant';
import type { AndroidApkBuildConfig } from './androidApkBuilder';

export type GeneratedProjectTarget = 'mobile-app' | 'website';

export interface BuildLogEntry {
  id: string;
  stage: 1 | 2 | 3 | 4;
  message: string;
  timestamp: string;
}

export interface GeneratedProject {
  id: string;
  title: string;
  target: GeneratedProjectTarget;
  prompt: string;
  model: GeminiModelId;
  htmlCode: string;
  summary: string;
  createdAt: number;
  updatedAt: number;
}

export const GENERATED_PROJECTS_STORAGE_KEY = 'wm_generated_apps_websites_v1';

export interface StarterProjectIdea {
  id: string;
  titleBn: string;
  titleEn: string;
  target: GeneratedProjectTarget;
  promptBn: string;
  promptEn: string;
}

export const STARTER_APP_WEBSITE_IDEAS: StarterProjectIdea[] = [
  {
    id: 'shop-khata-app',
    titleBn: 'দোকানের হিসাব ও বিলিং অ্যাপ',
    titleEn: 'Shop Ledger & Billing App',
    target: 'mobile-app',
    promptBn:
      'আমার দোকানের জন্য একটি আধুনিক বাংলা হিসাব-নিকাশ ও ক্যাশ-মেমো অ্যাপ বানাও যেখানে আয়, খরচ, বাকি টাকা যোগ করা যাবে, মোট লাভ দেখাবে এবং রসিদ ডাউনলোড বা প্রিন্ট করা যাবে।',
    promptEn:
      'Build a modern shop ledger and billing mobile app with daily sales, expenses, due tracking, profit summary, and printable receipt slip saved in localStorage.',
  },
  {
    id: 'modern-business-website',
    titleBn: 'আধুনিক বিজনেস ও সার্ভিস ওয়েবসাইট',
    titleEn: 'Modern Business & Agency Website',
    target: 'website',
    promptBn:
      'একটি প্রফেশনাল বাংলা ও ইংরেজি ডিজিটাল সার্ভিস এবং পোর্টফোলিও ওয়েবসাইট বানাও যেখানে সুন্দর হিরো সেকশন, সার্ভিস কার্ড, প্রাইসিং ক্যালকুলেটর এবং কন্টাক্ট/বুকিং ফর্ম থাকবে।',
    promptEn:
      'Create a responsive modern digital agency and portfolio website with hero section, interactive service cards, instant price estimator, testimonials, and working booking form.',
  },
  {
    id: 'quiz-study-app',
    titleBn: 'স্মার্ট কুইজ ও পড়াশোনা অ্যাপ',
    titleEn: 'Smart Study & Quiz App',
    target: 'mobile-app',
    promptBn:
      'ছাত্র-ছাত্রীদের জন্য একটি বাংলা ও সাধারণ জ্ঞান কুইজ গেম ও স্টাডি টাইমার অ্যাপ বানাও যেখানে ১০টি প্রশ্ন, টাইমার, লাইভ স্কোর এবং ভুল-শুদ্ধ ব্যাখ্যা দেখাবে।',
    promptEn:
      'Build an interactive study timer and 10-question general knowledge quiz app with instant scoring, timer countdown, and detailed answer explanations.',
  },
  {
    id: 'restaurant-order-website',
    titleBn: 'রেস্টুরেন্ট মেনু ও অনলাইন অর্ডার ওয়েবসাইট',
    titleEn: 'Restaurant Menu & Order Website',
    target: 'website',
    promptBn:
      'একটি আকর্ষণীয় বাংলা ও ফিউশন রেস্টুরেন্ট ওয়েবসাইট বানাও যেখানে খাবারের ক্যাটাগরি ফিল্টার, অর্ডার কার্ট, মোট বিল হিসাব এবং টেবিল বুকিং সিস্টেম থাকবে।',
    promptEn:
      'Build an appetizing restaurant menu and online ordering website with category filter, live shopping cart, tax/total calculation, and table reservation confirmation.',
  },
];

export function slugifyProjectTitle(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || 'my-ai-built-app';
}

export function buildAppGeneratorSystemInstruction(
  target: GeneratedProjectTarget,
  language: AssistantLanguage
): string {
  const targetLabel =
    target === 'mobile-app'
      ? 'mobile-first interactive Android WebApp (sized seamlessly for a 390px phone screen with bottom/top navigation, touch-friendly >=44px buttons, and native app feel)'
      : 'full responsive modern website (with clean desktop navigation, hero section, organized content sections, interactive widgets/forms, and responsive mobile layout)';

  const langHint =
    language === 'bn'
      ? 'Use crisp, natural Bengali (বাংলা) labels alongside clean English where appropriate unless the user asks strictly for English.'
      : language === 'hi'
        ? 'Use natural Hindi or English matching the user prompt.'
        : 'Use clean, clear English unless the user prompt requests another language.';

  return [
    'You are World Master Pro AI Studio — an elite full-stack UI/UX engineer and web/app compiler.',
    `Generate ONE complete, self-contained, immediately runnable HTML5 document for a ${targetLabel}.`,
    langHint,
    'STRICT TECHNICAL REQUIREMENTS:',
    '1. Output ONLY a complete HTML5 document starting with <!DOCTYPE html> and ending with </html> (no prose before or after, optionally wrapped in one ```html code block).',
    '2. Include <meta charset="UTF-8"> and <meta name="viewport" content="width=device-width, initial-scale=1.0">.',
    '3. Write all CSS cleanly inside <style> and all interactive JavaScript inside <script>. Do NOT rely on external CDN scripts, external images that fail, or external stylesheets that could fail offline — use clean CSS gradients, inline SVG icons, and modern flexbox/grid.',
    '4. Every button, calculator, tab, form, search, cart, or game control mentioned in the prompt MUST genuinely work via JavaScript and persist helpful user data in localStorage (with try/catch).',
    '5. Never use alert(), confirm(), or prompt() — render sleek inline toast banners or in-page modals inside the app UI instead.',
    '6. Make typography legible, contrast high, touch targets >= 42px, and spacing balanced with zero overflowing horizontal scroll.',
  ].join('\n');
}

export function buildGenerationPrompt(
  userPrompt: string,
  target: GeneratedProjectTarget,
  existingHtml?: string
): string {
  const modeLine =
    target === 'mobile-app'
      ? 'Target format: Mobile App UI (works standalone offline & inside Android WebView APK).'
      : 'Target format: Responsive Modern Website (desktop + mobile adaptive).';

  if (existingHtml && existingHtml.trim().length > 80) {
    return [
      modeLine,
      `User modification / upgrade request: ${userPrompt.trim()}`,
      'Update the existing HTML5 code below to apply the requested changes while preserving all working functionality and improving polish:',
      '```html',
      existingHtml.slice(0, 24000),
      '```',
    ].join('\n\n');
  }

  return [
    modeLine,
    `Build exactly what the user requested: ${userPrompt.trim()}`,
    'Ensure rich visual hierarchy, real interactive JavaScript features, and an intuitive interface ready to test immediately.',
  ].join('\n\n');
}

export function extractHtmlFromAiResponse(
  rawText: string,
  fallbackTitle = 'AI Built App'
): string {
  let cleaned = (rawText || '').trim();

  // Strip ```html ... ``` or ``` ... ``` fences if present
  const fenceMatch = /```(?:html|htm)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  const docIdx = cleaned.search(/<!doctype\s+html/i);
  const htmlIdx = cleaned.search(/<html[\s>]/i);
  if (docIdx >= 0) {
    cleaned = cleaned.slice(docIdx);
  } else if (htmlIdx >= 0) {
    cleaned = `<!DOCTYPE html>\n${cleaned.slice(htmlIdx)}`;
  }

  const endIdx = cleaned.toLowerCase().lastIndexOf('</html>');
  if (endIdx >= 0) {
    cleaned = cleaned.slice(0, endIdx + '</html>'.length);
  }

  // If output is an HTML fragment without full wrapper, wrap cleanly
  if (!/<html[\s>]/i.test(cleaned)) {
    const safeTitle = fallbackTitle.replace(/[<>]/g, '');
    return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #090d1a; color: #f8fafc; padding: 20px; line-height: 1.6; }
    .card { max-width: 720px; margin: 0 auto; background: #111827; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; padding: 20px; }
  </style>
</head>
<body>
  <div class="card">${cleaned || '<p>অ্যাপ তৈরি সম্পন্ন হয়েছে।</p>'}</div>
</body>
</html>`;
  }

  return cleaned;
}

export function extractHtmlTitle(html: string, fallback: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const raw = match?.[1]?.replace(/\s+/g, ' ').trim();
  if (raw && raw.length >= 2 && raw.length <= 70) {
    return raw;
  }
  return fallback.slice(0, 50) || 'My AI App';
}

export function buildGeneratedProjectApkConfig(
  project: GeneratedProject,
  baseOrigin?: string
): AndroidApkBuildConfig {
  const slug = slugifyProjectTitle(project.title).replace(/-/g, '.');
  const origin =
    baseOrigin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app');

  return {
    appName: project.title.trim() || 'My AI App',
    packageId: `com.aiapp.${slug}`,
    versionName: '1.0',
    versionCode: 10,
    appUrl: origin,
    embeddedHtml: project.htmlCode,
    enableMicrophone: true,
    enableCamera: false,
    enableLocation: true,
    enableFlashlight: false,
  };
}

export function buildFallbackStarterHtml(
  idea: StarterProjectIdea
): string {
  return extractHtmlFromAiResponse(
    `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${idea.titleBn}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #070b18; color: #f1f5f9; min-height: 100vh; padding: 18px; }
    .wrap { max-width: 780px; margin: 0 auto; }
    .hero { background: linear-gradient(135deg, #0ea5e9, #6366f1); border-radius: 20px; padding: 22px; color: #fff; margin-bottom: 16px; }
    .hero h1 { margin: 0 0 6px; font-size: 22px; }
    .hero p { margin: 0; opacity: 0.92; font-size: 13px; }
    .panel { background: #111827; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; padding: 16px; margin-bottom: 14px; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; }
    input, select, button { min-height: 42px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16); padding: 0 12px; font-size: 14px; }
    input, select { flex: 1; min-width: 140px; background: #090d16; color: #fff; }
    button { background: #22d3ee; color: #05101a; font-weight: 700; border: none; cursor: pointer; }
    .item { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); margin-top: 8px; font-size: 13px; }
    .stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 14px; }
    .stat { background: #0f172a; border: 1px solid rgba(34,211,238,0.28); border-radius: 14px; padding: 12px; }
    .stat small { color: #94a3b8; display: block; font-size: 11px; }
    .stat strong { font-size: 20px; color: #38bdf8; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <h1>${idea.titleBn}</h1>
      <p>লাইভ প্রিভিউ ও ইন্টারেক্টিভ ডেমো — উপরে আপনার পছন্দমতো প্রম্পট লিখে নতুন অ্যাপ বা ওয়েবসাইট বানান!</p>
    </div>
    <div class="stats">
      <div class="stat"><small>মোট এন্ট্রি / আইটেম</small><strong id="countStat">0</strong></div>
      <div class="stat"><small>মোট হিসাব</small><strong id="totalStat">৳ 0</strong></div>
    </div>
    <div class="panel">
      <div class="row">
        <input id="titleInput" type="text" placeholder="বিবরণ লিখুন (যেমন: বিক্রি বা নোট)" />
        <input id="amountInput" type="number" placeholder="পরিমাণ (টাকা)" />
        <button id="addBtn" type="button">যোগ করুন</button>
      </div>
      <div id="list"></div>
    </div>
  </div>
  <script>
    const key = 'wm_starter_items_v1';
    let items = [];
    try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
    function render() {
      const list = document.getElementById('list');
      document.getElementById('countStat').textContent = String(items.length);
      const sum = items.reduce((a, b) => a + Number(b.amount || 0), 0);
      document.getElementById('totalStat').textContent = '৳ ' + sum;
      list.innerHTML = items.map((it, idx) =>
        '<div class="item"><span>' + it.title + '</span><strong>৳ ' + it.amount + '</strong></div>'
      ).join('') || '<p style="color:#94a3b8;font-size:13px;">এখনো কোনো এন্ট্রি নেই। উপরে যোগ করুন।</p>';
    }
    document.getElementById('addBtn').addEventListener('click', () => {
      const t = document.getElementById('titleInput');
      const a = document.getElementById('amountInput');
      if (!t.value.trim()) return;
      items.unshift({ title: t.value.trim(), amount: Number(a.value || 0) });
      try { localStorage.setItem(key, JSON.stringify(items)); } catch {}
      t.value = ''; a.value = '';
      render();
    });
    render();
  </script>
</body>
</html>`,
    idea.titleBn
  );
}

export function loadSavedGeneratedProjects(): GeneratedProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GENERATED_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 16);
    }
  } catch {
    // ignore storage read error
  }
  return [];
}

export function saveGeneratedProjects(projects: GeneratedProject[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GENERATED_PROJECTS_STORAGE_KEY,
      JSON.stringify(projects.slice(0, 16))
    );
  } catch {
    // ignore storage write error
  }
}
