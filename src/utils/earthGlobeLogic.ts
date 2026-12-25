import {
  GLOBE_LOCATIONS,
  INDIA_OFFICIAL_COUNTS,
  MURSHIDABAD_OFFICIAL_COUNTS,
  type GlobeLocation,
  type LocationKind,
} from '../data/earthLocations';
import type { AssistantLanguage } from '../types/assistant';

const DEG_TO_RAD = Math.PI / 180;

export interface ProjectedLocation {
  location: GlobeLocation;
  x: number;
  y: number;
  z: number;
  visible: boolean;
  isMarked: boolean;
}

export interface RightTimeInfo {
  timeWithSeconds: string;
  timeShort: string;
  dateStr: string;
  tzName: string;
  fullText: string;
}

export function formatRightTime(
  timeZone: string,
  nowMs: number = Date.now()
): RightTimeInfo {
  const safeDate = new Date(nowMs);
  const tz = timeZone || 'Asia/Kolkata';
  try {
    const timeWithSeconds = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(safeDate);

    const timeShort = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(safeDate);

    const dateStr = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(safeDate);

    const tzParts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'short',
    }).formatToParts(safeDate);
    const rawTzName =
      tzParts.find((p) => p.type === 'timeZoneName')?.value ?? tz;
    const tzName = tz === 'Asia/Kolkata' ? 'IST' : rawTzName;

    return {
      timeWithSeconds,
      timeShort,
      dateStr,
      tzName,
      fullText: `${timeWithSeconds} ${tzName} (${dateStr})`,
    };
  } catch {
    const fallback = safeDate.toISOString().slice(11, 19);
    return {
      timeWithSeconds: fallback,
      timeShort: fallback.slice(0, 5),
      dateStr: safeDate.toISOString().slice(0, 10),
      tzName: 'UTC',
      fullText: `${fallback} UTC`,
    };
  }
}

export function getLocationKindLabel(
  kind: LocationKind,
  language: AssistantLanguage = 'en'
): string {
  if (language === 'bn') {
    switch (kind) {
      case 'indian-state':
        return 'রাজ্য';
      case 'indian-ut':
        return 'কেন্দ্রশাসিত অঞ্চল';
      case 'indian-city':
        return 'শহর';
      case 'indian-village':
        return 'গ্রাম';
      default:
        return 'দেশ';
    }
  }
  if (language === 'hi') {
    switch (kind) {
      case 'indian-state':
        return 'राज्य';
      case 'indian-ut':
        return 'केंद्र शासित प्रदेश';
      case 'indian-city':
        return 'शहर';
      case 'indian-village':
        return 'गाँव';
      default:
        return 'देश';
    }
  }
  switch (kind) {
    case 'indian-state':
      return 'State';
    case 'indian-ut':
      return 'Union Territory';
    case 'indian-city':
      return 'City';
    case 'indian-village':
      return 'Village';
    default:
      return 'Country';
  }
}

export function normalizeLongitude(lng: number): number {
  let res = (((lng + 180) % 360) + 360) % 360 - 180;
  if (res === -180) res = 180;
  return res;
}

export function clampLatitude(lat: number): number {
  return Math.max(-80, Math.min(80, lat));
}

export function computeGreatCircleDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceKm(
  km: number,
  language: AssistantLanguage = 'en'
): string {
  const formatted = km.toLocaleString('en-US');
  if (language === 'bn') {
    return `${formatted} কি.মি.`;
  }
  if (language === 'hi') {
    return `${formatted} किमी`;
  }
  return `${formatted} km`;
}

export function projectLatLngToSphere(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  cx: number,
  cy: number,
  radius: number
): { x: number; y: number; z: number; visible: boolean } {
  const phi = lat * DEG_TO_RAD;
  const phi0 = centerLat * DEG_TO_RAD;
  const dLambda = (lng - centerLng) * DEG_TO_RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosDL = Math.cos(dLambda);
  const sinDL = Math.sin(dLambda);

  const nx = cosPhi * sinDL;
  const ny = cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDL;
  const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDL;

  return {
    x: cx + nx * radius,
    y: cy - ny * radius,
    z,
    visible: z > 0,
  };
}

export function computeGlobeCameraDistance(
  radiusPx: number,
  cssH: number,
  fovDeg: number = 34
): number {
  const safeH = Math.max(120, cssH);
  const safeR = Math.max(20, radiusPx);
  const tanHalf = Math.tan((fovDeg * 0.5) * DEG_TO_RAD);
  const hNorm = safeR / (safeH * 0.5);
  const inv = 1 / Math.max(0.05, hNorm * tanHalf);
  return Math.sqrt(1 + inv * inv);
}

export function projectLatLngToPerspectiveSphere(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  cx: number,
  cy: number,
  cssH: number,
  camDist: number,
  fovDeg: number = 34
): { x: number; y: number; z: number; visible: boolean } {
  const phi = lat * DEG_TO_RAD;
  const phi0 = centerLat * DEG_TO_RAD;
  const dLambda = (lng - centerLng) * DEG_TO_RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosDL = Math.cos(dLambda);
  const sinDL = Math.sin(dLambda);

  const nx = cosPhi * sinDL;
  const ny = cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDL;
  const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDL;

  const tanHalf = Math.tan((fovDeg * 0.5) * DEG_TO_RAD);
  const denom = Math.max(0.12, camDist - z);
  const scale = (cssH * 0.5) / (denom * tanHalf);
  const horizonDot = camDist * z - 1;

  return {
    x: cx + nx * scale,
    y: cy - ny * scale,
    z,
    visible: horizonDot > 0.04,
  };
}

export function toggleMarkedLocation(
  currentIds: string[],
  locationId: string
): string[] {
  if (!locationId) return currentIds;
  if (currentIds.includes(locationId)) {
    return currentIds.filter((id) => id !== locationId);
  }
  return [...currentIds, locationId];
}

export function getMarkedLocationObjects(
  markedIds: string[],
  locations: GlobeLocation[] = GLOBE_LOCATIONS
): GlobeLocation[] {
  const byId = new Map(locations.map((loc) => [loc.id, loc]));
  const result: GlobeLocation[] = [];
  for (const id of markedIds) {
    const found = byId.get(id);
    if (found) result.push(found);
  }
  return result;
}

export function getIndiaStatesAndUTs(
  locations: GlobeLocation[] = GLOBE_LOCATIONS
): GlobeLocation[] {
  return locations.filter(
    (loc) => loc.kind === 'indian-state' || loc.kind === 'indian-ut'
  );
}

export function getLocationsForState(
  stateId: string,
  locations: GlobeLocation[] = GLOBE_LOCATIONS
): GlobeLocation[] {
  return locations.filter((loc) => loc.parentStateId === stateId);
}

export function getVisibleProjectedLocations(
  locations: GlobeLocation[],
  markedIds: string[],
  centerLat: number,
  centerLng: number,
  cx: number,
  cy: number,
  radius: number,
  zoom: number,
  perspectiveOptions?: { cssH: number; fovDeg?: number }
): ProjectedLocation[] {
  const markedSet = new Set(markedIds);
  const maxPriority =
    zoom >= 3.4 ? 4 : zoom >= 2.0 ? 3 : zoom >= 1.38 ? 2 : 1;
  const fovDeg = perspectiveOptions?.fovDeg ?? 34;
  const camDist = perspectiveOptions
    ? computeGlobeCameraDistance(radius, perspectiveOptions.cssH, fovDeg)
    : 0;

  const candidates: ProjectedLocation[] = [];
  for (const loc of locations) {
    const isMarked = markedSet.has(loc.id);
    if (!isMarked && loc.priority > maxPriority) {
      continue;
    }
    // Hide the broad "India" country pin when zoomed right into Indian states/cities unless marked
    if (loc.id === 'country-in' && zoom >= 1.6 && !isMarked) {
      continue;
    }
    // At deep city zoom (>= 4.2), keep individual cities/villages crisp instead of cluttering with state centroid labels unless marked
    if (
      (loc.kind === 'indian-state' || loc.kind === 'indian-ut') &&
      zoom >= 4.4 &&
      !isMarked
    ) {
      continue;
    }

    const proj = perspectiveOptions
      ? projectLatLngToPerspectiveSphere(
          loc.lat,
          loc.lng,
          centerLat,
          centerLng,
          cx,
          cy,
          perspectiveOptions.cssH,
          camDist,
          fovDeg
        )
      : projectLatLngToSphere(
          loc.lat,
          loc.lng,
          centerLat,
          centerLng,
          cx,
          cy,
          radius
        );
    if (proj.visible && proj.z > 0.1) {
      candidates.push({
        location: loc,
        x: proj.x,
        y: proj.y,
        z: proj.z,
        visible: true,
        isMarked,
      });
    }
  }

  // Sort: marked items first; at deep zoom (>= 3.4) prioritize cities/villages, at mid zoom (>= 2.0) prioritize Indian states/UTs
  candidates.sort((a, b) => {
    if (a.isMarked !== b.isMarked) return a.isMarked ? -1 : 1;
    if (zoom >= 3.4) {
      const aCity =
        a.location.kind === 'indian-city' || a.location.kind === 'indian-village';
      const bCity =
        b.location.kind === 'indian-city' || b.location.kind === 'indian-village';
      if (aCity !== bCity) return aCity ? -1 : 1;
    }
    if (zoom >= 2.0) {
      const aIndia = a.location.kind !== 'country';
      const bIndia = b.location.kind !== 'country';
      if (aIndia !== bIndia) return aIndia ? -1 : 1;
    }
    if (a.location.priority !== b.location.priority) {
      return a.location.priority - b.location.priority;
    }
    return b.z - a.z;
  });

  // De-collide labels by actual estimated badge bounding box so text never overlaps
  const estimateHalfWidth = (loc: GlobeLocation, isMarked: boolean) =>
    Math.max(26, loc.name.length * 3.2 + (isMarked ? 34 : 10));

  const accepted: ProjectedLocation[] = [];
  for (const cand of candidates) {
    if (cand.isMarked) {
      accepted.push(cand);
      continue;
    }
    const candHalfW = estimateHalfWidth(cand.location, false);
    const overlaps = accepted.some((other) => {
      const otherHalfW = estimateHalfWidth(other.location, other.isMarked);
      const minBoxHeight = other.isMarked ? 24 : 18;
      const dx = Math.abs(cand.x - other.x);
      const dy = Math.abs(cand.y - other.y);
      return dx < candHalfW + otherHalfW + 6 && dy < minBoxHeight;
    });
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  return accepted;
}

export function hitTestLocation(
  px: number,
  py: number,
  projected: ProjectedLocation[],
  hitRadiusPx = 30
): GlobeLocation | null {
  let best: ProjectedLocation | null = null;
  let bestDistSq = hitRadiusPx * hitRadiusPx;

  for (const item of projected) {
    const dxPin = px - item.x;
    const dyPin = py - item.y;
    const distPinSq = dxPin * dxPin + dyPin * dyPin;

    const dxLabel = px - item.x;
    const dyLabel = py - (item.y - 14);
    const distLabelSq = dxLabel * dxLabel + dyLabel * dyLabel;

    const distSq = Math.min(distPinSq, distLabelSq);
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = item;
    }
  }

  return best ? best.location : null;
}

export function latLngToMercatorNorm(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin(clampedLat * DEG_TO_RAD);
  const x = (lng + 180) / 360;
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return { x, y };
}

export function panMercatorLatLng(
  centerLat: number,
  centerLng: number,
  dxPx: number,
  dyPx: number,
  tileZoom: number
): { lat: number; lng: number } {
  const worldPx = 256 * Math.pow(2, tileZoom);
  const norm = latLngToMercatorNorm(centerLat, centerLng);
  const nextLng = normalizeLongitude(centerLng - (dxPx / worldPx) * 360);
  const nextNormY = Math.max(0.01, Math.min(0.99, norm.y - dyPx / worldPx));
  const nextLat =
    (Math.atan(Math.sinh(Math.PI * (1 - 2 * nextNormY))) * 180) / Math.PI;
  return { lat: clampLatitude(nextLat), lng: nextLng };
}

export function getSatelliteProjectedLocations(
  locations: GlobeLocation[],
  markedIds: string[],
  centerLat: number,
  centerLng: number,
  cx: number,
  cy: number,
  cssW: number,
  cssH: number,
  tileZoom: number
): ProjectedLocation[] {
  const markedSet = new Set(markedIds);
  const worldPx = 256 * Math.pow(2, tileZoom);
  const centerNorm = latLngToMercatorNorm(centerLat, centerLng);

  const candidates: ProjectedLocation[] = [];
  for (const loc of locations) {
    const isMarked = markedSet.has(loc.id);
    // In deep satellite zoom (>= 8), prioritize cities/villages & states cleanly without the giant "India" center label unless marked
    if (loc.id === 'country-in' && !isMarked && tileZoom >= 5.5) continue;
    if (
      (loc.kind === 'indian-state' || loc.kind === 'indian-ut') &&
      !isMarked &&
      tileZoom >= 8.5
    ) {
      continue;
    }

    const ptNorm = latLngToMercatorNorm(loc.lat, loc.lng);
    let dNormX = ptNorm.x - centerNorm.x;
    if (dNormX > 0.5) dNormX -= 1;
    if (dNormX < -0.5) dNormX += 1;

    const x = cx + dNormX * worldPx;
    const y = cy + (ptNorm.y - centerNorm.y) * worldPx;

    if (x < -40 || x > cssW + 40 || y < -40 || y > cssH + 40) {
      continue;
    }

    candidates.push({
      location: loc,
      x,
      y,
      z: 1,
      visible: true,
      isMarked,
    });
  }

  candidates.sort((a, b) => {
    if (a.isMarked !== b.isMarked) return a.isMarked ? -1 : 1;
    const aCity =
      a.location.kind === 'indian-city' || a.location.kind === 'indian-village';
    const bCity =
      b.location.kind === 'indian-city' || b.location.kind === 'indian-village';
    if (aCity !== bCity) return aCity ? -1 : 1;
    return a.location.priority - b.location.priority;
  });

  const estimateHalfWidth = (loc: GlobeLocation, isMarked: boolean) =>
    Math.max(26, loc.name.length * 3.2 + (isMarked ? 34 : 10));

  const accepted: ProjectedLocation[] = [];
  for (const cand of candidates) {
    if (cand.isMarked) {
      accepted.push(cand);
      continue;
    }
    const candHalfW = estimateHalfWidth(cand.location, false);
    const overlaps = accepted.some((other) => {
      const otherHalfW = estimateHalfWidth(other.location, other.isMarked);
      const minBoxHeight = other.isMarked ? 24 : 18;
      const dx = Math.abs(cand.x - other.x);
      const dy = Math.abs(cand.y - other.y);
      return dx < candHalfW + otherHalfW + 6 && dy < minBoxHeight;
    });
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  return accepted;
}

export function formatGlobeLocationPromptBlock(
  markedIds: string[],
  locations: GlobeLocation[] = GLOBE_LOCATIONS,
  nowMs: number = Date.now()
): string {
  const byId = new Map(locations.map((loc) => [loc.id, loc]));
  const marked = getMarkedLocationObjects(markedIds, locations);
  const istNow = formatRightTime('Asia/Kolkata', nowMs);
  const utcNow = formatRightTime('UTC', nowMs);

  const statesRef = getIndiaStatesAndUTs(locations)
    .map(
      (st) =>
        `${st.name} (${st.bengaliName}, ${st.kind === 'indian-ut' ? 'UT' : 'State'}): ${st.totalCitiesCount ?? 0} cities/towns, ${st.totalVillagesCount ?? 0} villages`
    )
    .join('; ');

  const murshidabadRef = `MURSHIDABAD DISTRICT (${MURSHIDABAD_OFFICIAL_COUNTS.bengaliName}, ${MURSHIDABAD_OFFICIAL_COUNTS.stateName}, India — Census 2011): ${MURSHIDABAD_OFFICIAL_COUNTS.villages.toLocaleString('en-US')} Villages (গ্রাম), ${MURSHIDABAD_OFFICIAL_COUNTS.statutoryMunicipalCities} Statutory Municipal Cities (শহর / পৌরসভা: ${MURSHIDABAD_OFFICIAL_COUNTS.municipalNames.join(', ')}; note Domkal was added later making ${MURSHIDABAD_OFFICIAL_COUNTS.currentMunicipalities} municipalities currently), ${MURSHIDABAD_OFFICIAL_COUNTS.censusTownAreas} Census Town Areas (টাউন এলাকা), ${MURSHIDABAD_OFFICIAL_COUNTS.totalUrbanTowns} Total Urban Cities+Town Areas (মোট শহর ও টাউন এলাকা), GRAND TOTAL (সব মিলিয়ে গ্রাম + শহর + টাউন এলাকা) = ${MURSHIDABAD_OFFICIAL_COUNTS.grandTotal.toLocaleString('en-US')}. Murshidabad Right Time = ${istNow.fullText}.`;

  const commonHeader = [
    '[AUTHORITATIVE INDIA & GLOBE LIVE REFERENCE]',
    `RIGHT TIME RIGHT NOW: India (IST) = ${istNow.fullText} | UTC = ${utcNow.fullText}.`,
    `INDIA TOTALS: ${INDIA_OFFICIAL_COUNTS.states} States, ${INDIA_OFFICIAL_COUNTS.unionTerritories} Union Territories, ~${INDIA_OFFICIAL_COUNTS.totalCitiesAndTowns.toLocaleString('en-US')} cities & towns, ~${INDIA_OFFICIAL_COUNTS.totalVillages.toLocaleString('en-US')} villages.`,
    `INDIA STATE/UT CITIES & VILLAGES COUNTS: ${statesRef}.`,
    murshidabadRef,
    'When asked about Murshidabad villages, municipal cities, town areas, grand total, or Right Time, or about India state/city/village counts, ALWAYS cite these exact authoritative figures and exact live Right Time.',
  ];

  if (marked.length === 0) {
    return [
      ...commonHeader,
      '',
      '[REAL-TIME 3D EARTH GLOBE GREEN MARK STATUS — AUTHORITATIVE RIGHT NOW]',
      'ACTIVE GREEN MARKS: NONE (0 places are currently marked green on the Earth globe).',
      'CRITICAL RULE: Any location mentioned in earlier conversation turns has been UNMARKED and REMOVED. You CANNOT see any green mark on the Earth globe right now, so you DO NOT know where the user is.',
      'If the user asks "Where am I?", "Where am I right now?", "আমি এখন কোথায় আছি?", "আমি কোথায় আছি বলতো", "मैं अभी कहाँ हूँ?", or asks about their own marked place right time without naming a place: DO NOT guess, repeat, or name any previously marked state, city, village, or country. Clearly tell them that you cannot see any green mark on the globe right now, so you cannot tell their location until they tap a state, city, village, or country on the globe to put a green mark.',
    ].join('\n');
  }

  const placeList = marked
    .map((loc) => {
      const localRightTime = formatRightTime(loc.timeZone, nowMs).fullText;
      const typeLabel = getLocationKindLabel(loc.kind, 'en');
      const parentObj = loc.parentStateId ? byId.get(loc.parentStateId) : undefined;
      const hasOwnCounts =
        loc.totalCitiesCount !== undefined && loc.totalVillagesCount !== undefined;
      const citiesCount = hasOwnCounts
        ? loc.totalCitiesCount
        : parentObj?.totalCitiesCount;
      const villagesCount = hasOwnCounts
        ? loc.totalVillagesCount
        : parentObj?.totalVillagesCount;

      let countNote = '';
      if (hasOwnCounts && loc.totalTownAreasCount !== undefined && loc.grandTotalSettlements !== undefined) {
        countNote = ` | District Breakdown: ${villagesCount?.toLocaleString('en-US')} Villages, ${citiesCount} Municipal Cities, ${loc.totalTownAreasCount} Town Areas (Grand Total: ${loc.grandTotalSettlements.toLocaleString('en-US')})`;
      } else if (citiesCount !== undefined && villagesCount !== undefined) {
        countNote = ` | ${parentObj ? `${parentObj.name} ` : ''}Cities/Towns: ${citiesCount.toLocaleString('en-US')}, Villages: ${villagesCount.toLocaleString('en-US')}`;
      }

      const parentNote = loc.parentStateName
        ? `, State/UT: ${loc.parentStateName}`
        : '';

      return `- ${loc.name} (${loc.bengaliName} / ${loc.hindiName}) | Type: ${typeLabel}${parentNote}, Country: ${loc.country} | Local Right Time: ${localRightTime}${countNote}`;
    })
    .join('\n');

  return [
    ...commonHeader,
    '',
    '[REAL-TIME 3D EARTH GLOBE GREEN MARK STATUS — AUTHORITATIVE RIGHT NOW]',
    `ACTIVE GREEN MARKS (${marked.length}):`,
    placeList,
    'CRITICAL RULE: You CAN clearly see the green mark(s) listed above on the 3D Earth globe right now. When asked where the user is, whether a marked place is a State vs City vs Village vs Country, what the Right Time is there, or how many cities/villages/town areas belong to that place/state, immediately answer with the exact Green-Marked place name(s), exact type, exact local Right Time, and exact counts listed above.',
  ].join('\n');
}

export interface NominatimAddress {
  country?: string;
  country_code?: string;
  state?: string;
  state_district?: string;
  county?: string;
  city?: string;
  town?: string;
  village?: string;
  hamlet?: string;
  suburb?: string;
  municipality?: string;
}

export interface NominatimResult {
  place_id?: number | string;
  lat: string | number;
  lon: string | number;
  name?: string;
  display_name?: string;
  type?: string;
  class?: string;
  addresstype?: string;
  address?: NominatimAddress;
}

const COUNTRY_TIMEZONES: Record<string, string> = {
  in: 'Asia/Kolkata',
  bd: 'Asia/Dhaka',
  pk: 'Asia/Karachi',
  np: 'Asia/Kathmandu',
  lk: 'Asia/Colombo',
  jp: 'Asia/Tokyo',
  cn: 'Asia/Shanghai',
  kr: 'Asia/Seoul',
  sg: 'Asia/Singapore',
  my: 'Asia/Kuala_Lumpur',
  id: 'Asia/Jakarta',
  th: 'Asia/Bangkok',
  vn: 'Asia/Ho_Chi_Minh',
  ph: 'Asia/Manila',
  ae: 'Asia/Dubai',
  sa: 'Asia/Riyadh',
  qa: 'Asia/Qatar',
  tr: 'Europe/Istanbul',
  gb: 'Europe/London',
  fr: 'Europe/Paris',
  de: 'Europe/Berlin',
  it: 'Europe/Rome',
  es: 'Europe/Madrid',
  nl: 'Europe/Amsterdam',
  ch: 'Europe/Zurich',
  ru: 'Europe/Moscow',
  eg: 'Africa/Cairo',
  us: 'America/New_York',
  ca: 'America/Toronto',
  br: 'America/Sao_Paulo',
  au: 'Australia/Sydney',
};

export function countryCodeToFlagEmoji(countryCode?: string): string | undefined {
  if (!countryCode || countryCode.length !== 2) return undefined;
  const upper = countryCode.toUpperCase();
  const c1 = upper.charCodeAt(0);
  const c2 = upper.charCodeAt(1);
  if (c1 < 65 || c1 > 90 || c2 < 65 || c2 > 90) return undefined;
  return String.fromCodePoint(127397 + c1, 127397 + c2);
}

export function mapNominatimResultToGlobeLocation(
  item: NominatimResult,
  language: AssistantLanguage = 'en',
  fallbackTimeZone?: string
): GlobeLocation | null {
  const lat = typeof item.lat === 'number' ? item.lat : parseFloat(item.lat);
  const lng = typeof item.lon === 'number' ? item.lon : parseFloat(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const firstDisplaySegment = (item.display_name || '')
    .split(',')
    .map((s) => s.trim())
    .find(Boolean);
  const shortName = (item.name || firstDisplaySegment || `${lat.toFixed(2)}, ${lng.toFixed(2)}`).trim();

  const addr = item.address || {};
  const countryCode = addr.country_code?.toLowerCase();
  const countryName = addr.country || (item.type === 'country' ? shortName : 'World');
  const rawKind = (item.addresstype || item.type || '').toLowerCase();

  let kind: LocationKind = 'indian-city';
  if (rawKind === 'country') {
    kind = 'country';
  } else if (rawKind === 'state' || rawKind === 'province' || rawKind === 'region') {
    kind = 'indian-state';
  } else if (
    rawKind === 'village' ||
    rawKind === 'hamlet' ||
    rawKind === 'locality' ||
    rawKind === 'suburb' ||
    rawKind === 'neighbourhood'
  ) {
    kind = 'indian-village';
  }

  const timeZone =
    (countryCode && COUNTRY_TIMEZONES[countryCode]) ||
    fallbackTimeZone ||
    'UTC';

  const parentStateName =
    kind === 'country'
      ? undefined
      : [addr.state, addr.state_district || addr.county]
          .filter((part, idx, arr) => part && part !== shortName && arr.indexOf(part) === idx)
          .slice(0, 1)[0] || (countryName !== shortName ? countryName : undefined);

  const safeId =
    item.place_id !== undefined
      ? `live-${String(item.place_id)}`
      : `live-${Math.round(lat * 1000)}-${Math.round(lng * 1000)}`;

  return {
    id: safeId,
    name: shortName,
    bengaliName: shortName,
    hindiName: shortName,
    country: countryName,
    kind,
    lat,
    lng,
    priority: 4,
    timeZone,
    parentStateName,
    flagEmoji: countryCodeToFlagEmoji(countryCode),
  };
}

export function findBestLocalLocationMatch(
  query: string,
  locations: GlobeLocation[] = GLOBE_LOCATIONS
): GlobeLocation | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  const exact = locations.find(
    (loc) =>
      loc.name.toLowerCase() === q ||
      loc.bengaliName.toLowerCase() === q ||
      loc.hindiName.toLowerCase() === q
  );
  if (exact) return exact;

  const startsWithMatches = locations.filter(
    (loc) =>
      loc.name.toLowerCase().startsWith(q) ||
      loc.bengaliName.toLowerCase().startsWith(q) ||
      loc.hindiName.toLowerCase().startsWith(q)
  );
  if (startsWithMatches.length > 0) {
    return startsWithMatches.sort((a, b) => a.priority - b.priority)[0];
  }

  const containsMatches = locations.filter(
    (loc) =>
      loc.name.toLowerCase().includes(q) ||
      loc.bengaliName.toLowerCase().includes(q) ||
      loc.hindiName.toLowerCase().includes(q) ||
      (loc.capital?.toLowerCase().includes(q) ?? false)
  );
  if (containsMatches.length > 0) {
    return containsMatches.sort((a, b) => a.priority - b.priority)[0];
  }

  return null;
}

export function mergeUniqueLocations(
  primary: GlobeLocation[],
  secondary: GlobeLocation[]
): GlobeLocation[] {
  const seenIds = new Set(primary.map((l) => l.id));
  const seenNames = new Set(primary.map((l) => l.name.toLowerCase()));
  const merged = [...primary];
  for (const loc of secondary) {
    if (seenIds.has(loc.id)) continue;
    if (seenNames.has(loc.name.toLowerCase())) continue;
    seenIds.add(loc.id);
    seenNames.add(loc.name.toLowerCase());
    merged.push(loc);
  }
  return merged;
}

export function buildSpokenLocationAnnouncement(
  loc: GlobeLocation,
  language: AssistantLanguage = 'en',
  nowMs: number = Date.now(),
  distanceText?: string | null
): string {
  const rt = formatRightTime(loc.timeZone, nowMs);
  const kindLabel = getLocationKindLabel(loc.kind, language);

  if (language === 'bn') {
    const parts: string[] = [];
    const primaryName = loc.bengaliName || loc.name;
    if (loc.parentStateName) {
      parts.push(`${primaryName}, ${loc.parentStateName}। এটি একটি ${kindLabel}`);
    } else if (loc.kind !== 'country' && loc.country && loc.country !== 'World' && loc.country !== primaryName) {
      parts.push(`${primaryName}, ${loc.country}। এটি একটি ${kindLabel}`);
    } else {
      parts.push(`${primaryName}, একটি ${kindLabel}`);
    }
    if (loc.capital) {
      parts.push(`রাজধানী ${loc.capital}`);
    }
    if (loc.population2027) {
      parts.push(`জনসংখ্যা ${loc.population2027}`);
    }
    parts.push(`এখানে এখন সময় ${rt.timeShort}`);
    if (distanceText) {
      parts.push(`দূরত্ব ${distanceText}`);
    }
    return `${parts.join('। ')}।`;
  }

  if (language === 'hi') {
    const parts: string[] = [];
    const primaryName = loc.hindiName || loc.name;
    parts.push(
      loc.parentStateName
        ? `${primaryName}, ${loc.parentStateName}। यह एक ${kindLabel} है`
        : `${primaryName}, एक ${kindLabel}`
    );
    if (loc.capital) parts.push(`राजधानी ${loc.capital}`);
    if (loc.population2027) parts.push(`जनसंख्या ${loc.population2027}`);
    parts.push(`यहाँ अभी समय ${rt.timeShort} है`);
    if (distanceText) parts.push(`दूरी ${distanceText}`);
    return `${parts.join('। ')}।`;
  }

  const parts: string[] = [];
  if (loc.parentStateName) {
    parts.push(`${loc.name}, ${loc.parentStateName}. This is a ${kindLabel.toLowerCase()}`);
  } else if (loc.kind !== 'country' && loc.country && loc.country !== 'World' && loc.country !== loc.name) {
    parts.push(`${loc.name}, ${loc.country}. This is a ${kindLabel.toLowerCase()}`);
  } else {
    parts.push(`${loc.name}, ${kindLabel.toLowerCase()}`);
  }
  if (loc.capital) parts.push(`Capital is ${loc.capital}`);
  if (loc.population2027) parts.push(`Population ${loc.population2027}`);
  parts.push(`Local time is ${rt.timeShort} ${rt.tzName}`);
  if (distanceText) parts.push(`Distance ${distanceText}`);
  return `${parts.join('. ')}.`;
}

