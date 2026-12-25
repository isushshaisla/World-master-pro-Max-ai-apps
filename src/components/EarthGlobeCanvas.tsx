import React, { useEffect, useMemo, useRef, useState } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countries110m from 'world-atlas/countries-110m.json';
import countries50m from 'world-atlas/countries-50m.json';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Mic,
  MicOff,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AssistantLanguage } from '../types/assistant';
import type { OrbState } from '../utils/voiceOrbLogic';
import { getLanguageConfig } from '../utils/assistantLogic';
import {
  GLOBE_LOCATIONS,
  INDIA_OFFICIAL_COUNTS,
  type GlobeLocation,
} from '../data/earthLocations';
import {
  buildSpokenLocationAnnouncement,
  clampLatitude,
  computeGlobeCameraDistance,
  computeGreatCircleDistanceKm,
  findBestLocalLocationMatch,
  formatDistanceKm,
  formatRightTime,
  getIndiaStatesAndUTs,
  getLocationKindLabel,
  getMarkedLocationObjects,
  getSatelliteProjectedLocations,
  getVisibleProjectedLocations,
  hitTestLocation,
  latLngToMercatorNorm,
  mapNominatimResultToGlobeLocation,
  mergeUniqueLocations,
  normalizeLongitude,
  panMercatorLatLng,
  type NominatimResult,
  type ProjectedLocation,
} from '../utils/earthGlobeLogic';
import {
  createThreeEarthGlobe,
  detectSoftwareWebGL,
  type ThreeGlobeController,
} from '../utils/earthGlobeThree';

export type ExternalGlobeCommand =
  | { id: number; type: 'search'; query: string }
  | { id: number; type: 'live_gps' };

interface EarthGlobeCanvasProps {
  markedLocationIds: string[];
  language: AssistantLanguage;
  orbState: OrbState;
  amplitude: number;
  onToggleMark: (locationId: string) => void;
  onClearMarks: () => void;
  onSpeakText?: (text: string) => void;
  externalGlobeCommand?: ExternalGlobeCommand | null;
  onExternalCommandHandled?: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface CountryFeature {
  id: string;
  name: string;
  isIndia: boolean;
  centroid: Vec3;
  rings: Vec3[][];
}

interface CachedTile {
  img: HTMLImageElement;
  status: 'loading' | 'loaded' | 'error';
  lastUsed: number;
}

const DEG_TO_RAD = Math.PI / 180;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 18.5;
const SATELLITE_ZOOM_THRESHOLD = 3.6;
const MAX_TILE_CACHE = 240;

const ESRI_SATELLITE_URL = (z: number, y: number, x: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

function latLngToCartesian(lat: number, lng: number): Vec3 {
  const phi = lat * DEG_TO_RAD;
  const lambda = lng * DEG_TO_RAD;
  const cosPhi = Math.cos(phi);
  return {
    x: cosPhi * Math.sin(lambda),
    y: Math.sin(phi),
    z: cosPhi * Math.cos(lambda),
  };
}

function buildFeatureFromGeo(
  feat: {
    id?: string | number;
    properties?: { name?: string };
    geometry: {
      type: string;
      coordinates?: unknown;
    } | null;
  },
  isIndiaOverride?: boolean
): CountryFeature | null {
  const geom = feat.geometry;
  if (!geom || !('coordinates' in geom)) return null;
  const rings: Vec3[][] = [];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  let count = 0;

  const pushRing = (rawRing: number[][]) => {
    if (rawRing.length < 3) return;
    const vecRing: Vec3[] = [];
    for (const [lng, lat] of rawRing) {
      const v = latLngToCartesian(lat, lng);
      vecRing.push(v);
      sumX += v.x;
      sumY += v.y;
      sumZ += v.z;
      count++;
    }
    rings.push(vecRing);
  };

  if (geom.type === 'Polygon' && Array.isArray(geom.coordinates)) {
    for (const ring of geom.coordinates as number[][][]) {
      pushRing(ring);
    }
  } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
    for (const poly of geom.coordinates as number[][][][]) {
      for (const ring of poly) {
        pushRing(ring);
      }
    }
  }

  if (count === 0) return null;
  const len = Math.hypot(sumX, sumY, sumZ) || 1;
  const id = String(feat.id ?? '');
  const name = String(feat.properties?.name ?? '');
  const isIndia =
    isIndiaOverride ?? (id === '356' || name.toLowerCase() === 'india');
  return {
    id,
    name,
    isIndia,
    centroid: { x: sumX / len, y: sumY / len, z: sumZ / len },
    rings,
  };
}

// Parse 110m for fast world continents & extract high-res 50m strictly for India so 4x-12x deep zoom is crisp
const WORLD_COUNTRY_FEATURES: CountryFeature[] = (() => {
  try {
    const topo110 = countries110m as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geo110 = feature(topo110, topo110.objects.countries);

    const topo50 = countries50m as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geo50 = feature(topo50, topo50.objects.countries);
    const india50Raw = geo50.features.find(
      (f) =>
        String(f.id ?? '') === '356' ||
        String(f.properties?.name ?? '').toLowerCase() === 'india'
    );
    const india50 = india50Raw ? buildFeatureFromGeo(india50Raw, true) : null;

    const list: CountryFeature[] = [];
    for (const feat of geo110.features) {
      const id = String(feat.id ?? '');
      const name = String(feat.properties?.name ?? '');
      const isIndia = id === '356' || name.toLowerCase() === 'india';
      if (isIndia && india50) {
        continue;
      }
      const parsed = buildFeatureFromGeo(feat, isIndia);
      if (parsed) list.push(parsed);
    }

    if (india50) {
      list.push(india50);
    }
    return list;
  } catch {
    return [];
  }
})();

function getLocalizedLabel(loc: GlobeLocation, language: AssistantLanguage): string {
  if (language === 'bn') return loc.bengaliName;
  if (language === 'hi') return loc.hindiName;
  return loc.name;
}

function rotateVecToView(
  v: Vec3,
  sinPhi0: number,
  cosPhi0: number,
  sinLam0: number,
  cosLam0: number
): Vec3 {
  const x1 = v.x * cosLam0 - v.z * sinLam0;
  const z1 = v.x * sinLam0 + v.z * cosLam0;
  return {
    x: x1,
    y: v.y * cosPhi0 - z1 * sinPhi0,
    z: v.y * sinPhi0 + z1 * cosPhi0,
  };
}

function rotatePointToView(
  lat: number,
  lng: number,
  sinPhi0: number,
  cosPhi0: number,
  centerLng: number
): Vec3 {
  const phi = lat * DEG_TO_RAD;
  const dLambda = (lng - centerLng) * DEG_TO_RAD;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosDL = Math.cos(dLambda);
  const sinDL = Math.sin(dLambda);

  return {
    x: cosPhi * sinDL,
    y: cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDL,
    z: sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDL,
  };
}

function intersectHorizon(a: Vec3, b: Vec3): { x: number; y: number } {
  const denom = a.z - b.z;
  const t = Math.abs(denom) < 1e-6 ? 0.5 : a.z / denom;
  const ix = a.x + t * (b.x - a.x);
  const iy = a.y + t * (b.y - a.y);
  const len = Math.hypot(ix, iy) || 1;
  return { x: ix / len, y: iy / len };
}

function appendHorizonArc(
  pts: Array<{ x: number; y: number }>,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  const a1 = Math.atan2(from.y, from.x);
  const a2 = Math.atan2(to.y, to.x);
  let diff = a2 - a1;
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const steps = Math.max(2, Math.ceil(Math.abs(diff) / 0.25));
  for (let i = 1; i <= steps; i++) {
    const ang = a1 + (diff * i) / steps;
    pts.push({ x: Math.cos(ang), y: Math.sin(ang) });
  }
}

function traceClippedRing(
  ctx: CanvasRenderingContext2D,
  ring: Vec3[],
  sinPhi0: number,
  cosPhi0: number,
  sinLam0: number,
  cosLam0: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  if (ring.length < 3) return false;

  const sampled: Vec3[] = [];
  let anyVisible = false;
  for (let i = 0; i < ring.length; i++) {
    const v = rotateVecToView(ring[i], sinPhi0, cosPhi0, sinLam0, cosLam0);
    if (v.z > 0) anyVisible = true;
    sampled.push(v);
  }
  if (!anyVisible) return false;
  sampled.push(sampled[0]);

  const outPts: Array<{ x: number; y: number }> = [];
  let pendingExit: { x: number; y: number } | null = null;
  let firstEntry: { x: number; y: number } | null = null;
  const startedBehind = sampled[0].z < 0;

  for (let i = 0; i < sampled.length - 1; i++) {
    const a = sampled[i];
    const b = sampled[i + 1];
    const aIn = a.z >= 0;
    const bIn = b.z >= 0;

    if (aIn && bIn) {
      if (outPts.length === 0) outPts.push({ x: a.x, y: a.y });
      outPts.push({ x: b.x, y: b.y });
    } else if (aIn && !bIn) {
      if (outPts.length === 0) outPts.push({ x: a.x, y: a.y });
      const exitPt = intersectHorizon(a, b);
      outPts.push(exitPt);
      pendingExit = exitPt;
    } else if (!aIn && bIn) {
      const entryPt = intersectHorizon(a, b);
      if (pendingExit) {
        appendHorizonArc(outPts, pendingExit, entryPt);
        pendingExit = null;
      } else {
        if (!firstEntry) firstEntry = entryPt;
        outPts.push(entryPt);
      }
      outPts.push({ x: b.x, y: b.y });
    }
  }

  if (startedBehind && pendingExit && firstEntry) {
    appendHorizonArc(outPts, pendingExit, firstEntry);
  }

  if (outPts.length < 3) return false;

  ctx.moveTo(cx + outPts[0].x * radius, cy - outPts[0].y * radius);
  for (let i = 1; i < outPts.length; i++) {
    ctx.lineTo(cx + outPts[i].x * radius, cy - outPts[i].y * radius);
  }
  ctx.closePath();
  return true;
}

function getBadgeStyleForKind(kind: GlobeLocation['kind']) {
  switch (kind) {
    case 'indian-city':
      return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';
    case 'indian-village':
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    case 'indian-state':
    case 'indian-ut':
      return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
    default:
      return 'border-sky-400/40 bg-sky-500/15 text-sky-200';
  }
}

const EarthGlobeCanvasComponent: React.FC<EarthGlobeCanvasProps> = ({
  markedLocationIds,
  language,
  orbState,
  amplitude,
  onToggleMark,
  onClearMarks,
  onSpeakText,
  externalGlobeCommand,
  onExternalCommandHandled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const webglMountRef = useRef<HTMLDivElement>(null);
  const threeCtrlRef = useRef<ThreeGlobeController | null>(null);

  // Camera state (target + smoothly interpolated current)
  const targetViewRef = useRef({ lat: 21.5, lng: 80.5, zoom: 1.04 });
  const currentViewRef = useRef({ lat: 21.5, lng: 80.5, zoom: 1.04 });
  const autoSpinPausedUntilRef = useRef(0);

  // Pointer drag vs tap vs 2-finger pinch tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    movedPx: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    movedPx: 0,
  });

  // Latest props in refs for seamless rAF rendering
  const markedIdsRef = useRef<string[]>(markedLocationIds);
  const languageRef = useRef<AssistantLanguage>(language);
  const orbStateRef = useRef<OrbState>(orbState);
  const ampRef = useRef<number>(amplitude);
  const projectedLocationsRef = useRef<ProjectedLocation[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const lastZoomLabelRef = useRef<string>('1.0x');
  const tileCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const lastSatModeRef = useRef<boolean>(false);
  const lastTileCountRef = useRef<number>(0);

  const [viewMode, setViewMode] = useState<'world' | 'india' | 'satellite'>('world');
  const [zoomLabel, setZoomLabel] = useState<string>('1.0x');
  const [loadedTileCount, setLoadedTileCount] = useState<number>(0);
  const [earthRendererKind, setEarthRendererKind] = useState<'webgl-3d' | 'canvas-2d'>('canvas-2d');
  const [satSurfaceReady, setSatSurfaceReady] = useState<boolean>(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [placesTab, setPlacesTab] = useState<
    'states' | 'cities' | 'countries' | 'all'
  >('states');
  const [selectedStateId, setSelectedStateId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // 2027 Country Search & Full Details Modal State
  const [countrySearchQuery, setCountrySearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [selectedDetailsLocation, setSelectedDetailsLocation] = useState<GlobeLocation | null>(null);
  const scrollIntervalRef = useRef<number | null>(null);

  // Live voice search, global geocoding (Nominatim), GPS & speech state
  const [autoSpeakNames, setAutoSpeakNames] = useState(true);
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [liveStatusMsg, setLiveStatusMsg] = useState<string | null>(null);
  const [liveSearchResults, setLiveSearchResults] = useState<GlobeLocation[]>([]);
  const [dynamicLocations, setDynamicLocations] = useState<GlobeLocation[]>([]);
  const allLocationsRef = useRef<GlobeLocation[]>(GLOBE_LOCATIONS);
  const voiceRecRef = useRef<any>(null);
  const lastHandledCommandIdRef = useRef<number | null>(null);

  const allLocations = useMemo(
    () => mergeUniqueLocations(GLOBE_LOCATIONS, dynamicLocations),
    [dynamicLocations]
  );

  useEffect(() => {
    allLocationsRef.current = allLocations;
  }, [allLocations]);

  // Clean up continuous scroll interval & voice recognition on unmount
  useEffect(() => {
    return () => {
      if (scrollIntervalRef.current !== null) {
        clearInterval(scrollIntervalRef.current);
      }
      try {
        voiceRecRef.current?.abort?.();
      } catch {
        // ignore
      }
    };
  }, []);

  // 1-second live Right Time ticker for marked badges and Places directory
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    markedIdsRef.current = markedLocationIds;
  }, [markedLocationIds]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    ampRef.current = amplitude;
  }, [amplitude]);

  const syncViewModeForZoom = (z: number) => {
    setViewMode(z >= SATELLITE_ZOOM_THRESHOLD ? 'satellite' : z >= 1.8 ? 'india' : 'world');
  };

  const setZoomSmooth = (nextZoomRaw: number) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
    targetViewRef.current.zoom = nextZoom;
    syncViewModeForZoom(nextZoom);
    autoSpinPausedUntilRef.current = Date.now() + 14000;
  };

  const resetCenter = () => {
    targetViewRef.current = { lat: 21.5, lng: 80.5, zoom: Math.max(1.04, targetViewRef.current.zoom) };
    autoSpinPausedUntilRef.current = Date.now() + 10000;
  };

  const startContinuousScroll = (direction: 'up' | 'down' | 'left' | 'right') => {
    stopContinuousScroll();
    const step = () => {
      autoSpinPausedUntilRef.current = Date.now() + 16000;
      const sensitivity = 4.8 / Math.max(0.65, currentViewRef.current.zoom);
      if (direction === 'up') {
        targetViewRef.current.lat = clampLatitude(targetViewRef.current.lat + sensitivity);
      } else if (direction === 'down') {
        targetViewRef.current.lat = clampLatitude(targetViewRef.current.lat - sensitivity);
      } else if (direction === 'left') {
        targetViewRef.current.lng = normalizeLongitude(targetViewRef.current.lng - sensitivity * 1.35);
      } else if (direction === 'right') {
        targetViewRef.current.lng = normalizeLongitude(targetViewRef.current.lng + sensitivity * 1.35);
      }
    };
    step();
    scrollIntervalRef.current = window.setInterval(step, 60);
  };

  const stopContinuousScroll = () => {
    if (scrollIntervalRef.current !== null) {
      clearInterval(scrollIntervalRef.current);
      scrollIntervalRef.current = null;
    }
  };

  const focusWorld = () => {
    setViewMode('world');
    targetViewRef.current = { lat: 20.0, lng: 76.0, zoom: 1.02 };
    autoSpinPausedUntilRef.current = Date.now() + 8000;
  };

  const focusIndia = () => {
    setViewMode('india');
    targetViewRef.current = { lat: 22.5, lng: 81.8, zoom: 2.8 };
    autoSpinPausedUntilRef.current = Date.now() + 14000;
  };

  const focusSatellite = (targetLoc?: GlobeLocation) => {
    setViewMode('satellite');
    const marked = getMarkedLocationObjects(markedIdsRef.current);
    const chosen = targetLoc ?? marked[0];
    if (chosen) {
      targetViewRef.current = { lat: chosen.lat, lng: chosen.lng, zoom: 16.5 };
      currentViewRef.current.lat = chosen.lat;
      currentViewRef.current.lng = chosen.lng;
      currentViewRef.current.zoom = Math.max(currentViewRef.current.zoom, 14.8);
    } else if (targetViewRef.current.zoom >= 2.2) {
      targetViewRef.current = { ...targetViewRef.current, zoom: 16.5 };
      currentViewRef.current.zoom = Math.max(currentViewRef.current.zoom, 14.8);
    } else {
      // Default to Murshidabad historic center on high-res aerial imagery when launching straight from orbit
      targetViewRef.current = { lat: 24.1759, lng: 88.2802, zoom: 16.5 };
      currentViewRef.current.lat = 24.1759;
      currentViewRef.current.lng = 88.2802;
      currentViewRef.current.zoom = Math.max(currentViewRef.current.zoom, 14.8);
    }
    autoSpinPausedUntilRef.current = Date.now() + 20000;
  };

  const adjustZoom = (direction: 1 | -1, stepFactor = 0.28) => {
    const current = targetViewRef.current.zoom;
    const step = Math.max(0.32, current * stepFactor);
    setZoomSmooth(current + direction * step);
  };

  const focusLocation = (loc: GlobeLocation, overrideZoom?: number) => {
    const defaultZoom =
      overrideZoom ??
      (loc.kind === 'indian-city' || loc.kind === 'indian-village'
        ? 15.8
        : loc.kind === 'country'
          ? 1.55
          : 2.9);
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, defaultZoom));
    targetViewRef.current = { lat: loc.lat, lng: loc.lng, zoom: nextZoom };
    if (nextZoom >= SATELLITE_ZOOM_THRESHOLD) {
      currentViewRef.current.lat = loc.lat;
      currentViewRef.current.lng = loc.lng;
      if (nextZoom >= 12) {
        currentViewRef.current.zoom = Math.max(currentViewRef.current.zoom, nextZoom - 1.5);
      }
    }
    syncViewModeForZoom(nextZoom);
    autoSpinPausedUntilRef.current = Date.now() + 16000;
  };

  const indiaStatesAndUTs = useMemo(() => {
    return [...getIndiaStatesAndUTs()].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, []);

  const locationById = useMemo(
    () => new Map(allLocations.map((loc) => [loc.id, loc])),
    [allLocations]
  );

  const markedObjects = useMemo(
    () => getMarkedLocationObjects(markedLocationIds, allLocations),
    [markedLocationIds, allLocations]
  );

  const selectedStateObj = useMemo(
    () => (selectedStateId !== 'all' ? locationById.get(selectedStateId) : undefined),
    [locationById, selectedStateId]
  );

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLocations.filter((loc) => {
      if (placesTab === 'states') {
        if (loc.kind !== 'indian-state' && loc.kind !== 'indian-ut') return false;
      } else if (placesTab === 'cities') {
        if (loc.kind !== 'indian-city' && loc.kind !== 'indian-village') {
          return false;
        }
        if (selectedStateId !== 'all' && loc.parentStateId !== selectedStateId) {
          return false;
        }
      } else if (placesTab === 'countries') {
        if (loc.kind !== 'country') return false;
      }

      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.bengaliName.toLowerCase().includes(q) ||
        loc.hindiName.toLowerCase().includes(q) ||
        (loc.parentStateName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allLocations, placesTab, searchQuery, selectedStateId]);

  const indiaTimeInfo = useMemo(
    () => formatRightTime('Asia/Kolkata', nowMs),
    [nowMs]
  );

  const localDropdownResults = useMemo(() => {
    const q = countrySearchQuery.trim().toLowerCase();
    if (!q) {
      return GLOBE_LOCATIONS.filter(
        (loc) =>
          loc.kind === 'country' ||
          loc.id === 'city-kolkata' ||
          loc.id === 'city-mumbai' ||
          loc.id === 'city-new-delhi' ||
          loc.id === 'city-murshidabad'
      ).slice(0, 8);
    }
    return GLOBE_LOCATIONS.filter((loc) => {
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.bengaliName.toLowerCase().includes(q) ||
        loc.hindiName.toLowerCase().includes(q) ||
        (loc.capital?.toLowerCase().includes(q) ?? false) ||
        (loc.continent?.toLowerCase().includes(q) ?? false) ||
        (loc.parentStateName?.toLowerCase().includes(q) ?? false)
      );
    })
      .sort((a, b) => {
        if (a.kind === 'country' && b.kind !== 'country') return -1;
        if (b.kind === 'country' && a.kind !== 'country') return 1;
        return a.priority - b.priority;
      })
      .slice(0, 8);
  }, [countrySearchQuery]);

  const searchDropdownResults = useMemo(() => {
    if (!countrySearchQuery.trim()) return localDropdownResults;
    return mergeUniqueLocations(localDropdownResults, liveSearchResults).slice(0, 10);
  }, [countrySearchQuery, localDropdownResults, liveSearchResults]);

  const speakLocationAloud = (loc: GlobeLocation, forceSpeak = false) => {
    if (!forceSpeak && !autoSpeakNames) return;
    let distText: string | null = null;
    if (markedObjects.length > 0 && markedObjects[0].id !== loc.id) {
      const km = computeGreatCircleDistanceKm(
        markedObjects[0].lat,
        markedObjects[0].lng,
        loc.lat,
        loc.lng
      );
      distText = formatDistanceKm(km, language);
    }
    const announcement = buildSpokenLocationAnnouncement(loc, language, Date.now(), distText);
    if (onSpeakText) {
      onSpeakText(announcement);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(announcement);
        const targetLang = getLanguageConfig(language).bcp47;
        utter.lang = targetLang;
        const voices = window.speechSynthesis.getVoices();
        const prefix = targetLang.slice(0, 2).toLowerCase();
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (match) utter.voice = match;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore synthesis errors
      }
    }
  };

  const registerDynamicLocation = (loc: GlobeLocation) => {
    if (GLOBE_LOCATIONS.some((g) => g.id === loc.id)) return;
    setDynamicLocations((prev) => mergeUniqueLocations([loc], prev).slice(0, 12));
  };

  const selectAndFocusLocation = (loc: GlobeLocation, speak = autoSpeakNames) => {
    registerDynamicLocation(loc);
    focusLocation(loc);
    setSelectedDetailsLocation(loc);
    if (!markedLocationIds.includes(loc.id)) {
      onToggleMark(loc.id);
    }
    setCountrySearchQuery(getLocalizedLabel(loc, language));
    setIsSearchDropdownOpen(false);
    setLiveStatusMsg(null);
    if (speak) {
      speakLocationAloud(loc, true);
    }
  };

  const queryLiveNominatim = async (rawQuery: string, signal?: AbortSignal): Promise<GlobeLocation[]> => {
    const acceptLang = language === 'bn' ? 'bn,en' : language === 'hi' ? 'hi,en' : 'en';
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&accept-language=${encodeURIComponent(acceptLang)}&q=${encodeURIComponent(rawQuery)}`;
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as NominatimResult[];
    if (!Array.isArray(data)) return [];
    return data
      .map((item) => mapNominatimResultToGlobeLocation(item, language))
      .filter((item): item is GlobeLocation => Boolean(item));
  };

  // Debounced live global location search via OpenStreetMap Nominatim
  useEffect(() => {
    const q = countrySearchQuery.trim();
    if (q.length < 2) {
      setLiveSearchResults([]);
      setIsGeocoding(false);
      return;
    }
    // Skip redundant network lookup if dropdown isn't open
    if (!isSearchDropdownOpen) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsGeocoding(true);
      try {
        const results = await queryLiveNominatim(q, controller.signal);
        if (!controller.signal.aborted) {
          setLiveSearchResults(results);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLiveSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsGeocoding(false);
        }
      }
    }, 380);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [countrySearchQuery, isSearchDropdownOpen, language]);

  const executeLivePlaceSearch = async (rawQuery: string, speak = autoSpeakNames) => {
    const q = rawQuery.trim();
    if (!q) return;
    setCountrySearchQuery(q);
    setLiveStatusMsg(
      language === 'bn' ? `"${q}" খোঁজা হচ্ছে...` : `Searching "${q}"...`
    );

    const localMatch = findBestLocalLocationMatch(q, GLOBE_LOCATIONS);
    if (localMatch) {
      selectAndFocusLocation(localMatch, speak);
      return;
    }

    setIsGeocoding(true);
    try {
      const results = await queryLiveNominatim(q);
      if (results.length > 0) {
        setLiveSearchResults(results);
        selectAndFocusLocation(results[0], speak);
      } else {
        setLiveStatusMsg(
          language === 'bn'
            ? `"${q}" পাওয়া যায়নি। অন্য নাম চেষ্টা করুন।`
            : `No live match found for "${q}".`
        );
      }
    } catch {
      setLiveStatusMsg(
        language === 'bn'
          ? 'লাইভ লোকেশন সার্চ করা যাচ্ছে না। ইন্টারনেট দেখুন।'
          : 'Unable to fetch live location right now.'
      );
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleLiveGpsLookup = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLiveStatusMsg(
        language === 'bn'
          ? 'এই ডিভাইসে GPS সাপোর্ট নেই।'
          : 'GPS geolocation is unavailable in this browser.'
      );
      return;
    }
    setIsLocatingGps(true);
    setLiveStatusMsg(
      language === 'bn' ? 'আপনার লাইভ অবস্থান খোঁজা হচ্ছে...' : 'Finding your live location...'
    );
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const fallbackTz =
          typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : 'UTC';
        try {
          const acceptLang = language === 'bn' ? 'bn,en' : language === 'hi' ? 'hi,en' : 'en';
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=${encodeURIComponent(acceptLang)}&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const data = (await res.json()) as NominatimResult;
            const mapped = mapNominatimResultToGlobeLocation(
              { ...data, lat, lon: lng },
              language,
              fallbackTz
            );
            if (mapped) {
              setIsLocatingGps(false);
              selectAndFocusLocation(mapped, true);
              return;
            }
          }
        } catch {
          // fall through to raw coordinates pin
        }

        const gpsFallback: GlobeLocation = {
          id: `live-gps-${Math.round(lat * 100)}-${Math.round(lng * 100)}`,
          name: `My Location (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
          bengaliName: `আমার অবস্থান (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
          hindiName: `मेरा स्थान (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
          country: 'World',
          kind: 'indian-city',
          lat,
          lng,
          priority: 4,
          timeZone: fallbackTz,
          flagEmoji: '📍',
        };
        setIsLocatingGps(false);
        selectAndFocusLocation(gpsFallback, true);
      },
      () => {
        setIsLocatingGps(false);
        setLiveStatusMsg(
          language === 'bn'
            ? 'লাইভ লোকেশনের জন্য GPS পারমিশন দিন।'
            : 'Location permission is required for live GPS.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleVoiceSearch = () => {
    if (isVoiceSearching) {
      try {
        voiceRecRef.current?.stop?.();
      } catch {
        // ignore
      }
      setIsVoiceSearching(false);
      return;
    }

    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRec) {
      setLiveStatusMsg(
        language === 'bn'
          ? 'এই ব্রাউজারে ভয়েস সার্চ সাপোর্ট নেই।'
          : 'Voice search is not supported in this browser.'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      voiceRecRef.current = rec;
      rec.lang = getLanguageConfig(language).bcp47;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      setIsVoiceSearching(true);
      setIsSearchDropdownOpen(false);
      setLiveStatusMsg(
        language === 'bn'
          ? 'শুনছি... জায়গার নাম বলুন'
          : 'Listening... speak a place name'
      );

      let finalTranscript = '';

      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += t;
          } else {
            interim += t;
          }
        }
        const preview = (finalTranscript || interim).trim();
        if (preview) {
          setCountrySearchQuery(preview);
        }
      };

      rec.onerror = (ev: any) => {
        setIsVoiceSearching(false);
        const err = ev?.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setLiveStatusMsg(
            language === 'bn'
              ? 'ভয়েস সার্চের জন্য মাইক্রোফোন পারমিশন দিন।'
              : 'Allow microphone permission for voice search.'
          );
        } else if (err !== 'aborted') {
          setLiveStatusMsg(
            language === 'bn' ? 'আবার চেষ্টা করুন।' : 'Could not hear clearly. Try again.'
          );
        }
      };

      rec.onend = () => {
        setIsVoiceSearching(false);
        const cleaned = finalTranscript
          .replace(/[।?!,.]+$/g, '')
          .replace(/\s*(?:সার্চ করো|সার্চ করুন|খুঁজে বের করো|খুঁজে দাও|দেখাও|গ্লোবে)\s*$/u, '')
          .trim();
        if (cleaned) {
          void executeLivePlaceSearch(cleaned, true);
        } else {
          setLiveStatusMsg(null);
        }
      };

      rec.start();
    } catch {
      setIsVoiceSearching(false);
      setLiveStatusMsg(
        language === 'bn' ? 'ভয়েস সার্চ চালু করা যায়নি।' : 'Unable to start voice search.'
      );
    }
  };

  // Handle external voice commands routed from the main AI assistant
  useEffect(() => {
    if (!externalGlobeCommand) return;
    if (lastHandledCommandIdRef.current === externalGlobeCommand.id) return;
    lastHandledCommandIdRef.current = externalGlobeCommand.id;

    if (externalGlobeCommand.type === 'live_gps') {
      handleLiveGpsLookup();
    } else if (externalGlobeCommand.type === 'search') {
      void executeLivePlaceSearch(externalGlobeCommand.query, true);
    }
    onExternalCommandHandled?.();
  }, [externalGlobeCommand]);

  const distanceInfo = useMemo(() => {
    if (!selectedDetailsLocation) return null;
    const anchor =
      markedObjects.length > 0 && markedObjects[0].id !== selectedDetailsLocation.id
        ? markedObjects[0]
        : null;
    if (!anchor) return null;
    const km = computeGreatCircleDistanceKm(
      anchor.lat,
      anchor.lng,
      selectedDetailsLocation.lat,
      selectedDetailsLocation.lng
    );
    return {
      anchorName: getLocalizedLabel(anchor, language),
      targetName: getLocalizedLabel(selectedDetailsLocation, language),
      km,
      formatted: formatDistanceKm(km, language),
    };
  }, [selectedDetailsLocation, markedObjects, language]);

  // Main Canvas + Three.js WebGL photorealistic 3D Earth render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const webglMount = webglMountRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const GLOBE_FOV_DEG = 34;
    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let threeCtrl: ThreeGlobeController | null = null;
    if (webglMount) {
      threeCtrl = createThreeEarthGlobe(webglMount, GLOBE_FOV_DEG, () => {
        if (threeCtrl?.isSatelliteSurfaceReady()) {
          setSatSurfaceReady(true);
        }
      });
      threeCtrlRef.current = threeCtrl;
      setEarthRendererKind(threeCtrl ? 'webgl-3d' : 'canvas-2d');
    }

    let cssW = 500;
    let cssH = 380;
    let dpr = 1;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = Math.max(260, rect.width);
      cssH = Math.max(260, rect.height);
      const pw = Math.round(cssW * dpr);
      const ph = Math.round(cssH * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      threeCtrl?.resize(cssW, cssH);
    };

    resizeCanvas();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeCanvas) : null;
    ro?.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let elapsed = 0;

    // Precomputed static starfield (used when WebGL fallback runs)
    const stars = Array.from({ length: 65 }, (_, i) => ({
      rx: ((i * 73) % 100) / 100,
      ry: ((i * 41 + 17) % 100) / 100,
      size: 0.7 + (i % 3) * 0.45,
      twinkle: (i * 1.3) % (Math.PI * 2),
    }));

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const isActiveInteraction =
        dragRef.current.active ||
        pinchDistRef.current !== null ||
        Math.abs(targetViewRef.current.zoom - currentViewRef.current.zoom) > 0.01;
      const inSatelliteZoom = currentViewRef.current.zoom >= SATELLITE_ZOOM_THRESHOLD;
      const minInterval = isSoftwareGl && !inSatelliteZoom
        ? isActiveInteraction
          ? 70
          : 120
        : isActiveInteraction
          ? 16
          : 33;
      if (now - lastDrawTime < minInterval) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      lastDrawTime = now;
      elapsed += dt;

      const tv = targetViewRef.current;
      const cv = currentViewRef.current;
      if (
        !reducedMotion &&
        !dragRef.current.active &&
        pinchDistRef.current === null &&
        tv.zoom < 1.28 &&
        Date.now() > autoSpinPausedUntilRef.current
      ) {
        tv.lng = normalizeLongitude(tv.lng + dt * 2.2);
      }

      // Smooth interpolation (shortest longitude wrap + logarithmic zoom interpolation)
      let dLng = tv.lng - cv.lng;
      if (dLng > 180) dLng -= 360;
      if (dLng < -180) dLng += 360;
      const lerp = Math.min(1, dt * 8.5);
      cv.lng = normalizeLongitude(cv.lng + dLng * lerp);
      cv.lat += (tv.lat - cv.lat) * lerp;

      const logCur = Math.log2(Math.max(MIN_ZOOM, cv.zoom));
      const logTgt = Math.log2(Math.max(MIN_ZOOM, tv.zoom));
      const nextLog = logCur + (logTgt - logCur) * Math.min(1, dt * 7.2);
      cv.zoom = Math.pow(2, nextLog);

      const formattedZoom = `${cv.zoom.toFixed(1)}x`;
      if (formattedZoom !== lastZoomLabelRef.current) {
        lastZoomLabelRef.current = formattedZoom;
        setZoomLabel(formattedZoom);
      }

      const isSatellite = cv.zoom >= SATELLITE_ZOOM_THRESHOLD;
      if (isSatellite !== lastSatModeRef.current) {
        lastSatModeRef.current = isSatellite;
        syncViewModeForZoom(cv.zoom);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      let visible: ProjectedLocation[] = [];

      if (isSatellite) {
        // ============================================================
        // SATELLITE IMAGERY MODE (Houses, Rooftops, Roads & Trees)
        // ============================================================
        ctx.fillStyle = '#07131e';
        ctx.fillRect(0, 0, cssW, cssH);

        const tileZoomFloat = cv.zoom;
        const z = Math.max(4, Math.min(18, Math.floor(tileZoomFloat)));
        const n = Math.pow(2, z);
        const worldPx = 256 * Math.pow(2, tileZoomFloat);
        const tileCssSize = worldPx / n;
        const centerNorm = latLngToMercatorNorm(cv.lat, cv.lng);
        const topLeftWorldX = centerNorm.x * worldPx - cx;
        const topLeftWorldY = centerNorm.y * worldPx - cy;

        const txStart = Math.floor(topLeftWorldX / tileCssSize);
        const txEnd = Math.floor((topLeftWorldX + cssW) / tileCssSize);
        const tyStart = Math.max(0, Math.floor(topLeftWorldY / tileCssSize));
        const tyEnd = Math.min(n - 1, Math.floor((topLeftWorldY + cssH) / tileCssSize));

        const cache = tileCacheRef.current;
        const nowStamp = Date.now();

        const getOrRequestTile = (tz: number, txWrapped: number, ty: number) => {
          const key = `${tz}/${txWrapped}/${ty}`;
          let entry = cache.get(key);
          if (!entry) {
            if (cache.size >= MAX_TILE_CACHE) {
              // Evict oldest tiles
              const entries = Array.from(cache.entries()).sort(
                (a, b) => a[1].lastUsed - b[1].lastUsed
              );
              for (let i = 0; i < 40 && i < entries.length; i++) {
                cache.delete(entries[i][0]);
              }
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            entry = { img, status: 'loading', lastUsed: nowStamp };
            cache.set(key, entry);
            img.onload = () => {
              if (entry) entry.status = 'loaded';
            };
            img.onerror = () => {
              if (entry) entry.status = 'error';
            };
            img.src = ESRI_SATELLITE_URL(tz, ty, txWrapped);
          } else {
            entry.lastUsed = nowStamp;
          }
          return entry;
        };

        let activeLoadedOnScreen = 0;

        for (let ty = tyStart; ty <= tyEnd; ty++) {
          for (let tx = txStart; tx <= txEnd; tx++) {
            const wrappedTx = ((tx % n) + n) % n;
            const dx = Math.floor(tx * tileCssSize - topLeftWorldX);
            const dy = Math.floor(ty * tileCssSize - topLeftWorldY);
            const dw = Math.ceil(tileCssSize) + 1;
            const dh = Math.ceil(tileCssSize) + 1;

            const tile = getOrRequestTile(z, wrappedTx, ty);
            if (tile.status === 'loaded' && tile.img.naturalWidth > 0) {
              ctx.drawImage(tile.img, dx, dy, dw, dh);
              activeLoadedOnScreen++;
            } else {
              // Progressive parent-tile fallback so panning/zooming never flashes empty blocks
              let drewFallback = false;
              for (let pz = z - 1; pz >= Math.max(4, z - 4); pz--) {
                const diff = z - pz;
                const scale = Math.pow(2, diff);
                const ptx = Math.floor(wrappedTx / scale);
                const pty = Math.floor(ty / scale);
                const pTile = cache.get(`${pz}/${ptx}/${pty}`);
                if (pTile && pTile.status === 'loaded' && pTile.img.naturalWidth > 0) {
                  const subSize = pTile.img.naturalWidth / scale;
                  const sx = (wrappedTx % scale) * subSize;
                  const sy = (ty % scale) * subSize;
                  ctx.drawImage(pTile.img, sx, sy, subSize, subSize, dx, dy, dw, dh);
                  drewFallback = true;
                  activeLoadedOnScreen++;
                  break;
                }
              }
              if (!drewFallback) {
                ctx.fillStyle = '#0c1f2e';
                ctx.fillRect(dx, dy, dw, dh);
              }
            }
          }
        }

        if (activeLoadedOnScreen !== lastTileCountRef.current) {
          lastTileCountRef.current = activeLoadedOnScreen;
          setLoadedTileCount(activeLoadedOnScreen);
        }

        // Subtle dark orbital edge vignette for contrast around HUD controls
        const vigGrad = ctx.createRadialGradient(
          cx,
          cy,
          Math.min(cssW, cssH) * 0.34,
          cx,
          cy,
          Math.max(cssW, cssH) * 0.72
        );
        vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vigGrad.addColorStop(1, 'rgba(2, 8, 18, 0.42)');
        ctx.fillStyle = vigGrad;
        ctx.fillRect(0, 0, cssW, cssH);

        visible = getSatelliteProjectedLocations(
          allLocationsRef.current,
          markedIdsRef.current,
          cv.lat,
          cv.lng,
          cx,
          cy,
          cssW,
          cssH,
          tileZoomFloat
        );
      } else if (threeCtrl && !threeCtrl.isContextLost()) {
        // ============================================================
        // PHOTOREALISTIC 3D WEBGL EARTH GLOBE (Esri Surface + Clouds + Rayleigh Atmosphere)
        // ============================================================
        const radius = Math.min(cssW, cssH) * 0.41 * cv.zoom;
        const camDist = computeGlobeCameraDistance(radius, cssH, GLOBE_FOV_DEG);
        threeCtrl.setView(cv.lat, cv.lng, camDist);
        threeCtrl.setVoiceAtmosphere(orbStateRef.current, ampRef.current);
        threeCtrl.stepClouds(dt, Boolean(reducedMotion));
        threeCtrl.render();

        visible = getVisibleProjectedLocations(
          allLocationsRef.current,
          markedIdsRef.current,
          cv.lat,
          cv.lng,
          cx,
          cy,
          radius,
          cv.zoom,
          { cssH, fovDeg: GLOBE_FOV_DEG }
        );
      } else {
        // ============================================================
        // 2D CANVAS FALLBACK (If WebGL context is unavailable/lost)
        // ============================================================
        const radius = Math.min(cssW, cssH) * 0.41 * cv.zoom;

        // 1. Deep space backdrop & twinkling stars
        const spaceGrad = ctx.createRadialGradient(
          cx,
          cy,
          radius * 0.3,
          cx,
          cy,
          Math.max(cssW, cssH) * 0.78
        );
        spaceGrad.addColorStop(0, '#0a1836');
        spaceGrad.addColorStop(0.55, '#060c20');
        spaceGrad.addColorStop(1, '#030612');
        ctx.fillStyle = spaceGrad;
        ctx.fillRect(0, 0, cssW, cssH);

        for (const s of stars) {
          const alpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(elapsed * 1.4 + s.twinkle));
          ctx.fillStyle = `rgba(219, 234, 254, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.rx * cssW, s.ry * cssH, s.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Outer atmospheric halo reacting smoothly to AI voice state
        const state = orbStateRef.current;
        const amp = Math.max(0, Math.min(1, ampRef.current));
        const rimRgb =
          state === 'SPEAKING'
            ? '168, 85, 247'
            : state === 'LISTENING'
              ? '34, 211, 238'
              : state === 'THINKING'
                ? '96, 165, 250'
                : '56, 189, 248';
        const haloBoost = state === 'SPEAKING' || state === 'LISTENING' ? 0.14 + amp * 0.24 : 0.12;
        const atmo = ctx.createRadialGradient(cx, cy, radius * 0.88, cx, cy, radius * 1.24);
        atmo.addColorStop(0, `rgba(${rimRgb}, ${(0.34 + haloBoost).toFixed(2)})`);
        atmo.addColorStop(0.5, `rgba(${rimRgb}, ${(0.12 + haloBoost * 0.5).toFixed(2)})`);
        atmo.addColorStop(1, 'rgba(3, 6, 18, 0)');
        ctx.fillStyle = atmo;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
        ctx.fill();

        // 3. Spherical ocean base + clip to the circular Earth globe
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.clip();

        const oceanGrad = ctx.createRadialGradient(
          cx - radius * 0.34,
          cy - radius * 0.32,
          radius * 0.08,
          cx + radius * 0.1,
          cy + radius * 0.1,
          radius * 1.15
        );
        oceanGrad.addColorStop(0, '#174e8a');
        oceanGrad.addColorStop(0.45, '#0b2d59');
        oceanGrad.addColorStop(0.85, '#061a39');
        oceanGrad.addColorStop(1, '#020b1c');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, cssW, cssH);

        const phi0 = cv.lat * DEG_TO_RAD;
        const sinPhi0 = Math.sin(phi0);
        const cosPhi0 = Math.cos(phi0);
        const lam0 = cv.lng * DEG_TO_RAD;
        const sinLam0 = Math.sin(lam0);
        const cosLam0 = Math.cos(lam0);

        // 4. Curved latitude & longitude graticule
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.11)';
        ctx.lineWidth = 0.85;
        for (let lat = -60; lat <= 60; lat += 30) {
          ctx.beginPath();
          let penDown = false;
          for (let lng = -180; lng <= 180; lng += 10) {
            const p = rotatePointToView(lat, lng, sinPhi0, cosPhi0, cv.lng);
            if (p.z > 0) {
              const sx = cx + p.x * radius;
              const sy = cy - p.y * radius;
              if (!penDown) {
                ctx.moveTo(sx, sy);
                penDown = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            } else {
              penDown = false;
            }
          }
          ctx.stroke();
        }
        for (let lng = -150; lng <= 180; lng += 30) {
          ctx.beginPath();
          let penDown = false;
          for (let lat = -85; lat <= 85; lat += 10) {
            const p = rotatePointToView(lat, lng, sinPhi0, cosPhi0, cv.lng);
            if (p.z > 0) {
              const sx = cx + p.x * radius;
              const sy = cy - p.y * radius;
              if (!penDown) {
                ctx.moveTo(sx, sy);
                penDown = true;
              } else {
                ctx.lineTo(sx, sy);
              }
            } else {
              penDown = false;
            }
          }
          ctx.stroke();
        }

        // 5. Real world continents & countries
        ctx.beginPath();
        let indiaFeat: CountryFeature | null = null;
        for (const feat of WORLD_COUNTRY_FEATURES) {
          if (feat.isIndia) {
            indiaFeat = feat;
            continue;
          }
          const cView = rotateVecToView(feat.centroid, sinPhi0, cosPhi0, sinLam0, cosLam0);
          if (cView.z < -0.42 && feat.rings.length < 4) {
            continue;
          }
          for (const ring of feat.rings) {
            traceClippedRing(
              ctx,
              ring,
              sinPhi0,
              cosPhi0,
              sinLam0,
              cosLam0,
              cx,
              cy,
              radius
            );
          }
        }
        ctx.fillStyle = 'rgba(30, 82, 74, 0.88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 226, 213, 0.34)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        if (indiaFeat) {
          ctx.beginPath();
          let drewIndia = false;
          for (const ring of indiaFeat.rings) {
            if (
              traceClippedRing(
                ctx,
                ring,
                sinPhi0,
                cosPhi0,
                sinLam0,
                cosLam0,
                cx,
                cy,
                radius
              )
            ) {
              drewIndia = true;
            }
          }
          if (drewIndia) {
            ctx.fillStyle = 'rgba(20, 120, 96, 0.92)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(110, 231, 183, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        // 6. 3D Spherical shading overlay
        const shadeGrad = ctx.createRadialGradient(
          cx - radius * 0.36,
          cy - radius * 0.34,
          radius * 0.1,
          cx,
          cy,
          radius
        );
        shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
        shadeGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0)');
        shadeGrad.addColorStop(1, 'rgba(1, 5, 16, 0.56)');
        ctx.fillStyle = shadeGrad;
        ctx.fillRect(0, 0, cssW, cssH);

        // 7. Crisp inner atmosphere rim
        ctx.strokeStyle = `rgba(${rimRgb}, 0.55)`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 0.8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore(); // end globe clip

        visible = getVisibleProjectedLocations(
          allLocationsRef.current,
          markedIdsRef.current,
          cv.lat,
          cv.lng,
          cx,
          cy,
          radius,
          cv.zoom
        );
      }

      projectedLocationsRef.current = visible;

      // Draw unmarked first, then green-marked on top so active marks always stand out
      const ordered = [...visible].sort((a, b) =>
        a.isMarked === b.isMarked ? 0 : a.isMarked ? 1 : -1
      );

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const item of ordered) {
        if (
          item.x < 28 ||
          item.x > cssW - 28 ||
          item.y < 54 ||
          item.y > cssH - 50
        ) {
          continue;
        }

        const label = getLocalizedLabel(item.location, languageRef.current);
        const kindTag = getLocationKindLabel(item.location.kind, languageRef.current);
        const isHovered = hoveredIdRef.current === item.location.id;
        const depthFade = Math.min(1, 0.58 + item.z * 0.42);

        if (item.isMarked) {
          // Animated pulsing GREEN MARK ring
          const pulse = (elapsed * 1.4) % 1;
          const ringR = 7 + pulse * 14;
          ctx.strokeStyle = `rgba(34, 197, 94, ${(1 - pulse) * 0.85})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(item.x, item.y, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
          ctx.beginPath();
          ctx.arc(item.x, item.y, 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(item.x, item.y, 5.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#dcfce7';
          ctx.beginPath();
          ctx.arc(item.x, item.y, 2.2, 0, Math.PI * 2);
          ctx.fill();

          const badgeText = `${label} · ${kindTag}`;
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          const textW = ctx.measureText(badgeText).width;
          const boxW = textW + 18;
          const boxH = 20;
          const bx = Math.max(8, Math.min(cssW - boxW - 8, item.x - boxW / 2));
          const by = item.y - 29;

          ctx.fillStyle = 'rgba(20, 83, 45, 0.95)';
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(bx + 8, by + boxH / 2, 2.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.fillText(badgeText, bx + boxW / 2 + 4, by + boxH / 2 + 0.5);
        } else {
          const isCity = item.location.kind === 'indian-city';
          const isVillage = item.location.kind === 'indian-village';
          const isIndiaState =
            item.location.kind === 'indian-state' ||
            item.location.kind === 'indian-ut';

          ctx.fillStyle = isHovered
            ? '#38bdf8'
            : isCity
              ? `rgba(103, 232, 249, ${depthFade.toFixed(2)})`
              : isVillage
                ? `rgba(253, 224, 71, ${depthFade.toFixed(2)})`
                : isIndiaState
                  ? `rgba(167, 243, 208, ${depthFade.toFixed(2)})`
                  : `rgba(186, 230, 253, ${depthFade.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(item.x, item.y, isHovered ? 4 : isCity || isVillage ? 3.2 : 2.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = `${isHovered ? '700' : '600'} 10.5px system-ui, -apple-system, sans-serif`;
          const textW = ctx.measureText(label).width;
          const boxW = textW + 10;
          const boxH = 16;
          const bx = item.x - boxW / 2;
          const by = item.y - 21;

          ctx.fillStyle = isHovered
            ? 'rgba(8, 47, 73, 0.92)'
            : isCity
              ? `rgba(8, 51, 68, ${(0.84 * depthFade).toFixed(2)})`
              : isVillage
                ? `rgba(66, 32, 6, ${(0.84 * depthFade).toFixed(2)})`
                : `rgba(6, 12, 32, ${(0.76 * depthFade).toFixed(2)})`;
          ctx.strokeStyle = isHovered
            ? 'rgba(56, 189, 248, 0.85)'
            : isCity
              ? 'rgba(34, 211, 238, 0.45)'
              : isVillage
                ? 'rgba(250, 204, 21, 0.45)'
                : 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isHovered
            ? '#ffffff'
            : isCity
              ? `rgba(207, 250, 254, ${depthFade.toFixed(2)})`
              : isVillage
                ? `rgba(254, 249, 195, ${depthFade.toFixed(2)})`
                : isIndiaState
                  ? `rgba(220, 252, 231, ${depthFade.toFixed(2)})`
                  : `rgba(226, 232, 240, ${depthFade.toFixed(2)})`;
          ctx.fillText(label, item.x, by + boxH / 2 + 0.5);
        }
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      threeCtrl?.dispose();
      threeCtrlRef.current = null;
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    autoSpinPausedUntilRef.current = Date.now() + 14000;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragRef.current.active = false;
    } else if (activePointersRef.current.size === 1) {
      pinchDistRef.current = null;
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        movedPx: 0,
      };
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom (supports full deep-space zoom-out down to 0.45x)
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current && pinchDistRef.current > 8) {
        const rawScale = dist / pinchDistRef.current;
        const clampedScale = Math.max(0.72, Math.min(1.38, rawScale));
        setZoomSmooth(targetViewRef.current.zoom * clampedScale);
        autoSpinPausedUntilRef.current = Date.now() + 16000;
      }
      pinchDistRef.current = dist;
      return;
    }

    const canvas = canvasRef.current;
    if (canvas && !dragRef.current.active) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hovered = hitTestLocation(px, py, projectedLocationsRef.current, 28);
      hoveredIdRef.current = hovered?.id ?? null;
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
    }

    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;

    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    dragRef.current.movedPx += Math.hypot(dx, dy);

    if (currentViewRef.current.zoom >= SATELLITE_ZOOM_THRESHOLD) {
      const next = panMercatorLatLng(
        targetViewRef.current.lat,
        targetViewRef.current.lng,
        dx,
        dy,
        currentViewRef.current.zoom
      );
      targetViewRef.current.lat = next.lat;
      targetViewRef.current.lng = next.lng;
    } else {
      const sensitivity = 0.3 / Math.max(0.58, currentViewRef.current.zoom);
      targetViewRef.current.lng = normalizeLongitude(
        targetViewRef.current.lng - dx * sensitivity
      );
      targetViewRef.current.lat = clampLatitude(
        targetViewRef.current.lat + dy * sensitivity
      );
    }
    autoSpinPausedUntilRef.current = Date.now() + 14000;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }

    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) {
      return;
    }
    const totalMoved = dragRef.current.movedPx;
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    // Treat short click/tap (<= 7px drag) as tapping a place name to toggle its Green Mark
    if (totalMoved <= 7 && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = hitTestLocation(px, py, projectedLocationsRef.current, 32);
      if (hit) {
        onToggleMark(hit.id);
        setSelectedDetailsLocation(hit);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 1 : -1, 0.16);
  };

  const handleOpenFixPlaces = (loc?: GlobeLocation) => {
    if (loc) {
      if (loc.kind === 'indian-city' || loc.kind === 'indian-village') {
        setPlacesTab('cities');
        setSelectedStateId(loc.parentStateId ?? 'all');
      } else if (loc.kind === 'indian-state' || loc.kind === 'indian-ut') {
        setPlacesTab('states');
      } else {
        setPlacesTab('countries');
      }
    } else {
      setPlacesTab('states');
    }
    setPlacesOpen(true);
  };

  const handleDrillIntoState = (st: GlobeLocation) => {
    setSelectedStateId(st.id);
    setPlacesTab('cities');
    setSearchQuery('');
    focusLocation(st, 4.8);
  };

  const handleFixOnlyLocation = (loc: GlobeLocation) => {
    // Replaces previous marks cleanly with the fixed State/City or toggles if already sole mark
    if (markedLocationIds.length === 1 && markedLocationIds[0] === loc.id) {
      return;
    }
    onClearMarks();
    onToggleMark(loc.id);
    focusLocation(loc);
  };

  return (
    <div
      data-testid="voice-orb-stage"
      data-orb-state={orbState}
      data-marked-count={markedObjects.length}
      data-satellite-active={viewMode === 'satellite' ? 'true' : 'false'}
      data-tile-loaded-count={loadedTileCount}
      data-earth-renderer={earthRendererKind}
      data-earth-satellite-surface={satSurfaceReady ? 'true' : 'false'}
      className="relative w-full overflow-hidden rounded-3xl border border-white/15 bg-[#030612] shadow-2xl"
    >
      <div className="relative w-full aspect-[4/3] min-h-[380px] sm:min-h-[430px] max-h-[500px]">
        <div
          ref={webglMountRef}
          data-testid="earth-webgl-mount"
          className="absolute inset-0 z-0 pointer-events-none"
        />
        <canvas
          ref={canvasRef}
          data-testid="earth-globe-canvas"
          aria-label="Interactive 3D Earth Globe and high-resolution satellite map"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative z-[1] h-full w-full block touch-none select-none cursor-grab active:cursor-grabbing"
        />

        {/* Search bar, Full Out button, and Orbital Relay cards removed per user request */}

        {/* Top-right Zoom & Places Controls */}
        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 flex items-center gap-1">
          <button
            type="button"
            data-testid="globe-zoom-out"
            aria-label="Zoom out globe"
            onClick={() => adjustZoom(-1, 0.25)}
            className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900 cursor-pointer"
          >
            <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
          <span
            data-testid="globe-zoom-readout"
            className="hidden sm:inline-block min-w-[42px] text-center rounded-lg border border-white/10 bg-slate-950/90 px-1.5 py-1 text-[10px] font-mono tabular-nums text-cyan-200"
          >
            {zoomLabel}
          </span>
          <button
            type="button"
            data-testid="globe-zoom-in"
            aria-label="Zoom in globe"
            onClick={() => adjustZoom(1, 0.34)}
            className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-white/15 bg-slate-950/90 text-slate-200 hover:bg-slate-900 cursor-pointer"
          >
            <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            type="button"
            data-testid="globe-places-toggle"
            onClick={() => setPlacesOpen((o) => !o)}
            className={`min-h-[28px] sm:min-h-[32px] inline-flex items-center gap-1 rounded-xl border px-2 sm:px-2.5 text-[10.5px] sm:text-[11px] font-semibold transition-colors cursor-pointer ml-0.5 ${
              placesOpen
                ? 'border-emerald-400 bg-emerald-900/95 text-white'
                : 'border-white/15 bg-slate-950/90 text-slate-100 hover:bg-slate-900'
            }`}
          >
            <Search className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            Places
          </button>
        </div>

        {/* Navigation D-Pad & zoom slider removed per user selection */}

        {/* 2027 Full Location Details Card (Desktop Overlay Bottom-Left; Mobile docks cleanly below globe) */}
        {selectedDetailsLocation && !placesOpen && (
          <div
            data-testid="location-details-card"
            className="hidden sm:block absolute left-2.5 bottom-14 z-20 w-[236px] rounded-2xl border border-cyan-400/45 bg-slate-950/92 p-2.5 text-white shadow-2xl backdrop-blur-lg"
          >
            {(() => {
              const loc = selectedDetailsLocation;
              const rt = formatRightTime(loc.timeZone, nowMs);
              const isMarked = markedLocationIds.includes(loc.id);
              const kindText = getLocationKindLabel(loc.kind, language);
              return (
                <>
                  <div className="flex items-start justify-between gap-1.5 mb-1.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base leading-none shrink-0">
                          {loc.flagEmoji ?? (loc.kind === 'country' ? '🌐' : '📍')}
                        </span>
                        <h3 className="truncate text-[12.5px] font-bold text-white leading-tight">
                          {getLocalizedLabel(loc, language)}
                        </h3>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9.5px]">
                        <span className={`rounded border px-1 py-0.5 font-bold uppercase ${getBadgeStyleForKind(loc.kind)}`}>
                          {kindText}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/20 px-1 py-0.5 font-semibold text-cyan-200 border border-cyan-400/30">
                          <Sparkles className="h-2.5 w-2.5" />
                          2027
                        </span>
                        {language !== 'en' && (
                          <span className="text-slate-400 truncate max-w-[100px]">{loc.name}</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Close location details"
                      onClick={() => setSelectedDetailsLocation(null)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[10px] mb-2">
                    {loc.population2027 && (
                      <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                          {language === 'bn' ? 'জনসংখ্যা ২০২৭' : '2027 Pop.'}
                        </div>
                        <div className="font-semibold text-emerald-200 truncate">
                          {loc.population2027}
                        </div>
                      </div>
                    )}
                    {loc.capital && (
                      <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                          {language === 'bn' ? 'রাজধানী' : 'Capital'}
                        </div>
                        <div className="font-semibold text-white truncate" title={loc.capital}>
                          {loc.capital}
                        </div>
                      </div>
                    )}
                    {loc.continent && (
                      <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                          {language === 'bn' ? 'মহাদেশ' : 'Continent'}
                        </div>
                        <div className="font-semibold text-cyan-200 truncate">
                          {loc.continent}
                        </div>
                      </div>
                    )}
                    <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                      <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                        {language === 'bn' ? 'লাইভ সময়' : 'Live Time'}
                      </div>
                      <div className="font-mono font-semibold text-cyan-200 tabular-nums truncate">
                        {rt.timeWithSeconds}
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                      <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                        {language === 'bn' ? 'অবস্থান (Lat/Lng)' : 'Coordinates'}
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-200 tabular-nums">
                        {loc.lat.toFixed(2)}°, {loc.lng.toFixed(2)}°
                      </div>
                    </div>
                    {loc.parentStateName && (
                      <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1">
                        <div className="text-[8.5px] uppercase tracking-wider text-slate-400">
                          {language === 'bn' ? 'রাজ্য' : 'State'}
                        </div>
                        <div className="font-semibold text-emerald-200 truncate">
                          {loc.parentStateName}
                        </div>
                      </div>
                    )}
                  </div>

                  {distanceInfo && (
                    <div className="mb-2 flex items-center justify-between rounded-lg border border-amber-400/35 bg-amber-950/50 px-2 py-1 text-[10px]">
                      <span className="inline-flex items-center gap-1 text-amber-200 truncate">
                        <Navigation className="h-2.5 w-2.5 shrink-0" />
                        {language === 'bn' ? `${distanceInfo.anchorName} থেকে` : `From ${distanceInfo.anchorName}`}
                      </span>
                      <span className="font-mono font-bold text-amber-100 shrink-0">
                        {distanceInfo.formatted}
                      </span>
                    </div>
                  )}

                  {(loc.totalCitiesCount !== undefined || loc.totalVillagesCount !== undefined) && (
                    <div className="mb-2 rounded-lg border border-emerald-400/30 bg-emerald-950/45 px-2 py-1 text-[9.5px] text-emerald-100 tabular-nums">
                      {language === 'bn' ? (
                        <>
                          {loc.totalCitiesCount?.toLocaleString('en-US')} শহর ·{' '}
                          {loc.totalVillagesCount?.toLocaleString('en-US')} গ্রাম
                          {loc.totalTownAreasCount ? ` · ${loc.totalTownAreasCount} টাউন` : ''}
                        </>
                      ) : (
                        <>
                          {loc.totalCitiesCount?.toLocaleString('en-US')} Cities ·{' '}
                          {loc.totalVillagesCount?.toLocaleString('en-US')} Villages
                          {loc.totalTownAreasCount ? ` · ${loc.totalTownAreasCount} Towns` : ''}
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="details-card-mark-toggle"
                      onClick={() => onToggleMark(loc.id)}
                      className={`flex-1 rounded-xl border px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        isMarked
                          ? 'border-emerald-400 bg-emerald-600/35 text-emerald-100'
                          : 'border-emerald-400/50 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-800/60'
                      }`}
                    >
                      {isMarked
                        ? language === 'bn' ? '✓ গ্রিন মার্কড' : '✓ Marked'
                        : language === 'bn' ? 'গ্রিন মার্ক' : 'Mark Green'}
                    </button>
                    <button
                      type="button"
                      data-testid="details-card-satellite"
                      onClick={() => focusSatellite(loc)}
                      className="rounded-xl border border-amber-400/50 bg-amber-950/70 px-2 py-1 text-[10.5px] font-semibold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
                    >
                      Sat
                    </button>
                    <button
                      type="button"
                      data-testid="details-card-speak-button"
                      aria-label="Speak location name and details"
                      title={language === 'bn' ? 'নাম বলুন' : 'Speak name'}
                      onClick={() => speakLocationAloud(loc, true)}
                      className="rounded-xl border border-cyan-400/50 bg-cyan-950/70 p-1 text-cyan-200 hover:bg-cyan-900/80 hover:text-white cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Center on location"
                      onClick={() => focusLocation(loc)}
                      className="rounded-xl border border-white/15 bg-white/10 p-1 text-slate-200 hover:bg-white/20 cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Bottom Green Mark + Live Right Time + Counts Strip */}
        <div className="pointer-events-none absolute inset-x-2.5 sm:inset-x-3 bottom-2.5 z-10 flex flex-col gap-1.5">
          {markedObjects.length > 0 ? (
            <div
              data-testid="active-green-marks"
              className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full"
            >
              {markedObjects.map((loc) => {
                const rt = formatRightTime(loc.timeZone, nowMs);
                const kindText = getLocationKindLabel(loc.kind, language);
                const parentObj = loc.parentStateId
                  ? locationById.get(loc.parentStateId)
                  : undefined;
                const hasOwnCounts =
                  loc.totalCitiesCount !== undefined &&
                  loc.totalVillagesCount !== undefined;
                const citiesCount = hasOwnCounts
                  ? loc.totalCitiesCount
                  : parentObj?.totalCitiesCount;
                const villagesCount = hasOwnCounts
                  ? loc.totalVillagesCount
                  : parentObj?.totalVillagesCount;

                let countsLabel: string | null = null;
                if (
                  hasOwnCounts &&
                  loc.totalTownAreasCount !== undefined &&
                  loc.grandTotalSettlements !== undefined
                ) {
                  countsLabel =
                    language === 'bn'
                      ? `${villagesCount?.toLocaleString('en-US')} গ্রাম · ${citiesCount} শহর · ${loc.totalTownAreasCount} টাউন · মোট ${loc.grandTotalSettlements.toLocaleString('en-US')}`
                      : `${villagesCount?.toLocaleString('en-US')} Villages · ${citiesCount} Cities · ${loc.totalTownAreasCount} Town Areas · Total ${loc.grandTotalSettlements.toLocaleString('en-US')}`;
                } else if (citiesCount !== undefined && villagesCount !== undefined) {
                  countsLabel =
                    language === 'bn'
                      ? `${citiesCount.toLocaleString('en-US')} শহর · ${villagesCount.toLocaleString('en-US')} গ্রাম`
                      : `${citiesCount.toLocaleString('en-US')} Cities · ${villagesCount.toLocaleString('en-US')} Villages`;
                }

                return (
                  <div
                    key={loc.id}
                    data-testid={`green-mark-chip-${loc.id}`}
                    className="relative inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-400/70 bg-emerald-950/95 pl-2 sm:pl-2.5 pr-7 py-1 text-[10.5px] sm:text-[11px] text-emerald-100 shadow-[0_0_16px_rgba(34,197,94,0.35)] max-w-full"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-bold text-emerald-200 shrink-0">
                      {kindText}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        focusLocation(loc);
                        setSelectedDetailsLocation(loc);
                      }}
                      className="font-semibold text-white hover:underline cursor-pointer max-sm:truncate max-sm:max-w-[132px] sm:whitespace-nowrap shrink-0"
                    >
                      {getLocalizedLabel(loc, language)}
                      {loc.parentStateName && language === 'en'
                        ? `, ${loc.parentStateName}`
                        : ''}
                    </button>
                    <span
                      data-testid={`green-mark-time-${loc.id}`}
                      className="inline-flex items-center gap-1 rounded bg-slate-950/80 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] tabular-nums text-cyan-200 shrink-0"
                    >
                      <Clock className="h-2.5 w-2.5 text-cyan-300" />
                      {rt.timeWithSeconds} {rt.tzName}
                    </span>
                    {countsLabel && (
                      <span className="hidden md:inline text-[10px] text-emerald-200/90 tabular-nums shrink-0">
                        {countsLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove Green Mark from ${loc.name}`}
                      onClick={() => onToggleMark(loc.id)}
                      className="absolute top-1/2 -translate-y-1/2 right-1.5 rounded p-0.5 text-emerald-300 hover:bg-emerald-800/70 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                data-testid="fix-places-button"
                onClick={() => handleOpenFixPlaces(markedObjects[0])}
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-slate-900 cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                {language === 'bn' ? 'রাজ্য/শহর ঠিক করুন' : 'Fix State/City'}
              </button>
              {markedObjects.length > 1 && (
                <button
                  type="button"
                  data-testid="clear-green-marks"
                  onClick={onClearMarks}
                  className="rounded-xl border border-white/15 bg-slate-950/90 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
          ) : (
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                data-testid="india-live-clock-strip"
                onClick={() => handleOpenFixPlaces()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/90 px-2.5 py-1 text-[11px] text-cyan-100 hover:border-emerald-400/50 cursor-pointer"
              >
                <Clock className="h-3 w-3 text-cyan-300" />
                <span className="font-mono tabular-nums">
                  {indiaTimeInfo.timeWithSeconds} {indiaTimeInfo.tzName}
                </span>
                <span className="hidden sm:inline text-slate-400">·</span>
                <span className="hidden sm:inline text-emerald-300 font-medium">
                  {INDIA_OFFICIAL_COUNTS.states} States ·{' '}
                  {INDIA_OFFICIAL_COUNTS.unionTerritories} UTs ·{' '}
                  {INDIA_OFFICIAL_COUNTS.totalCitiesAndTowns.toLocaleString('en-US')} Cities
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Searchable India States, Cities, Villages & Countries Drawer */}
        {placesOpen && (
          <div
            data-testid="globe-places-drawer"
            className="absolute inset-x-3 top-12 bottom-3 z-20 flex flex-col rounded-2xl border border-white/15 bg-slate-950/96 p-3 shadow-2xl"
          >
            {/* Authoritative India Census Totals & Live Right Time Bar */}
            <div
              data-testid="india-census-summary"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/50 px-2.5 py-1.5 text-[11px]"
            >
              <div className="text-emerald-100 font-medium">
                {language === 'bn' ? (
                  <>
                    ভারত: <span className="font-bold text-white">২৮ রাজ্য</span> ·{' '}
                    <span className="font-bold text-white">৮ কেন্দ্রশাসিত অঞ্চল</span> ·{' '}
                    <span className="font-bold text-cyan-200">৭,৯৩৫ শহর</span> ·{' '}
                    <span className="font-bold text-amber-200">৬,৪০,৯৩০ গ্রাম</span>
                  </>
                ) : (
                  <>
                    India: <span className="font-bold text-white">28 States</span> ·{' '}
                    <span className="font-bold text-white">8 UTs</span> ·{' '}
                    <span className="font-bold text-cyan-200">7,935 Cities</span> ·{' '}
                    <span className="font-bold text-amber-200">640,930 Villages</span>
                  </>
                )}
              </div>
              <div className="inline-flex items-center gap-1 font-mono text-[10.5px] tabular-nums text-cyan-200">
                <Clock className="h-3 w-3 text-cyan-300" />
                <span>
                  {indiaTimeInfo.timeWithSeconds} {indiaTimeInfo.tzName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                data-testid="globe-places-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'রাজ্য, শহর, গ্রাম বা দেশের নাম খুঁজুন...'
                    : 'Search India states, cities, villages or countries...'
                }
                className="flex-1 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close places list"
                onClick={() => setPlacesOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {(
                [
                  {
                    id: 'states',
                    label: language === 'bn' ? 'রাজ্য (৩৬)' : 'States & UTs (36)',
                  },
                  {
                    id: 'cities',
                    label: language === 'bn' ? 'শহর ও গ্রাম' : 'Cities & Villages',
                  },
                  {
                    id: 'countries',
                    label: language === 'bn' ? 'দেশ' : 'Countries',
                  },
                  {
                    id: 'all',
                    label: language === 'bn' ? 'সবগুলো' : 'All',
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`places-tab-${tab.id}`}
                  onClick={() => setPlacesTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    placesTab === tab.id
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                      : 'text-slate-300 border border-white/10 hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* State Filter & Quick State-Fix Bar inside Cities & Villages tab */}
            {placesTab === 'cities' && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-2.5 py-1.5">
                <select
                  data-testid="state-filter-select"
                  value={selectedStateId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedStateId(nextId);
                    if (nextId !== 'all') {
                      const st = locationById.get(nextId);
                      if (st) focusLocation(st, 4.8);
                    }
                  }}
                  aria-label="Filter cities and villages by Indian state"
                  className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="all">
                    {language === 'bn'
                      ? 'সব রাজ্য ও কেন্দ্রশাসিত অঞ্চল'
                      : 'All 36 States & UTs'}
                  </option>
                  {indiaStatesAndUTs.map((st) => (
                    <option key={st.id} value={st.id}>
                      {language === 'bn'
                        ? `${st.bengaliName} (${st.name})`
                        : st.name}
                    </option>
                  ))}
                </select>

                {selectedStateObj && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="text-cyan-200 font-medium tabular-nums">
                      {language === 'bn'
                        ? `${(selectedStateObj.totalCitiesCount ?? 0).toLocaleString('en-US')} শহর · ${(selectedStateObj.totalVillagesCount ?? 0).toLocaleString('en-US')} গ্রাম`
                        : `${(selectedStateObj.totalCitiesCount ?? 0).toLocaleString('en-US')} Cities · ${(selectedStateObj.totalVillagesCount ?? 0).toLocaleString('en-US')} Villages`}
                    </span>
                    <button
                      type="button"
                      data-testid="fix-mark-selected-state"
                      onClick={() => handleFixOnlyLocation(selectedStateObj)}
                      className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      {language === 'bn' ? 'এই রাজ্যে গ্রিন মার্ক ঠিক করুন' : 'Fix Mark to State'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 content-start gap-1.5 pr-1">
              {filteredDirectory.map((loc) => {
                const isMarked = markedLocationIds.includes(loc.id);
                const rt = formatRightTime(loc.timeZone, nowMs);
                const kindLabel = getLocationKindLabel(loc.kind, language);
                const isState =
                  loc.kind === 'indian-state' || loc.kind === 'indian-ut';

                return (
                  <div
                    key={loc.id}
                    data-testid={`place-item-${loc.id}`}
                    className={`flex flex-col justify-between gap-1.5 rounded-xl border p-2 text-left text-[11px] transition-colors ${
                      isMarked
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleMark(loc.id);
                          focusLocation(loc);
                        }}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-1 mb-0.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${getBadgeStyleForKind(loc.kind)}`}
                          >
                            {kindLabel}
                          </span>
                          <span className="font-mono text-[10px] tabular-nums text-cyan-200">
                            {rt.timeShort} {rt.tzName}
                          </span>
                        </div>
                        <div className="font-semibold text-[11.5px] leading-snug text-white">
                          {language === 'bn'
                            ? `${loc.bengaliName} (${loc.name})`
                            : language === 'hi'
                              ? `${loc.hindiName} (${loc.name})`
                              : loc.name}
                        </div>
                        {loc.parentStateName && (
                          <div className="text-[10px] text-slate-400">
                            {loc.parentStateName}, India
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={`Toggle Green Mark for ${loc.name}`}
                        onClick={() => {
                          onToggleMark(loc.id);
                          focusLocation(loc);
                        }}
                        className={`mt-1 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center cursor-pointer ${
                          isMarked
                            ? 'border-emerald-300 bg-emerald-400 shadow-[0_0_8px_#4ade80]'
                            : 'border-slate-500 hover:border-emerald-400'
                        }`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-white/10">
                      {isState &&
                      loc.totalCitiesCount !== undefined &&
                      loc.totalVillagesCount !== undefined ? (
                        <>
                          <span className="text-[10px] text-slate-300 tabular-nums">
                            {language === 'bn'
                              ? `${loc.totalCitiesCount.toLocaleString('en-US')} শহর · ${loc.totalVillagesCount.toLocaleString('en-US')} গ্রাম`
                              : `${loc.totalCitiesCount.toLocaleString('en-US')} Cities · ${loc.totalVillagesCount.toLocaleString('en-US')} Villages`}
                          </span>
                          <button
                            type="button"
                            data-testid={`drill-state-${loc.id}`}
                            onClick={() => handleDrillIntoState(loc)}
                            className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                          >
                            {language === 'bn' ? 'শহর ও গ্রাম →' : 'Cities →'}
                          </button>
                        </>
                      ) : loc.totalTownAreasCount !== undefined &&
                        loc.grandTotalSettlements !== undefined ? (
                        <>
                          <span className="text-[10px] text-emerald-200 tabular-nums">
                            {language === 'bn'
                              ? `${loc.totalVillagesCount?.toLocaleString('en-US')} গ্রাম · ${loc.totalCitiesCount} শহর · ${loc.totalTownAreasCount} টাউন · মোট ${loc.grandTotalSettlements.toLocaleString('en-US')}`
                              : `${loc.totalVillagesCount?.toLocaleString('en-US')} Villages · ${loc.totalCitiesCount} Cities · ${loc.totalTownAreasCount} Town Areas · Total ${loc.grandTotalSettlements.toLocaleString('en-US')}`}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              data-testid={`sat-zoom-${loc.id}`}
                              onClick={() => {
                                if (!isMarked) onToggleMark(loc.id);
                                focusSatellite(loc);
                                setPlacesOpen(false);
                              }}
                              className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                            >
                              {language === 'bn' ? 'বাড়িঘর (Sat)' : 'Satellite'}
                            </button>
                            <button
                              type="button"
                              data-testid={`fix-only-${loc.id}`}
                              onClick={() => handleFixOnlyLocation(loc)}
                              className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 cursor-pointer"
                            >
                              {language === 'bn' ? 'ঠিক করুন' : 'Set Only'}
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                            {rt.timeWithSeconds}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              data-testid={`sat-zoom-${loc.id}`}
                              onClick={() => {
                                if (!isMarked) onToggleMark(loc.id);
                                focusSatellite(loc);
                                setPlacesOpen(false);
                              }}
                              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                            >
                              {language === 'bn' ? 'স্যাটেলাইট' : 'Satellite'}
                            </button>
                            <button
                              type="button"
                              data-testid={`fix-only-${loc.id}`}
                              onClick={() => handleFixOnlyLocation(loc)}
                              className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 cursor-pointer"
                            >
                              {language === 'bn' ? 'ঠিক করুন' : 'Set Only'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Docked 2027 Full Location Details Card (zero overlap with globe, D-Pad, or Green Mark chips) */}
      {selectedDetailsLocation && !placesOpen && (
        <div
          data-testid="location-details-card-mobile"
          className="sm:hidden border-t border-cyan-400/35 bg-slate-950/96 p-3 text-white"
        >
          {(() => {
            const loc = selectedDetailsLocation;
            const rt = formatRightTime(loc.timeZone, nowMs);
            const isMarked = markedLocationIds.includes(loc.id);
            const kindText = getLocationKindLabel(loc.kind, language);
            return (
              <>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg leading-none shrink-0">
                        {loc.flagEmoji ?? (loc.kind === 'country' ? '🌐' : '📍')}
                      </span>
                      <h3 className="truncate text-sm font-bold text-white leading-tight">
                        {getLocalizedLabel(loc, language)}
                      </h3>
                      <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${getBadgeStyleForKind(loc.kind)}`}>
                        {kindText}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200 border border-cyan-400/30">
                        2027
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close location details"
                    onClick={() => setSelectedDetailsLocation(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10.5px] mb-2">
                  {loc.population2027 && (
                    <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {language === 'bn' ? 'জনসংখ্যা ২০২৭' : '2027 Pop.'}
                      </div>
                      <div className="font-semibold text-emerald-200 truncate">
                        {loc.population2027}
                      </div>
                    </div>
                  )}
                  {loc.capital && (
                    <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {language === 'bn' ? 'রাজধানী' : 'Capital'}
                      </div>
                      <div className="font-semibold text-white truncate">
                        {loc.capital}
                      </div>
                    </div>
                  )}
                  {loc.continent && (
                    <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {language === 'bn' ? 'মহাদেশ' : 'Continent'}
                      </div>
                      <div className="font-semibold text-cyan-200 truncate">
                        {loc.continent}
                      </div>
                    </div>
                  )}
                  <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
                    <div className="text-[9px] uppercase text-slate-400">
                      {language === 'bn' ? 'লাইভ সময়' : 'Live Time'}
                    </div>
                    <div className="font-mono font-semibold text-cyan-200 tabular-nums">
                      {rt.timeWithSeconds}
                    </div>
                  </div>
                </div>

                {distanceInfo && (
                  <div className="mb-2 flex items-center justify-between rounded-lg border border-amber-400/35 bg-amber-950/50 px-2.5 py-1 text-[10.5px]">
                    <span className="inline-flex items-center gap-1 text-amber-200 truncate">
                      <Navigation className="h-3 w-3 shrink-0" />
                      {language === 'bn' ? `${distanceInfo.anchorName} থেকে` : `From ${distanceInfo.anchorName}`}
                    </span>
                    <span className="font-mono font-bold text-amber-100 shrink-0">
                      {distanceInfo.formatted}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleMark(loc.id)}
                    className={`flex-1 rounded-xl border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      isMarked
                        ? 'border-emerald-400 bg-emerald-600/35 text-emerald-100'
                        : 'border-emerald-400/50 bg-emerald-950/70 text-emerald-200'
                    }`}
                  >
                    {isMarked
                      ? language === 'bn' ? '✓ গ্রিন মার্কড' : '✓ Marked'
                      : language === 'bn' ? 'গ্রিন মার্ক' : 'Mark Green'}
                  </button>
                  <button
                    type="button"
                    data-testid="details-card-speak-button-mobile"
                    aria-label="Speak location name and details"
                    onClick={() => speakLocationAloud(loc, true)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-400/50 bg-cyan-950/70 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {language === 'bn' ? 'বলুন' : 'Speak'}
                  </button>
                  <button
                    type="button"
                    onClick={() => focusSatellite(loc)}
                    className="rounded-xl border border-amber-400/50 bg-amber-950/70 px-3 py-1.5 text-[11px] font-semibold text-amber-200 cursor-pointer"
                  >
                    {language === 'bn' ? 'স্যাটেলাইট' : 'Satellite'}
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
};

export const EarthGlobeCanvas = React.memo(EarthGlobeCanvasComponent, (prev, next) => {
  if (
    prev.markedLocationIds !== next.markedLocationIds ||
    prev.language !== next.language ||
    prev.orbState !== next.orbState ||
    prev.onToggleMark !== next.onToggleMark ||
    prev.onClearMarks !== next.onClearMarks ||
    prev.onSpeakText !== next.onSpeakText ||
    prev.externalGlobeCommand !== next.externalGlobeCommand ||
    prev.onExternalCommandHandled !== next.onExternalCommandHandled
  ) {
    return false;
  }
  return Math.abs(prev.amplitude - next.amplitude) < 0.2;
});

