import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { getGptAstra63Directive } from './src/data/gptAstra63Prompt';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Live API (BidiGenerateContent) requires v1beta
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_MODELS = new Set([
  'chatgpt-astra-6.3',
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

const ALLOWED_TTS_MODELS = new Set([
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
]);

const ALLOWED_FEMALE_VOICES = new Set([
  'Kore',
  'Aoede',
  'Leda',
  'Callirrhoe',
  'Autonoe',
  'Despina',
  'Sulafat',
  'Gacrux',
  'Vindemiatrix',
  'Achernar',
  'Laomedeia',
]);

const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium', 'high']);

function isAstra63Model(model?: string): boolean {
  return model === 'chatgpt-astra-6.3' || model === 'gpt-astra-6.3';
}

function resolveModel(model?: string): string {
  if (isAstra63Model(model)) return 'gemini-4-hydrogen';
  if (model && ALLOWED_MODELS.has(model)) return model;
  return 'gemini-4-hydrogen';
}

function resolveTtsModel(ttsModel?: string): string {
  if (ttsModel && ALLOWED_TTS_MODELS.has(ttsModel)) return ttsModel;
  return 'gemini-3.8-flash-tts';
}

function resolveFemaleVoice(voice?: string): string {
  if (voice && ALLOWED_FEMALE_VOICES.has(voice)) return voice;
  return 'Kore';
}

function sanitizeTimeZone(tz?: unknown, fallback = 'Asia/Kolkata'): string {
  if (typeof tz !== 'string' || !tz.trim()) return fallback;
  const candidate = tz.trim().slice(0, 80);
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
}

function sanitizeSafeHttpsUrl(rawUrl: unknown, fallbackUrl: string): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallbackUrl;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to safe fallback
  }
  return fallbackUrl;
}

const API_RATE_WINDOW_MS = 60_000;
const API_RATE_MAX_REQUESTS = 90;
const apiRateHits = new Map<string, { count: number; resetAt: number }>();

function apiRateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const entry = apiRateHits.get(key);
  if (!entry || now > entry.resetAt) {
    apiRateHits.set(key, { count: 1, resetAt: now + API_RATE_WINDOW_MS });
    if (apiRateHits.size > 500) {
      for (const [k, v] of apiRateHits.entries()) {
        if (now > v.resetAt) apiRateHits.delete(k);
      }
    }
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > API_RATE_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Too many requests in a short time. Please wait a moment and try again.',
    });
    return;
  }
  next();
}

function getApiErrorDetails(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const rawMsg = e?.message || 'Unexpected error communicating with Gemini AI.';
  const msg = rawMsg.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]');
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || e?.status === 403) {
    return {
      status: 403,
      message: 'Gemini API key is missing or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Please wait briefly or check your billing tier.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured on the server.',
    };
  }
  return { status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500, message: msg };
}

function extractSources(interaction: { steps?: Array<Record<string, unknown>> }): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return sources;
}

function safeWsSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

const BN_MONTHS_SRV = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const BN_DAYS_SRV: Record<string, string> = {
  Sunday: 'রবিবার',
  Monday: 'সোমবার',
  Tuesday: 'মঙ্গলবার',
  Wednesday: 'বুধবার',
  Thursday: 'বৃহস্পতিবার',
  Friday: 'শুক্রবার',
  Saturday: 'শনিবার',
};

function toBnDigitsServer(val: string | number): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(val).replace(/\d/g, (d) => map[d] ?? d);
}

function formatBnDateServer(dateIso: string, tz = 'Asia/Kolkata') {
  try {
    const [y, m, d] = dateIso.split('-').map(Number);
    const probe = new Date(Date.UTC(y, Math.max(0, m - 1), d, 12, 0, 0));
    const dayEn = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(probe);
    const dayBn = BN_DAYS_SRV[dayEn] || dayEn;
    const dateBn = `${toBnDigitsServer(d)} ${BN_MONTHS_SRV[Math.max(0, Math.min(11, m - 1))]} ${toBnDigitsServer(y)}`;
    return { dateBn, dayBn, dayEn };
  } catch {
    return { dateBn: dateIso, dayBn: '', dayEn: '' };
  }
}

function decodeWmoCodeServer(code: number): { bn: string; en: string } {
  if (code === 0) return { bn: 'পরিষ্কার রোদ্রোজ্জ্বল আকাশ', en: 'Clear sky' };
  if (code === 1 || code === 2) return { bn: 'আংশিক মেঘলা আকাশ', en: 'Partly cloudy' };
  if (code === 3) return { bn: 'মেঘলা আকাশ', en: 'Overcast' };
  if (code === 45 || code === 48) return { bn: 'কুয়াশাচ্ছন্ন আবহাওয়া', en: 'Foggy' };
  if (code >= 51 && code <= 57) return { bn: 'হালকা গুঁড়ি গুঁড়ি বৃষ্টি', en: 'Light drizzle' };
  if (code >= 61 && code <= 65) return { bn: 'বৃষ্টিপাত', en: 'Rain' };
  if (code === 66 || code === 67) return { bn: 'শীতল বৃষ্টি', en: 'Freezing rain' };
  if (code >= 71 && code <= 77) return { bn: 'তুষারপাত', en: 'Snowfall' };
  if (code >= 80 && code <= 82) return { bn: 'বৃষ্টি ও ঝোড়ো হাওয়া', en: 'Rain showers' };
  if (code >= 95 && code <= 99) return { bn: 'বজ্রবিদ্যুৎসহ ঝড়-বৃষ্টি', en: 'Thunderstorm' };
  return { bn: 'পরিবর্তনশীল আবহাওয়া', en: 'Variable weather' };
}

async function fetchOpenMeteoWeather(
  lat: number,
  lng: number,
  locationLabel: string,
  timeZoneHint = 'Asia/Kolkata'
) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lng))}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(6500) });
  if (!resp.ok) {
    throw new Error(`Weather provider status ${resp.status}`);
  }
  const data = (await resp.json()) as {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const tz = data.timezone || timeZoneHint || 'Asia/Kolkata';
  const curCode = Number(data.current?.weather_code ?? 0);
  const curDesc = decodeWmoCodeServer(curCode);
  const times = data.daily?.time ?? [];
  const daily = times.map((dateIso, i) => {
    const code = Number(data.daily?.weather_code?.[i] ?? 0);
    const desc = decodeWmoCodeServer(code);
    const meta = formatBnDateServer(dateIso, tz);
    return {
      dateIso,
      dateLabelBn: meta.dateBn,
      dateLabelEn: dateIso,
      dayNameBn: meta.dayBn,
      dayNameEn: meta.dayEn,
      conditionBn: desc.bn,
      conditionEn: desc.en,
      tempMaxC: Number(data.daily?.temperature_2m_max?.[i] ?? 0),
      tempMinC: Number(data.daily?.temperature_2m_min?.[i] ?? 0),
      precipitationChance: Number(data.daily?.precipitation_probability_max?.[i] ?? 0),
    };
  });

  return {
    locationLabel,
    lat,
    lng,
    timeZone: tz,
    fetchedAtIso: new Date().toISOString(),
    current: {
      tempC: Number(data.current?.temperature_2m ?? 0),
      feelsLikeC: Number(data.current?.apparent_temperature ?? 0),
      humidity: Number(data.current?.relative_humidity_2m ?? 0),
      windKmh: Number(data.current?.wind_speed_10m ?? 0),
      precipitationMm: Number(data.current?.precipitation ?? 0),
      conditionBn: curDesc.bn,
      conditionEn: curDesc.en,
    },
    daily,
  };
}

function extractYouTubeVideoId(url?: string): string {
  if (!url) return '';
  const match =
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([A-Za-z0-9_-]{11})/i.exec(
      url
    );
  return match ? match[1] : '';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(self), microphone=(self)');
    next();
  });

  app.use(express.json({ limit: '16mb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    const parseErr = err as { type?: string; status?: number };
    if (parseErr?.type === 'entity.parse.failed' || parseErr?.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (parseErr?.type === 'entity.too.large' || parseErr?.status === 413) {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    next(err);
  });

  app.use('/api/gemini', apiRateLimiter);
  app.use('/api/youtube', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      defaultModel: 'chatgpt-astra-6.3',
      supportedModels: Array.from(ALLOWED_MODELS),
      ttsModel: 'gemini-3.8-flash-tts',
      liveVoiceModel: 'gemini-4-live',
      allowedVoices: Array.from(ALLOWED_FEMALE_VOICES),
    });
  });

  app.get('/api/live-weather', async (req, res) => {
    try {
      const lat = Number(req.query.lat ?? 24.1833);
      const lng = Number(req.query.lng ?? 88.2833);
      const place =
        typeof req.query.place === 'string' && req.query.place.trim()
          ? req.query.place.trim().slice(0, 120)
          : 'West Bengal, India';
      const tz = sanitizeTimeZone(req.query.tz, 'Asia/Kolkata');
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ error: 'Valid latitude (-90..90) and longitude (-180..180) are required.' });
        return;
      }
      const report = await fetchOpenMeteoWeather(lat, lng, place, tz);
      res.json(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch weather right now.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const {
        message,
        history = [],
        systemInstruction,
        model,
        thinkingLevel,
        useSearch = true,
        liveContext,
      } = req.body ?? {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }
      const safeMessage = message.trim().slice(0, 32_000);

      const resolvedModel = resolveModel(model);
      const inputTurns: Array<{
        type: 'user_input' | 'model_output';
        content: Array<{ type: 'text'; text: string }>;
      }> = [];

      if (Array.isArray(history)) {
        for (const item of history.slice(-10)) {
          if (item && typeof item.text === 'string' && item.text.trim()) {
            inputTurns.push({
              type: item.role === 'assistant' ? 'model_output' : 'user_input',
              content: [{ type: 'text', text: item.text.slice(0, 16_000) }],
            });
          }
        }
      }

      inputTurns.push({
        type: 'user_input',
        content: [{ type: 'text', text: safeMessage }],
      });

      const needsWeather =
        /(আবহাওয়া|ওয়েদার|বৃষ্টি|তাপমাত্রা|গরম|শীত|ঝড়|weather|forecast|temperature|rain|humidity|मौसम|बारिश)/i.test(
          safeMessage
        );
      const needsLiveNews =
        /(খবর|নিউজ|সংবাদ|আপডেট|লাইভ|শিরোনাম|কবে|কখন|তারিখ|news|headline|breaking|live update|happening|date|today|समाचार|खबर)/i.test(
          safeMessage
        );

      const userTz = sanitizeTimeZone(liveContext?.timeZone, 'Asia/Kolkata');
      const nowIso = new Intl.DateTimeFormat('en-CA', {
        timeZone: userTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const nowBn = formatBnDateServer(nowIso, userTz);
      const nowClock = new Intl.DateTimeFormat('en-US', {
        timeZone: userTz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date());

      const extraContextLines: string[] = [
        `[AUTHORITATIVE LIVE SERVER CLOCK (${userTz})] Today: ${nowBn.dateBn}, ${nowBn.dayBn} (${nowIso}, ${nowBn.dayEn}), Current Time: ${nowClock}.`,
      ];

      if (liveContext && typeof liveContext.placeLabel === 'string' && liveContext.placeLabel.trim()) {
        extraContextLines.push(
          `[USER LIVE LOCATION] ${liveContext.placeLabel.trim().slice(0, 120)} (Lat ${liveContext.lat ?? '?'}, Lng ${liveContext.lng ?? '?'}). When reporting local news or weather, tailor updates to this place first.`
        );
      }

      if (needsWeather) {
        try {
          const validLat =
            liveContext &&
            typeof liveContext.lat === 'number' &&
            Number.isFinite(liveContext.lat) &&
            liveContext.lat >= -90 &&
            liveContext.lat <= 90;
          const validLng =
            liveContext &&
            typeof liveContext.lng === 'number' &&
            Number.isFinite(liveContext.lng) &&
            liveContext.lng >= -180 &&
            liveContext.lng <= 180;
          const wLat = validLat ? liveContext.lat : 22.5726;
          const wLng = validLng ? liveContext.lng : 88.3639;
          const wLabel =
            liveContext && typeof liveContext.placeLabel === 'string' && liveContext.placeLabel.trim()
              ? liveContext.placeLabel.trim().slice(0, 120)
              : 'Kolkata / West Bengal, India';
          const weatherReport = await fetchOpenMeteoWeather(wLat, wLng, wLabel, userTz);
          const dailyText = weatherReport.daily
            .map(
              (d) =>
                `- ${d.dateLabelBn} (${d.dayNameBn} / ${d.dateIso}): ${d.conditionBn} (${d.conditionEn}), সর্বোচ্চ ${Math.round(d.tempMaxC)}°C, সর্বনিম্ন ${Math.round(d.tempMinC)}°C, বৃষ্টির সম্ভাবনা ${d.precipitationChance}%`
            )
            .join('\n');
          extraContextLines.push(
            `[VERIFIED LIVE WEATHER & 7-DAY DATE FORECAST FOR ${weatherReport.locationLabel}]`,
            `Current: ${weatherReport.current.conditionBn}, ${weatherReport.current.tempC}°C (অনুভূত ${weatherReport.current.feelsLikeC}°C), আর্দ্রতা ${weatherReport.current.humidity}%, বাতাস ${weatherReport.current.windKmh} km/h.`,
            dailyText,
            'Always cite the exact Bengali/English date and day for every weather day mentioned.'
          );
        } catch {
          // Non-fatal: model will still use live google_search grounding
        }
      }

      if (needsLiveNews) {
        extraContextLines.push(
          '[NEWS & EVENT DATE/TIME RULE] Search live verified news and ALWAYS explicitly state exact Date (তারিখ), Day (বার), Time/Schedule (কবে, কখন) in your spoken Bengali reply.'
        );
      }

      const hasMasterPrompt =
        typeof systemInstruction === 'string' &&
        systemInstruction.includes('ASTRA 6.3');

      if (!hasMasterPrompt) {
        extraContextLines.unshift(
          getGptAstra63Directive({
            webSearchEnabled: Boolean(useSearch || needsWeather || needsLiveNews),
            mode: 'chat',
          })
        );
      }

      const finalSystemInstruction = [
        typeof systemInstruction === 'string' && systemInstruction.trim()
          ? systemInstruction.trim()
          : '',
        extraContextLines.join('\n'),
      ]
        .filter(Boolean)
        .join('\n\n');

      const generationConfig: Record<string, unknown> = {};
      if (typeof thinkingLevel === 'string' && ALLOWED_THINKING.has(thinkingLevel)) {
        if (thinkingLevel === 'minimal' && resolvedModel === 'gemini-4-hydrogen') {
          generationConfig.thinking_level = 'low';
        } else {
          generationConfig.thinking_level = thinkingLevel;
        }
      } else if (isAstra63Model(model) || resolvedModel === 'gemini-4-hydrogen' || resolvedModel === 'gemini-helium') {
        generationConfig.thinking_level = 'high';
      }

      const shouldSearch = Boolean(useSearch || needsWeather || needsLiveNews);

      const interaction = await ai.interactions.create({
        model: resolvedModel,
        input: inputTurns.length === 1 ? safeMessage : (inputTurns as unknown as string),
        system_instruction: finalSystemInstruction || undefined,
        tools: shouldSearch ? [{ type: 'google_search' }] : undefined,
        generation_config:
          Object.keys(generationConfig).length > 0
            ? (generationConfig as Record<string, never>)
            : undefined,
        store: false,
      });

      const text = interaction.output_text ?? '';
      const sources = extractSources(interaction as unknown as { steps?: Array<Record<string, unknown>> });

      res.json({
        text,
        sources,
        model: isAstra63Model(model) ? 'chatgpt-astra-6.3' : resolvedModel,
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post('/api/gemini/tts', async (req, res) => {
    try {
      const { text, voice = 'Kore', language = 'en-US', style, ttsModel } = req.body ?? {};
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const trimmedText = text.slice(0, 1200);
      const selectedVoice = resolveFemaleVoice(voice);
      const selectedTtsModel = resolveTtsModel(ttsModel);
      const resolvedStyle =
        typeof style === 'string' && style.trim()
          ? style
          : 'Ultra-natural, warm, lifelike human female voice speaking with genuine warmth, natural breathing rhythm, and crisp articulation';

      const interaction =
        selectedTtsModel === 'gemini-3.8-flash-tts'
          ? await audioAi.interactions.create({
              model: 'gemini-3.8-flash-tts',
              input: [
                {
                  type: 'text',
                  text: trimmedText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      speaker: 'Assistant',
                      style: resolvedStyle,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: {
                  speakers: [
                    {
                      speaker: 'Assistant',
                      voice: selectedVoice,
                    },
                  ],
                },
              } as never,
              store: false,
            })
          : await audioAi.interactions.create({
              model: 'gemini-3.8-flash-lite-tts',
              input: [
                {
                  type: 'text',
                  text: trimmedText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style: resolvedStyle,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: typeof language === 'string' ? language : 'en-US',
                    voice: selectedVoice,
                  },
                ],
              },
              store: false,
            });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Speech model returned no audio output.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        voice: selectedVoice,
        ttsModel: selectedTtsModel,
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const { dataBase64, mimeType, mediaKind, prompt, model, languageLabel } = req.body ?? {};
      if (
        typeof dataBase64 !== 'string' ||
        !dataBase64 ||
        typeof mimeType !== 'string' ||
        !mimeType ||
        typeof prompt !== 'string' ||
        !prompt.trim()
      ) {
        res.status(400).json({ error: 'Media data, MIME type, and prompt are required.' });
        return;
      }

      const safeMime = mimeType.trim().slice(0, 100);
      if (!/^(image|video|audio|text)\/|application\/pdf$/i.test(safeMime)) {
        res.status(400).json({ error: 'Unsupported media MIME type.' });
        return;
      }

      const safePrompt = prompt.trim().slice(0, 8000);
      const safeLanguageLabel =
        typeof languageLabel === 'string' && languageLabel.trim()
          ? languageLabel.trim().slice(0, 60)
          : 'Bengali';

      const blockType =
        mediaKind === 'video'
          ? 'video'
          : mediaKind === 'audio'
            ? 'audio'
            : mediaKind === 'document'
              ? 'document'
              : 'image';

      const resolvedAnalyzeModel = resolveModel(model);
      const interaction = await ai.interactions.create({
        model: resolvedAnalyzeModel,
        input: [
          {
            type: blockType,
            mime_type: safeMime,
            data: dataBase64,
          } as never,
          {
            type: 'text',
            text: safePrompt,
          },
        ],
        system_instruction: `${getGptAstra63Directive({
          languageLabel: safeLanguageLabel,
          mode: 'vision',
        })}\n\nAnalyze the provided ${blockType} thoroughly, accurately, and clearly. Do not guess unclear visual details. Respond in ${safeLanguageLabel}.`,
        generation_config:
          resolvedAnalyzeModel !== 'gemini-3.5-flash-lite'
            ? ({ thinking_level: 'high' } as never)
            : undefined,
        store: false,
      });

      res.json({
        text: interaction.output_text ?? 'Analysis completed with no text output.',
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post('/api/gemini/tool', async (req, res) => {
    try {
      const { task, input, targetLanguage, model } = req.body ?? {};
      if (!input || typeof input !== 'string' || !input.trim()) {
        res.status(400).json({ error: 'Input text is required.' });
        return;
      }

      const safeInput = input.trim().slice(0, 32_000);
      const safeTargetLanguage =
        typeof targetLanguage === 'string' && targetLanguage.trim()
          ? targetLanguage.trim().slice(0, 60)
          : 'Bengali';

      let useSearch = false;
      let taskRule = 'Follow GPT Astra 6.3 accuracy and clarity rules.';

      if (task === 'translate') {
        taskRule = `Translate the user's text accurately and naturally into ${safeTargetLanguage}. Provide the translation first, followed by a brief pronunciation guide if helpful.`;
      } else if (task === 'summarize') {
        taskRule =
          'Summarize the provided text, notes, or document into crisp executive bullet points with key takeaways and action items.';
      } else if (task === 'research') {
        taskRule =
          'Perform live multi-source internet research, verify facts carefully, distinguish older vs newer info, warn about suspicious claims, and include relevant sources.';
        useSearch = true;
      }

      const systemInstruction = `${getGptAstra63Directive({
        webSearchEnabled: useSearch,
        mode: 'tools',
      })}\n\n[ACTIVE TASK]\n${taskRule}`;

      const resolvedToolModel = resolveModel(model);
      const interaction = await ai.interactions.create({
        model: resolvedToolModel,
        input: safeInput,
        system_instruction: systemInstruction,
        tools: useSearch ? [{ type: 'google_search' }] : undefined,
        generation_config:
          resolvedToolModel !== 'gemini-3.5-flash-lite'
            ? ({ thinking_level: 'high' } as never)
            : undefined,
        store: false,
      });

      res.json({
        text: interaction.output_text ?? '',
        sources: extractSources(interaction as unknown as { steps?: Array<Record<string, unknown>> }),
      });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post('/api/youtube/search', async (req, res) => {
    try {
      const { query, model, category } = req.body ?? {};
      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const safeQuery = query.trim().slice(0, 300);
      const safeCategory =
        typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : '';
      const categoryHint = safeCategory ? ` focusing on "${safeCategory}" content` : '';

      const interaction = await ai.interactions.create({
        model: resolveModel(model),
        input: `Find 6 to 8 popular real YouTube videos matching "${safeQuery}"${categoryHint}. Return JSON with an array "results", where each item has: "videoId" (11-character YouTube video ID if known from search results, or empty string if uncertain), "title", "channel", "duration", and "youtubeUrl" (valid https://www.youtube.com/watch?v=... or https://www.youtube.com/shorts/... URL).`,
        tools: [{ type: 'google_search' }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              results: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    videoId: { type: 'string' },
                    title: { type: 'string' },
                    channel: { type: 'string' },
                    duration: { type: 'string' },
                    youtubeUrl: { type: 'string' },
                  },
                  required: ['videoId', 'title', 'channel', 'duration', 'youtubeUrl'],
                },
              },
            },
            required: ['results'],
          },
        },
        store: false,
      });

      const raw = interaction.output_text?.trim() || '{"results":[]}';
      let parsed: { results?: Array<Record<string, string>> } = { results: [] };
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { results: [] };
      }

      const groundedSources = extractSources(
        interaction as unknown as { steps?: Array<Record<string, unknown>> }
      );
      const groundedVideoUrls = groundedSources
        .map((s) => ({
          videoId: extractYouTubeVideoId(s.url),
          url: s.url,
          title: s.title || safeQuery,
        }))
        .filter((x) => x.videoId.length === 11);

      const normalizedResults: Array<Record<string, string>> = (parsed.results ?? [])
        .slice(0, 8)
        .map((item, idx) => {
          const directId =
            item.videoId && /^[A-Za-z0-9_-]{11}$/.test(item.videoId.trim())
              ? item.videoId.trim()
              : extractYouTubeVideoId(item.youtubeUrl);
          const fallbackGrounded = !directId ? groundedVideoUrls[idx] : undefined;
          const finalId = directId || fallbackGrounded?.videoId || '';
          const fallbackUrl = finalId
            ? `https://www.youtube.com/watch?v=${finalId}`
            : `https://www.youtube.com/results?search_query=${encodeURIComponent(safeQuery)}`;
          const finalUrl = sanitizeSafeHttpsUrl(item.youtubeUrl, fallbackUrl);
          const thumbnail = finalId
            ? `https://i.ytimg.com/vi/${finalId}/hqdefault.jpg`
            : '';
          return {
            ...item,
            videoId: finalId,
            thumbnail,
            youtubeUrl: finalUrl,
          };
        });

      if (normalizedResults.length === 0 && groundedVideoUrls.length > 0) {
        for (const gv of groundedVideoUrls.slice(0, 8)) {
          normalizedResults.push({
            videoId: gv.videoId,
            title: gv.title || safeQuery,
            channel: 'YouTube',
            duration: 'Video',
            thumbnail: `https://i.ytimg.com/vi/${gv.videoId}/hqdefault.jpg`,
            youtubeUrl: sanitizeSafeHttpsUrl(
              gv.url,
              `https://www.youtube.com/watch?v=${gv.videoId}`
            ),
          });
        }
      }

      res.json({ results: normalizedResults });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.use(
    '/downloads',
    express.static(path.resolve(__dirname, 'install_apps', 'generated'), {
      dotfiles: 'deny',
      index: false,
    })
  );

  const server = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024,
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = request.url?.split('?')[0] ?? '';
    const wsProtocol = String(request.headers['sec-websocket-protocol'] ?? '');
    if (pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }
    if (wsProtocol === 'vite-hmr' || wsProtocol === 'vite-ping') {
      return;
    }
    socket.destroy();
  });

  wss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let liveSessionPromise: Promise<Awaited<ReturnType<typeof liveAi.live.connect>>> | null = null;
    let isClosing = false;

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      liveSessionPromise = null;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          voiceName?: string;
          systemInstruction?: string;
          audio?: string;
          text?: string;
        };

        if (msg.type === 'start') {
          if (liveSession || liveSessionPromise) {
            if (liveSession) {
              safeWsSend(clientWs, { type: 'session_open' });
            }
            return;
          }
          if (!process.env.GEMINI_API_KEY) {
            safeWsSend(clientWs, {
              type: 'error',
              message: 'GEMINI_API_KEY is not configured on the server.',
            });
            return;
          }

          const voiceName = resolveFemaleVoice(msg.voiceName);

          liveSessionPromise = liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction:
                typeof msg.systemInstruction === 'string' && msg.systemInstruction.trim()
                  ? msg.systemInstruction.slice(0, 12_000)
                  : getGptAstra63Directive({ mode: 'live', webSearchEnabled: true }),
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  safeWsSend(clientWs, {
                    type: 'inputTranscript',
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  safeWsSend(clientWs, {
                    type: 'outputTranscript',
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeWsSend(clientWs, {
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  safeWsSend(clientWs, { type: 'interrupted' });
                }
                if (content?.turnComplete) {
                  safeWsSend(clientWs, { type: 'turnComplete' });
                }
              },
              onerror: (err: unknown) => {
                const details = getApiErrorDetails(err);
                safeWsSend(clientWs, { type: 'error', message: details.message });
              },
              onclose: () => {
                if (!isClosing) {
                  safeWsSend(clientWs, { type: 'closed' });
                }
              },
            },
          });

          liveSession = await liveSessionPromise;
          if (!isClosing) {
            safeWsSend(clientWs, { type: 'session_open', voiceName });
          }
          return;
        }

        if (msg.type === 'stop') {
          closeAll();
          return;
        }

        const activeSession = liveSession ?? (liveSessionPromise ? await liveSessionPromise : null);
        if (!activeSession || isClosing) return;

        if (msg.type === 'audio' && typeof msg.audio === 'string' && msg.audio.length <= 1_500_000) {
          activeSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
          return;
        }

        if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          activeSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.slice(0, 8000) }] }],
            turnComplete: true,
          });
          return;
        }

        if (
          msg.type === 'context_update' &&
          typeof msg.systemInstruction === 'string' &&
          msg.systemInstruction.trim()
        ) {
          activeSession.sendContextUpdate({
            systemInstruction: msg.systemInstruction.slice(0, 12_000),
          });
          return;
        }
      } catch (err) {
        const details = getApiErrorDetails(err);
        safeWsSend(clientWs, { type: 'error', message: details.message });
      }
    });

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`World Master Pro Max AI running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server safely:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
