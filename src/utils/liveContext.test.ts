import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeWmoWeatherCode,
  formatBengaliDateFromIso,
  formatLiveDateTimeBlock,
  formatWeatherContextBlock,
  isNewsOrLiveUpdateQueryText,
  isWeatherQueryText,
  toBengaliDigits,
} from './liveContext';

test('toBengaliDigits converts ASCII digits to Bengali digits cleanly', () => {
  assert.equal(toBengaliDigits('2026-12-22'), '২০২৬-১২-২২');
  assert.equal(toBengaliDigits(35), '৩৫');
});

test('decodeWmoWeatherCode maps WMO weather codes accurately', () => {
  assert.equal(decodeWmoWeatherCode(0).en, 'Clear sky');
  assert.match(decodeWmoWeatherCode(61).bn, /বৃষ্টিপাত/);
  assert.match(decodeWmoWeatherCode(95).bn, /ঝড়-বৃষ্টি/);
});

test('formatBengaliDateFromIso formats ISO date into Bengali calendar date and weekday', () => {
  const res = formatBengaliDateFromIso('2026-12-22', 'Asia/Kolkata');
  assert.equal(res.dateLabelBn, '২২ ডিসেম্বর ২০২৬');
  assert.equal(res.dayNameBn, 'মঙ্গলবার');
  assert.equal(res.dayNameEn, 'Tuesday');
});

test('formatLiveDateTimeBlock includes date, clock, 7-day calendar reference, and live GPS location', () => {
  const fixedNow = Date.UTC(2026, 11, 22, 6, 30, 0);
  const block = formatLiveDateTimeBlock(fixedNow, 'Asia/Kolkata', {
    label: 'Berhampore, Murshidabad, West Bengal',
    lat: 24.1048,
    lng: 88.2512,
    timeZone: 'Asia/Kolkata',
    updatedAt: fixedNow,
  });
  assert.match(block, /২২ ডিসেম্বর ২০২৬/);
  assert.match(block, /7-Day Calendar Reference/);
  assert.match(block, /Berhampore, Murshidabad, West Bengal/);
  assert.match(block, /DATE & TIME MANDATE/);
});

test('formatWeatherContextBlock renders live weather report with dated daily rows', () => {
  const block = formatWeatherContextBlock({
    locationLabel: 'Kolkata, West Bengal',
    lat: 22.5726,
    lng: 88.3639,
    timeZone: 'Asia/Kolkata',
    fetchedAtIso: '2026-12-22T06:00:00Z',
    current: {
      tempC: 24,
      feelsLikeC: 23,
      humidity: 58,
      windKmh: 9,
      precipitationMm: 0,
      conditionBn: 'পরিষ্কার রোদ্রোজ্জ্বল আকাশ',
      conditionEn: 'Clear sky',
    },
    daily: [
      {
        dateIso: '2026-12-22',
        dateLabelBn: '২২ ডিসেম্বর ২০২৬',
        dateLabelEn: '2026-12-22',
        dayNameBn: 'মঙ্গলবার',
        dayNameEn: 'Tuesday',
        conditionBn: 'পরিষ্কার রোদ্রোজ্জ্বল আকাশ',
        conditionEn: 'Clear sky',
        tempMaxC: 26,
        tempMinC: 15,
        precipitationChance: 5,
      },
    ],
  });
  assert.match(block, /Kolkata, West Bengal/);
  assert.match(block, /২২ ডিসেম্বর ২০২৬ \(মঙ্গলবার \| 2026-12-22\)/);
  assert.match(block, /26°C/);
});

test('isWeatherQueryText and isNewsOrLiveUpdateQueryText detect Bengali and English queries', () => {
  assert.equal(isWeatherQueryText('আজকের আবহাওয়া কেমন থাকবে তারিখ সহ বলো'), true);
  assert.equal(isWeatherQueryText('weather forecast tomorrow'), true);
  assert.equal(isWeatherQueryText('play a song'), false);

  assert.equal(isNewsOrLiveUpdateQueryText('লাইভ লোকেশন আপডেট নিউজ খবর বলো কবে কখন'), true);
  assert.equal(isNewsOrLiveUpdateQueryText('latest breaking news today'), true);
  assert.equal(isNewsOrLiveUpdateQueryText('volume 30 percent'), false);
});
