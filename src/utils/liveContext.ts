import type { AssistantLanguage } from '../types/assistant';

export interface LiveLocationSnapshot {
  city?: string;
  district?: string;
  state?: string;
  country?: string;
  label: string;
  lat: number;
  lng: number;
  timeZone: string;
  updatedAt: number;
}

export interface WeatherForecastDay {
  dateIso: string;
  dateLabelBn: string;
  dateLabelEn: string;
  dayNameBn: string;
  dayNameEn: string;
  conditionBn: string;
  conditionEn: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationChance: number;
}

export interface LiveWeatherReport {
  locationLabel: string;
  lat: number;
  lng: number;
  timeZone: string;
  fetchedAtIso: string;
  current: {
    tempC: number;
    feelsLikeC: number;
    humidity: number;
    windKmh: number;
    precipitationMm: number;
    conditionBn: string;
    conditionEn: string;
  };
  daily: WeatherForecastDay[];
}

const BENGALI_MONTHS = [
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

const BENGALI_DAYS: Record<string, string> = {
  Sunday: 'রবিবার',
  Monday: 'সোমবার',
  Tuesday: 'মঙ্গলবার',
  Wednesday: 'বুধবার',
  Thursday: 'বৃহস্পতিবার',
  Friday: 'শুক্রবার',
  Saturday: 'শনিবার',
};

const EN_TO_BN_DIGITS: Record<string, string> = {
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

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => EN_TO_BN_DIGITS[d] ?? d);
}

export function decodeWmoWeatherCode(code: number): { bn: string; en: string } {
  if (code === 0) return { bn: 'পরিষ্কার রোদ্রোজ্জ্বল আকাশ', en: 'Clear sky' };
  if (code === 1 || code === 2) return { bn: 'আংশিক মেঘলা আকাশ', en: 'Partly cloudy' };
  if (code === 3) return { bn: 'মেঘলা আকাশ', en: 'Overcast' };
  if (code === 45 || code === 48) return { bn: 'কুয়াশাচ্ছন্ন আবহাওয়া', en: 'Foggy' };
  if (code >= 51 && code <= 57) return { bn: 'হালকা গুঁড়ি গুঁড়ি বৃষ্টি', en: 'Light drizzle' };
  if (code >= 61 && code <= 65) return { bn: 'বৃষ্টিপাত', en: 'Rain' };
  if (code === 66 || code === 67) return { bn: 'শীতল বৃষ্টি', en: 'Freezing rain' };
  if (code >= 71 && code <= 77) return { bn: 'তুষারপাত', en: 'Snowfall' };
  if (code >= 80 && code <= 82) return { bn: 'ঝরঝরে বৃষ্টি বা বৃষ্টির দাপট', en: 'Rain showers' };
  if (code >= 95 && code <= 99) return { bn: 'বজ্রবিদ্যুৎসহ ঝড়-বৃষ্টি', en: 'Thunderstorm' };
  return { bn: 'স্বাভাবিক পরিবর্তনশীল আবহাওয়া', en: 'Variable weather' };
}

export function formatBengaliDateFromIso(dateIso: string, timeZone = 'Asia/Kolkata'): {
  dateLabelBn: string;
  dayNameBn: string;
  dayNameEn: string;
} {
  try {
    const [yStr, mStr, dStr] = dateIso.split('-');
    const year = Number(yStr);
    const monthIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
    const dayNum = Number(dStr);
    const probe = new Date(Date.UTC(year, monthIdx, dayNum, 12, 0, 0));
    const dayNameEn = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
    }).format(probe);
    const dayNameBn = BENGALI_DAYS[dayNameEn] || dayNameEn;
    const dateLabelBn = `${toBengaliDigits(dayNum)} ${BENGALI_MONTHS[monthIdx]} ${toBengaliDigits(year)}`;
    return { dateLabelBn, dayNameBn, dayNameEn };
  } catch {
    return { dateLabelBn: dateIso, dayNameBn: '', dayNameEn: '' };
  }
}

export function formatLiveDateTimeBlock(
  nowMs: number = Date.now(),
  timeZone: string = 'Asia/Kolkata',
  liveLocation?: LiveLocationSnapshot | null
): string {
  const safeTz = timeZone || 'Asia/Kolkata';
  const now = new Date(nowMs);
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const localTime = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  const fullEnDate = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const bnMeta = formatBengaliDateFromIso(isoDate, safeTz);

  // Upcoming 7 calendar dates for exact day+date weather & news scheduling answers
  const upcomingLines: string[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(nowMs + offset * 86_400_000);
    const dIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    const dInfo = formatBengaliDateFromIso(dIso, safeTz);
    const tag = offset === 0 ? 'আজ / Today' : offset === 1 ? 'আগামীকাল / Tomorrow' : `+${offset}d`;
    upcomingLines.push(`${tag}: ${dInfo.dateLabelBn} (${dInfo.dayNameBn}, ${dIso})`);
  }

  const lines = [
    '[LIVE REAL-TIME DATE, TIME & USER LOCATION CONTEXT]',
    `Current Date (${safeTz}): ${fullEnDate} | বাংলা তারিখ: ${bnMeta.dateLabelBn}, বার: ${bnMeta.dayNameBn} (${isoDate})`,
    `Current Clock Time: ${localTime}`,
    `7-Day Calendar Reference: ${upcomingLines.join(' ; ')}`,
  ];

  if (liveLocation) {
    lines.push(
      `USER DETECTED LIVE LOCATION: ${liveLocation.label} (Lat: ${liveLocation.lat.toFixed(4)}, Lng: ${liveLocation.lng.toFixed(4)}, TimeZone: ${liveLocation.timeZone})`
    );
  } else {
    lines.push(
      'USER DETECTED LIVE LOCATION: Not yet locked via browser GPS — if asked about local news or local weather without a city name, politely mention the location used (or ask if they want to tap GPS) and still give verified India/regional live updates with exact dates.'
    );
  }

  lines.push(
    'DATE & TIME MANDATE: Whenever the user asks about live news, updates, events, weather, forecasts, "কবে", "কখন", or "তারিখ", ALWAYS explicitly state the exact Date, Day of Week (বার), and Time/Schedule in your answer.'
  );

  return lines.join('\n');
}

export function formatWeatherContextBlock(report: LiveWeatherReport): string {
  const dailyLines = report.daily
    .map(
      (d) =>
        `- ${d.dateLabelBn} (${d.dayNameBn} | ${d.dateIso}): ${d.conditionBn} (${d.conditionEn}), সর্বোচ্চ ${Math.round(d.tempMaxC)}°C / সর্বনিম্ন ${Math.round(d.tempMinC)}°C, বৃষ্টির সম্ভাবনা ${d.precipitationChance}%`
    )
    .join('\n');

  return [
    `[LIVE VERIFIED WEATHER REPORT — ${report.locationLabel} (${report.timeZone})]`,
    `Current Conditions: ${report.current.conditionBn} (${report.current.conditionEn}), তাপমাত্রা ${report.current.tempC}°C (অনুভূত ${report.current.feelsLikeC}°C), আর্দ্রতা ${report.current.humidity}%, বাতাস ${report.current.windKmh} km/h, বৃষ্টি ${report.current.precipitationMm} mm.`,
    '7-Day Forecast With Dates:',
    dailyLines,
    'Always include exact dates (তারিখ সহ) and temperatures clearly when answering weather questions.',
  ].join('\n');
}

export function isWeatherQueryText(text: string): boolean {
  return /(আবহাওয়া|ওয়েদার|বৃষ্টি|তাপমাত্রা|গরম|শীত|ঝড়|weather|forecast|temperature|rain|humidity|climate|मौसम|बारिश|तापमान)/i.test(
    text
  );
}

export function isNewsOrLiveUpdateQueryText(text: string): boolean {
  return /(খবর|নিউজ|সংবাদ|আপডেট|লাইভ|শিরোনাম|ঘটনা|কবে|কখন|তারিখ|news|headline|breaking|live update|happening|today|समाचार|खबर|अपडेट)/i.test(
    text
  );
}

export async function detectBrowserLiveLocation(
  language: AssistantLanguage = 'bn'
): Promise<LiveLocationSnapshot | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return null;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const tz =
          typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
            : 'Asia/Kolkata';

        try {
          const acceptLang = language === 'bn' ? 'bn,en' : language === 'hi' ? 'hi,en' : 'en';
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=${encodeURIComponent(acceptLang)}&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const json = (await res.json()) as {
              name?: string;
              display_name?: string;
              address?: {
                village?: string;
                town?: string;
                city?: string;
                state_district?: string;
                county?: string;
                state?: string;
                country?: string;
              };
            };
            const addr = json.address || {};
            const city = addr.city || addr.town || addr.village || json.name;
            const district = addr.state_district || addr.county;
            const state = addr.state;
            const country = addr.country;
            const parts = [city, district !== city ? district : undefined, state, country].filter(
              Boolean
            );
            const label =
              parts.join(', ') ||
              json.display_name?.split(',').slice(0, 3).join(', ') ||
              `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
            resolve({
              city,
              district,
              state,
              country,
              label,
              lat,
              lng,
              timeZone: tz,
              updatedAt: Date.now(),
            });
            return;
          }
        } catch {
          // fallback to coordinates only
        }

        resolve({
          label: `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`,
          lat,
          lng,
          timeZone: tz,
          updatedAt: Date.now(),
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 180000 }
    );
  });
}
