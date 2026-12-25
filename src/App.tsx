import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings as SettingsIcon,
  Flashlight,
  Menu,
  ArrowLeft,
  Home,
} from 'lucide-react';
import type {
  AppScreen,
  AppSettings,
  AssistantLanguage,
  ChatMessage,
  CustomAiAgent,
  DeviceStatus,
  FemaleStudioVoice,
  GroundingSource,
  YouTubePlayerState,
  YouTubeTrack,
} from './types/assistant';
import type { OrbState, OrbThemeConfig } from './utils/voiceOrbLogic';
import {
  BUILTIN_ORB_THEMES,
  smoothAmplitude,
} from './utils/voiceOrbLogic';
import { DEFAULT_SETTINGS, DEFAULT_YOUTUBE_QUEUE } from './data/catalog';
import {
  buildSystemInstruction,
  clampVolume,
  computeSpeakerGate,
  detectWakeWord,
  extractMemoryCandidate,
  getLanguageConfig,
  parseVoiceIntent,
  resolveSelectedVoice,
  sanitizeTextForSpeech,
} from './utils/assistantLogic';
import type { LiveVoiceStatus } from './utils/liveAudio';
import {
  base64ToAudioBlobUrl,
  buildLiveWsUrl,
  calculateRmsAmplitude,
  downsampleFloat32,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
  selectLiveVoiceName,
} from './utils/liveAudio';
import { toggleMarkedLocation } from './utils/earthGlobeLogic';
import {
  createMemoryEntry,
  extractImplicitMemoryFact,
  extractQueryDateKeys,
  formatInvisibleMemoryPromptBlock,
  retrieveRelevantMemories,
  type InvisibleMemoryEntry,
  type InvisibleMemoryRole,
} from './utils/invisibleMemoryLogic';
import {
  appendInvisibleMemory,
  migrateLegacyStorageToInvisibleDb,
} from './utils/invisibleMemoryStore';
import {
  getCharacterVoiceConfig,
} from './voice_universe';
import { resolveNonCharacterVoiceTuning } from './utils/unifiedVoices';
import {
  NavigationDrawer,
  findAZVoiceById,
  popScreenHistory,
  pushScreenHistory,
} from './az_voices';
import type { ExternalGlobeCommand } from './components/EarthGlobeCanvas';
import { HomeHub } from './components/HomeHub';
import { VoiceOrbStudio } from './components/VoiceOrbStudio';
import { ChatPanel } from './components/ChatPanel';
import { VisionPanel } from './components/VisionPanel';
import { YouTubePanel } from './components/YouTubePanel';
import { HiddenYouTubeDock } from './components/HiddenYouTubeDock';
import { DeviceControlPanel } from './components/DeviceControlPanel';
import { ToolsPanel } from './components/ToolsPanel';
import { PremiumPanel } from './components/PremiumPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { FemaleProfilesModal } from './components/FemaleProfilesModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { InstallAppsCenter } from '../install_apps';
import {
  detectBrowserLiveLocation,
  formatWeatherContextBlock,
  isNewsOrLiveUpdateQueryText,
  isWeatherQueryText,
  type LiveLocationSnapshot,
  type LiveWeatherReport,
} from './utils/liveContext';
import {
  buildYouTubeThumbnail,
  loadSavedYouTubeFavorites,
  loadYouTubeSearchHistory,
  parseYouTubeUrlOrId,
  saveYouTubeFavorites,
  saveYouTubeSearchHistory,
} from './utils/youtubeControl';
import { CustomAiBuilderPanel } from './components/CustomAiBuilderPanel';
import type { StudioPromptSubmission } from './components/StudioPromptBox';
import {
  buildCustomAiSystemInstruction,
  decodeCustomAiToken,
  loadSavedCustomAis,
  saveCustomAis,
} from './utils/customAiBuilder';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STORAGE_KEYS = {
  settings: 'wm_pro_max_settings_v1',
  messages: 'wm_pro_max_messages_v1',
  orbTheme: 'wm_pro_max_orb_theme_v1',
  savedOrbThemes: 'wm_pro_max_saved_orb_themes_v1',
  markedLocations: 'wm_pro_max_marked_locations_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [screenHistory, setScreenHistory] = useState<AppScreen[]>([]);
  const [isNavMenuOpen, setIsNavMenuOpen] = useState(false);

  const navigateToScreen = useCallback((next: AppScreen) => {
    setScreen((prev) => {
      if (prev === next) return prev;
      setScreenHistory((h) => pushScreenHistory(h, prev, next));
      return next;
    });
  }, []);

  const handleGoBack = useCallback(() => {
    setScreenHistory((h) => {
      const res = popScreenHistory(h, 'home');
      setScreen(res.target);
      return res.remaining;
    });
  }, []);

  const [settings, setSettings] = useState<AppSettings>(() =>
    loadFromStorage<AppSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadFromStorage<ChatMessage[]>(STORAGE_KEYS.messages, [])
  );
  const [orbTheme, setOrbTheme] = useState<OrbThemeConfig>(() =>
    loadFromStorage<OrbThemeConfig>(STORAGE_KEYS.orbTheme, BUILTIN_ORB_THEMES[0])
  );
  const [savedOrbThemes, setSavedOrbThemes] = useState<OrbThemeConfig[]>(() =>
    loadFromStorage<OrbThemeConfig[]>(STORAGE_KEYS.savedOrbThemes, [])
  );
  const [markedLocationIds, setMarkedLocationIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(STORAGE_KEYS.markedLocations, [])
  );
  const [customAis, setCustomAis] = useState<CustomAiAgent[]>(() => loadSavedCustomAis());
  const [activeCustomAiId, setActiveCustomAiId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('wm_active_custom_ai_id_v1');
    } catch {
      return null;
    }
  });
  const [initialStudioMode, setInitialStudioMode] = useState<'maker' | 'code' | 'agent'>('maker');
  const [pendingStudioPrompt, setPendingStudioPrompt] = useState<{
    id: number;
    submission: StudioPromptSubmission;
  } | null>(null);

  useEffect(() => {
    saveCustomAis(customAis);
  }, [customAis]);

  useEffect(() => {
    try {
      if (activeCustomAiId) {
        localStorage.setItem('wm_active_custom_ai_id_v1', activeCustomAiId);
      } else {
        localStorage.removeItem('wm_active_custom_ai_id_v1');
      }
    } catch {
      // ignore storage failure
    }
  }, [activeCustomAiId]);

  // Decode ?customAi=<token> launch link when opened from shared mobile app or custom APK WebView
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('customAi');
    if (!token) return;
    const decoded = decodeCustomAiToken(token);
    if (!decoded) return;
    setCustomAis((prev) => {
      const exists = prev.some((a) => a.name === decoded.name && a.systemPrompt === decoded.systemPrompt);
      return exists ? prev : [decoded, ...prev];
    });
    setActiveCustomAiId(decoded.id);
    setSettings((prev) => ({
      ...prev,
      language: decoded.language,
      femaleVoiceId: decoded.voiceId,
      model: decoded.model,
      thinkingLevel: decoded.thinkingLevel,
      webSearchEnabled: decoded.webSearchEnabled,
    }));
    setInitialStudioMode('agent');
    setScreen('ai-studio');
  }, []);

  const [orbState, setOrbState] = useState<OrbState>('IDLE');
  const [amplitude, setAmplitude] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakerGateActive, setSpeakerGateActive] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replySources, setReplySources] = useState<GroundingSource[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveVoiceStatus, setLiveVoiceStatus] = useState<LiveVoiceStatus>('idle');
  const [liveMicActive, setLiveMicActive] = useState(false);
  const [isProfilesModalOpen, setIsProfilesModalOpen] = useState(false);

  const [liveGeoLocation, setLiveGeoLocation] = useState<LiveLocationSnapshot | null>(null);

  const [youtube, setYoutube] = useState<YouTubePlayerState>(() => ({
    currentTrack: DEFAULT_YOUTUBE_QUEUE[0],
    isPlaying: false,
    volume: 75,
    isMuted: false,
    isFullscreen: false,
    isHidden: true,
    playbackRate: 1,
    isLooping: false,
    isShuffle: false,
    captionsEnabled: false,
    quality: 'default',
    activeCategory: 'trending',
    activeTab: 'player',
    sleepTimerEndsAt: null,
    currentTimeSec: 0,
    durationSec: 0,
    favorites: loadSavedYouTubeFavorites(),
    searchHistory: loadYouTubeSearchHistory(),
    queue: DEFAULT_YOUTUBE_QUEUE,
  }));

  useEffect(() => {
    saveYouTubeFavorites(youtube.favorites ?? []);
  }, [youtube.favorites]);

  useEffect(() => {
    saveYouTubeSearchHistory(youtube.searchHistory ?? []);
  }, [youtube.searchHistory]);

  const [device, setDevice] = useState<DeviceStatus>({
    brightness: 100,
    systemVolume: 85,
    flashlightOn: false,
    flashlightMode: 'off',
    batteryLevel: null,
    batteryCharging: null,
    batterySupported: false,
    storageUsedMb: null,
    storageQuotaMb: null,
    notificationPermission:
      typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
    micPermission: 'unknown',
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpeechEndedAtRef = useRef<number>(0);
  const isSpeakingRef = useRef<boolean>(false);
  const isListeningRef = useRef<boolean>(false);
  const continuousRef = useRef<boolean>(false);
  const torchStreamRef = useRef<MediaStream | null>(null);
  const speechEnvelopeTimerRef = useRef<number | null>(null);
  const speechEndTimerRef = useRef<number | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micMonitorRafRef = useRef<number>(0);

  // Gemini Live Voice bidirectional session refs
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveStatusRef = useRef<LiveVoiceStatus>('idle');
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveInputStreamRef = useRef<MediaStream | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveOutputCtxRef = useRef<AudioContext | null>(null);
  const liveGainNodeRef = useRef<GainNode | null>(null);
  const liveAnalyserRef = useRef<AnalyserNode | null>(null);
  const liveOutputRafRef = useRef<number>(0);
  const liveNextStartTimeRef = useRef<number>(0);
  const liveActiveSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveDrainTimerRef = useRef<number | null>(null);
  const currentBlobUrlRef = useRef<string | null>(null);
  const liveOutputTranscriptRef = useRef<string>('');
  const liveInputTranscriptRef = useRef<string>('');
  const speakerGuardRef = useRef<boolean>(settings.speakerGuardEnabled);
  const systemVolumeRef = useRef<number>(device.systemVolume);
  const markedLocationIdsRef = useRef<string[]>(markedLocationIds);
  const invisibleArchiveRef = useRef<InvisibleMemoryEntry[]>([]);
  const lastLiveMemoryPushAtRef = useRef<number>(0);
  const liveGeoLocationRef = useRef<LiveLocationSnapshot | null>(null);
  const liveWeatherBlockRef = useRef<string>('');
  const liveWeatherFetchedAtRef = useRef<number>(0);
  const mainYoutubeAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const duckOriginalVolRef = useRef<number | null>(null);

  // Auto-stop sleep timer automation for YouTube playback
  useEffect(() => {
    if (!youtube.sleepTimerEndsAt) return undefined;
    const msLeft = youtube.sleepTimerEndsAt - Date.now();
    if (msLeft <= 0) {
      setYoutube((p) => ({ ...p, isPlaying: false, sleepTimerEndsAt: null }));
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      setYoutube((p) => ({ ...p, isPlaying: false, sleepTimerEndsAt: null }));
    }, msLeft);
    return () => window.clearTimeout(timerId);
  }, [youtube.sleepTimerEndsAt]);

  // Voice auto-ducking: soften YouTube playback gently while the AI voice assistant speaks
  useEffect(() => {
    const duckEnabled = settings.youtubeAutoDuck !== false;
    if (duckEnabled && isSpeaking && youtube.isPlaying && !youtube.isMuted) {
      if (duckOriginalVolRef.current === null && youtube.volume > 18) {
        duckOriginalVolRef.current = youtube.volume;
        setYoutube((p) => ({ ...p, volume: 18 }));
      }
    } else if (!isSpeaking && duckOriginalVolRef.current !== null) {
      const restoreVol = duckOriginalVolRef.current;
      duckOriginalVolRef.current = null;
      setYoutube((p) => ({ ...p, volume: restoreVol }));
    }
  }, [isSpeaking, settings.youtubeAutoDuck, youtube.isMuted, youtube.isPlaying, youtube.volume]);

  // Auto-hide YouTube controls back to icon-only after configured idle delay on Player tab
  useEffect(() => {
    const autoHideSec = settings.youtubeAutoHideSec || 0;
    if (autoHideSec <= 0 || youtube.isHidden || youtube.activeTab !== 'player') {
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      setYoutube((p) => ({ ...p, isHidden: true }));
    }, autoHideSec * 1000);
    return () => window.clearTimeout(timerId);
  }, [
    settings.youtubeAutoHideSec,
    youtube.activeTab,
    youtube.currentTrack.id,
    youtube.isHidden,
    youtube.isPlaying,
    youtube.volume,
  ]);

  const refreshLiveLocationAndWeather = useCallback(
    async (forceRefresh = false): Promise<LiveLocationSnapshot | null> => {
      const now = Date.now();
      let loc = liveGeoLocationRef.current;
      if (!loc || forceRefresh || now - loc.updatedAt > 300_000) {
        const detected = await detectBrowserLiveLocation(settings.language);
        if (detected) {
          loc = detected;
          liveGeoLocationRef.current = detected;
          setLiveGeoLocation(detected);
        }
      }
      if (
        loc &&
        (!liveWeatherBlockRef.current ||
          forceRefresh ||
          now - liveWeatherFetchedAtRef.current > 300_000)
      ) {
        try {
          const res = await fetch(
            `/api/live-weather?lat=${encodeURIComponent(String(loc.lat))}&lng=${encodeURIComponent(
              String(loc.lng)
            )}&place=${encodeURIComponent(loc.label)}&tz=${encodeURIComponent(loc.timeZone)}`
          );
          if (res.ok) {
            const json = (await res.json()) as { report?: LiveWeatherReport };
            if (json.report) {
              liveWeatherBlockRef.current = formatWeatherContextBlock(json.report);
              liveWeatherFetchedAtRef.current = Date.now();
            }
          }
        } catch {
          // non-fatal weather fetch failure
        }
      }
      return loc;
    },
    [settings.language]
  );

  useEffect(() => {
    void refreshLiveLocationAndWeather(false);
  }, [refreshLiveLocationAndWeather]);

  // Silent load & one-time legacy migration into unlimited invisible IndexedDB memory
  useEffect(() => {
    let active = true;
    migrateLegacyStorageToInvisibleDb()
      .then((entries) => {
        if (active) {
          invisibleArchiveRef.current = entries;
        }
      })
      .catch(() => {
        // ignore storage initialization issues silently
      });
    return () => {
      active = false;
    };
  }, []);

  const recordInvisibleEntry = useCallback(
    (
      role: InvisibleMemoryRole,
      text: string,
      timestamp: number = Date.now(),
      language?: AssistantLanguage
    ) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const entry = createMemoryEntry(role, cleaned, timestamp, language);
      invisibleArchiveRef.current = [...invisibleArchiveRef.current, entry];
      void appendInvisibleMemory(entry);

      if (role === 'user') {
        const implicitFact = extractImplicitMemoryFact(cleaned);
        if (implicitFact) {
          const normalizedFact = implicitFact.toLowerCase();
          const alreadySaved = invisibleArchiveRef.current.some(
            (item) =>
              item.role === 'fact' && item.text.trim().toLowerCase() === normalizedFact
          );
          if (!alreadySaved) {
            const factEntry = createMemoryEntry('fact', implicitFact, timestamp, language);
            invisibleArchiveRef.current = [...invisibleArchiveRef.current, factEntry];
            void appendInvisibleMemory(factEntry);
          }
        }
      }
    },
    []
  );

  const buildInvisibleRecallBlock = useCallback((queryText: string) => {
    const nowMs = Date.now();
    const recall = retrieveRelevantMemories(invisibleArchiveRef.current, queryText, nowMs);
    return formatInvisibleMemoryPromptBlock(recall, nowMs);
  }, []);

  useEffect(() => {
    markedLocationIdsRef.current = markedLocationIds;
    try {
      localStorage.setItem(STORAGE_KEYS.markedLocations, JSON.stringify(markedLocationIds));
    } catch {
      // ignore storage quota errors
    }
  }, [markedLocationIds]);

  const [externalGlobeCommand, setExternalGlobeCommand] =
    useState<ExternalGlobeCommand | null>(null);

  const handleToggleMark = useCallback((locationId: string) => {
    setMarkedLocationIds((prev) => toggleMarkedLocation(prev, locationId));
  }, []);

  const handleClearMarks = useCallback(() => {
    setMarkedLocationIds([]);
  }, []);

  const handleExternalGlobeCommandHandled = useCallback(() => {
    setExternalGlobeCommand(null);
  }, []);

  useEffect(() => {
    speakerGuardRef.current = settings.speakerGuardEnabled;
  }, [settings.speakerGuardEnabled]);

  useEffect(() => {
    systemVolumeRef.current = device.systemVolume;
    if (liveGainNodeRef.current) {
      liveGainNodeRef.current.gain.value = device.systemVolume / 100;
    }
  }, [device.systemVolume]);

  // Push real-time Green Mark, Live Location, Live Weather, and invisible date memory updates to active Gemini Live Voice session
  useEffect(() => {
    const pushLiveContext = () => {
      if (
        liveStatusRef.current === 'live' &&
        liveWsRef.current?.readyState === WebSocket.OPEN
      ) {
        const baseInstr = buildSystemInstruction(
          settings,
          [],
          markedLocationIdsRef.current,
          buildInvisibleRecallBlock(liveInputTranscriptRef.current || ''),
          liveGeoLocationRef.current,
          liveWeatherBlockRef.current
        );
        liveWsRef.current.send(
          JSON.stringify({
            type: 'context_update',
            systemInstruction: `${baseInstr}\nKeep spoken Live Voice replies concise, natural, and conversational.`,
          })
        );
      }
    };

    pushLiveContext();

    if (liveVoiceStatus !== 'live') {
      return undefined;
    }
    const timerId = window.setInterval(pushLiveContext, 20000);
    return () => window.clearInterval(timerId);
  }, [buildInvisibleRecallBlock, liveGeoLocation, liveVoiceStatus, markedLocationIds, settings]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  // Persist settings, memories, messages, and orb themes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orbTheme, JSON.stringify(orbTheme));
    } catch {
      // ignore
    }
  }, [orbTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.savedOrbThemes, JSON.stringify(savedOrbThemes));
    } catch {
      // ignore
    }
  }, [savedOrbThemes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore
    }
  }, [messages]);

  // Refresh battery, storage, and microphone permission telemetry
  const refreshTelemetry = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        getBattery?: () => Promise<{
          level: number;
          charging: boolean;
        }>;
      };

      let batteryLevel: number | null = null;
      let batteryCharging: boolean | null = null;
      let batterySupported = false;

      if (typeof nav.getBattery === 'function') {
        const bat = await nav.getBattery();
        batterySupported = true;
        batteryLevel = Math.round(bat.level * 100);
        batteryCharging = bat.charging;
      }

      let storageUsedMb: number | null = null;
      let storageQuotaMb: number | null = null;
      if (navigator.storage && typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number') {
          storageUsedMb = Math.round(est.usage / (1024 * 1024));
        }
        if (typeof est.quota === 'number') {
          storageQuotaMb = Math.round(est.quota / (1024 * 1024));
        }
      }

      let micPermission: DeviceStatus['micPermission'] = 'unknown';
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          const perm = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          micPermission = perm.state as DeviceStatus['micPermission'];
        } catch {
          micPermission = 'unknown';
        }
      }

      setDevice((prev) => ({
        ...prev,
        batteryLevel,
        batteryCharging,
        batterySupported,
        storageUsedMb,
        storageQuotaMb,
        micPermission,
        notificationPermission:
          typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
      }));
    } catch {
      // ignore non-critical telemetry failures
    }
  }, []);

  useEffect(() => {
    refreshTelemetry();
  }, [refreshTelemetry]);

  const stopMicAmplitudeMonitor = useCallback(() => {
    if (micMonitorRafRef.current) {
      cancelAnimationFrame(micMonitorRafRef.current);
      micMonitorRafRef.current = 0;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
  }, []);

  const transitionToSpeechEndThenIdle = useCallback(() => {
    if (speechEndTimerRef.current) {
      window.clearTimeout(speechEndTimerRef.current);
    }
    setOrbState('SPEECH_END');
    setAmplitude(0);
    speechEndTimerRef.current = window.setTimeout(() => {
      if (!isSpeakingRef.current && !isListeningRef.current) {
        setOrbState('IDLE');
      }
    }, 750);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (currentBlobUrlRef.current) {
      URL.revokeObjectURL(currentBlobUrlRef.current);
      currentBlobUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (speechEnvelopeTimerRef.current) {
      window.clearInterval(speechEnvelopeTimerRef.current);
      speechEnvelopeTimerRef.current = null;
    }
    isSpeakingRef.current = false;
    lastSpeechEndedAtRef.current = Date.now();
    setIsSpeaking(false);
    transitionToSpeechEndThenIdle();
    setTimeout(() => setSpeakerGateActive(false), 450);
  }, [transitionToSpeechEndThenIdle]);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopMicAmplitudeMonitor();
    isListeningRef.current = false;
    setIsListening(false);
    if (!isSpeakingRef.current) {
      transitionToSpeechEndThenIdle();
    }
  }, [stopMicAmplitudeMonitor, transitionToSpeechEndThenIdle]);

  const speakText = useCallback(
    async (
      text: string,
      voiceOverride?: {
        voiceId?: FemaleStudioVoice;
        speechRate?: number;
        pitch?: number;
        style?: string;
      }
    ) => {
      const cleanText = sanitizeTextForSpeech(text);
      if (!cleanText) return;
      const activeAZVoice = findAZVoiceById(settings.azVoiceId);
      const activeVoiceCfg = getCharacterVoiceConfig(settings);
      const personaOrProfileCfg =
        !activeAZVoice && !activeVoiceCfg.character
          ? resolveNonCharacterVoiceTuning(settings)
          : null;
      const effectiveRate =
        voiceOverride?.speechRate ??
        activeAZVoice?.speechRate ??
        personaOrProfileCfg?.speechRate ??
        activeVoiceCfg.speechRate ??
        settings.speechRate;
      const effectivePitch =
        voiceOverride?.pitch ??
        activeAZVoice?.pitch ??
        personaOrProfileCfg?.pitch ??
        activeVoiceCfg.pitch ??
        1.06;
      const effectiveStyle =
        voiceOverride?.style ??
        activeAZVoice?.ttsStyle ??
        personaOrProfileCfg?.style ??
        activeVoiceCfg.ttsStyle;
      const effectiveVoice = voiceOverride?.voiceId ?? resolveSelectedVoice(settings);

      stopSpeaking();
      if (speechEndTimerRef.current) {
        window.clearTimeout(speechEndTimerRef.current);
      }

      // Speaker Guard: never listen to own speaker output
      if (settings.speakerGuardEnabled) {
        setSpeakerGateActive(true);
        if (isListeningRef.current && recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
        }
      }

      isSpeakingRef.current = true;
      setIsSpeaking(true);
      setOrbState('SPEAKING');

      const finishSpeech = () => {
        if (speechEnvelopeTimerRef.current) {
          window.clearInterval(speechEnvelopeTimerRef.current);
          speechEnvelopeTimerRef.current = null;
        }
        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current);
          currentBlobUrlRef.current = null;
        }
        isSpeakingRef.current = false;
        lastSpeechEndedAtRef.current = Date.now();
        setIsSpeaking(false);
        transitionToSpeechEndThenIdle();
        window.setTimeout(() => {
          setSpeakerGateActive(false);
          if (
            continuousRef.current &&
            settings.listeningMode === 'continuous' &&
            recognitionRef.current
          ) {
            const gate = computeSpeakerGate(
              false,
              lastSpeechEndedAtRef.current,
              Date.now(),
              settings.speakerGuardEnabled
            );
            if (gate.micAllowed) {
              try {
                recognitionRef.current.start();
                isListeningRef.current = true;
                setIsListening(true);
                setOrbState('LISTENING');
              } catch {
                // ignore restart conflict
              }
            }
          }
        }, 460);
      };

      const startBrowserFallbackSpeech = () => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          finishSpeech();
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(cleanText.slice(0, 600));
          const langMeta = getLanguageConfig(settings.language);
          utterance.lang = langMeta.bcp47;
          utterance.rate = effectiveRate;
          utterance.volume = device.systemVolume / 100;
          utterance.pitch = effectivePitch;

          const voices = window.speechSynthesis.getVoices();
          const matchingVoice = voices.find((v) =>
            v.lang.toLowerCase().startsWith(settings.language)
          );
          if (matchingVoice) {
            utterance.voice = matchingVoice;
          }

          speechEnvelopeTimerRef.current = window.setInterval(() => {
            setAmplitude(0.4 + Math.random() * 0.45);
          }, 160);

          utterance.onend = finishSpeech;
          utterance.onerror = finishSpeech;
          window.speechSynthesis.speak(utterance);
        } catch {
          finishSpeech();
        }
      };

      if (settings.voiceEngine === 'browser-tts') {
        startBrowserFallbackSpeech();
        return;
      }

      try {
        const langMeta = getLanguageConfig(settings.language);

        const res = await fetch('/api/gemini/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleanText,
            voice: effectiveVoice,
            language: langMeta.bcp47,
            style: effectiveStyle,
            ttsModel: settings.ttsModel || 'gemini-3.8-flash-tts',
          }),
        });

        if (!res.ok) {
          startBrowserFallbackSpeech();
          return;
        }

        const json = await res.json();
        if (!json.audioBase64) {
          startBrowserFallbackSpeech();
          return;
        }

        // Convert base64 to binary Blob Object URL for stutter-free instant streaming playback
        const blobUrl = base64ToAudioBlobUrl(json.audioBase64, json.mimeType || 'audio/wav');
        currentBlobUrlRef.current = blobUrl;
        const audio = new Audio(blobUrl);
        audio.volume = device.systemVolume / 100;
        audio.playbackRate = effectiveRate;
        audioRef.current = audio;

        // Throttled amplitude update to prevent main thread rendering hiccups
        speechEnvelopeTimerRef.current = window.setInterval(() => {
          setAmplitude(0.42 + Math.random() * 0.48);
        }, 160);

        audio.onended = () => {
          if (currentBlobUrlRef.current) {
            URL.revokeObjectURL(currentBlobUrlRef.current);
            currentBlobUrlRef.current = null;
          }
          finishSpeech();
        };
        audio.onerror = () => {
          if (currentBlobUrlRef.current) {
            URL.revokeObjectURL(currentBlobUrlRef.current);
            currentBlobUrlRef.current = null;
          }
          startBrowserFallbackSpeech();
        };

        await audio.play();
      } catch {
        startBrowserFallbackSpeech();
      }
    },
    [
      device.systemVolume,
      settings,
      stopSpeaking,
      transitionToSpeechEndThenIdle,
    ]
  );

  const handleToggleFlashlight = useCallback(async () => {
    if (device.flashlightOn) {
      if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop());
        torchStreamRef.current = null;
      }
      setDevice((prev) => ({
        ...prev,
        flashlightOn: false,
        flashlightMode: 'off',
      }));
      return;
    }

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as Record<string, unknown> | undefined;
        if (caps && 'torch' in caps) {
          await track.applyConstraints({
            advanced: [{ torch: true } as MediaTrackConstraintSet],
          });
          torchStreamRef.current = stream;
          setDevice((prev) => ({
            ...prev,
            flashlightOn: true,
            flashlightMode: 'hardware',
          }));
          return;
        }
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch {
      // Fallback to bright screen torch mode cleanly
    }

    setDevice((prev) => ({
      ...prev,
      flashlightOn: true,
      flashlightMode: 'screen-torch',
    }));
  }, [device.flashlightOn]);

  const executeLocalVoiceIntent = useCallback(
    async (
      intent: Exclude<ReturnType<typeof parseVoiceIntent>, { type: 'ai_query' }>,
      sourceText = ''
    ): Promise<string> => {
      const isBn = settings.language === 'bn';
      let confirmation = '';

      switch (intent.type) {
        case 'youtube_automation':
          setYoutube((p) => ({ ...p, isHidden: false, activeTab: 'automation' }));
          confirmation = isBn
            ? 'মেইন অটোমেশন ও ইউটিউব ফুল কন্ট্রোল স্ক্রিন খোলা হয়েছে।'
            : 'Opened Main Automation & YouTube Full Control screen.';
          break;
        case 'youtube_sleep_timer':
          if (intent.minutes <= 0) {
            setYoutube((p) => ({ ...p, sleepTimerEndsAt: null }));
            confirmation = isBn ? 'স্লিপ টাইমার বন্ধ করা হয়েছে।' : 'Sleep timer cancelled.';
          } else {
            setYoutube((p) => ({
              ...p,
              sleepTimerEndsAt: Date.now() + intent.minutes * 60_000,
            }));
            confirmation = isBn
              ? `${intent.minutes} মিনিটের স্লিপ টাইমার চালু করা হয়েছে।`
              : `Sleep timer set for ${intent.minutes} minutes.`;
          }
          break;
        case 'youtube_shuffle':
          setYoutube((p) => ({ ...p, isShuffle: intent.enabled }));
          confirmation = isBn
            ? intent.enabled
              ? 'শাফল মোড চালু করা হয়েছে।'
              : 'শাফল মোড বন্ধ করা হয়েছে।'
            : intent.enabled
              ? 'Shuffle mode enabled.'
              : 'Shuffle mode disabled.';
          break;
        case 'youtube_open_main':
          setYoutube((p) => ({
            ...p,
            openMainYouTubeUrl: 'https://www.youtube.com',
          }));
          mainYoutubeAnchorRef.current?.click();
          confirmation = isBn
            ? 'মেইন ইউটিউব খোলা হচ্ছে।'
            : 'Opening Main YouTube.';
          break;
        case 'youtube_hide':
          setYoutube((p) => ({
            ...p,
            isHidden: true,
            isPlaying: settings.youtubeBackgroundPlay === false ? false : p.isPlaying,
          }));
          confirmation = isBn
            ? 'ইউটিউব সেটিংস হাইড করা হয়েছে। শুধু ইউটিউব আইকন দেখা যাচ্ছে।'
            : 'YouTube settings hidden. Only the YouTube icon remains visible.';
          break;
        case 'youtube_reveal':
          setYoutube((p) => ({ ...p, isHidden: false, activeTab: p.activeTab || 'player' }));
          confirmation = isBn
            ? 'ইউটিউব হিডেন থেকে বের করা হয়েছে।'
            : 'YouTube controls revealed from hidden mode.';
          break;
        case 'youtube_play':
          setYoutube((p) => ({ ...p, isPlaying: true }));
          confirmation = isBn ? 'ইউটিউব প্লে করা হচ্ছে।' : 'Playing YouTube.';
          break;
        case 'youtube_pause':
          setYoutube((p) => ({ ...p, isPlaying: false }));
          confirmation = isBn ? 'ইউটিউব থামানো হয়েছে।' : 'Paused YouTube playback.';
          break;
        case 'youtube_next':
          setYoutube((p) => {
            const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
            let nextIdx = (idx + 1) % p.queue.length;
            if (p.isShuffle && p.queue.length > 1) {
              const rand = Math.floor(Math.random() * p.queue.length);
              nextIdx = rand === idx ? (idx + 1) % p.queue.length : rand;
            }
            const next = p.queue[nextIdx];
            return { ...p, currentTrack: next, isPlaying: true };
          });
          confirmation = isBn ? 'পরের গান বা ভিডিও চালানো হচ্ছে।' : 'Skipped to the next track.';
          break;
        case 'youtube_previous':
          setYoutube((p) => {
            const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
            const prevTrack = p.queue[(idx - 1 + p.queue.length) % p.queue.length];
            return { ...p, currentTrack: prevTrack, isPlaying: true };
          });
          confirmation = isBn ? 'আগের গান বা ভিডিও চালানো হচ্ছে।' : 'Returned to the previous track.';
          break;
        case 'youtube_volume_set': {
          const targetVol = clampVolume(intent.level);
          duckOriginalVolRef.current = null;
          setYoutube((p) => ({ ...p, isMuted: targetVol === 0, volume: targetVol }));
          confirmation = isBn
            ? `ইউটিউব ভলিউম ${targetVol} পার্সেন্ট সেট করা হয়েছে।`
            : `YouTube volume set to ${targetVol} percent.`;
          break;
        }
        case 'youtube_volume_up': {
          const delta = intent.amount ?? settings.youtubeVolumeStep ?? 15;
          duckOriginalVolRef.current = null;
          setYoutube((p) => ({ ...p, isMuted: false, volume: clampVolume(p.volume + delta) }));
          confirmation = isBn
            ? `ভলিউম ${delta} পার্সেন্ট বাড়ানো হয়েছে।`
            : `Increased YouTube volume by ${delta} percent.`;
          break;
        }
        case 'youtube_volume_down': {
          const delta = intent.amount ?? settings.youtubeVolumeStep ?? 15;
          duckOriginalVolRef.current = null;
          setYoutube((p) => ({ ...p, volume: clampVolume(p.volume - delta) }));
          confirmation = isBn
            ? `ভলিউম ${delta} পার্সেন্ট কমানো হয়েছে।`
            : `Lowered YouTube volume by ${delta} percent.`;
          break;
        }
        case 'youtube_mute':
          setYoutube((p) => ({ ...p, isMuted: true }));
          confirmation = isBn ? 'ইউটিউব মিউট করা হয়েছে।' : 'YouTube audio muted.';
          break;
        case 'youtube_unmute':
          setYoutube((p) => ({ ...p, isMuted: false }));
          confirmation = isBn ? 'ইউটিউব আনমিউট করা হয়েছে।' : 'YouTube audio unmuted.';
          break;
        case 'youtube_fullscreen':
          setYoutube((p) => ({ ...p, isFullscreen: !p.isFullscreen, isHidden: false }));
          confirmation = isBn ? 'ইউটিউব ফুল স্ক্রিন টগল করা হয়েছে।' : 'Toggled YouTube full screen.';
          break;
        case 'youtube_open':
          setYoutube((p) => ({ ...p, isHidden: false, activeTab: 'player' }));
          confirmation = isBn ? 'ইউটিউব কন্ট্রোল খোলা হয়েছে।' : 'Opened YouTube controls.';
          break;
        case 'youtube_seek':
          setYoutube((p) => ({
            ...p,
            currentTimeSec: Math.max(0, p.currentTimeSec + intent.deltaSec),
          }));
          confirmation = isBn
            ? intent.deltaSec >= 0
              ? `${intent.deltaSec} সেকেন্ড আগে নেওয়া হয়েছে।`
              : `${Math.abs(intent.deltaSec)} সেকেন্ড পেছনে নেওয়া হয়েছে।`
            : intent.deltaSec >= 0
              ? `Skipped forward ${intent.deltaSec} seconds.`
              : `Rewound ${Math.abs(intent.deltaSec)} seconds.`;
          break;
        case 'youtube_speed':
          setYoutube((p) => ({ ...p, playbackRate: intent.rate }));
          confirmation = isBn
            ? `প্লেব্যাক স্পিড ${intent.rate}x করা হয়েছে।`
            : `Set playback speed to ${intent.rate}x.`;
          break;
        case 'youtube_loop':
          setYoutube((p) => ({ ...p, isLooping: intent.enabled }));
          confirmation = isBn
            ? intent.enabled
              ? 'রিপিট লুপ চালু করা হয়েছে।'
              : 'রিপিট লুপ বন্ধ করা হয়েছে।'
            : intent.enabled
              ? 'Repeat loop enabled.'
              : 'Repeat loop disabled.';
          break;
        case 'youtube_scroll': {
          const step = settings.youtubeScrollStep || 260;
          if (intent.direction === 'top') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (intent.direction === 'bottom') {
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
          } else {
            window.scrollBy({
              top: intent.direction === 'up' ? -step : step,
              behavior: 'smooth',
            });
          }
          const deltaPx =
            intent.direction === 'top'
              ? -99999
              : intent.direction === 'bottom'
                ? 99999
                : intent.direction === 'up'
                  ? -step
                  : step;
          setYoutube((p) => ({
            ...p,
            scrollDelta: deltaPx,
            scrollNonce: Date.now(),
          }));
          confirmation = isBn
            ? intent.direction === 'up' || intent.direction === 'top'
              ? 'উপরে স্ক্রল করা হয়েছে।'
              : 'নিচে স্ক্রল করা হয়েছে।'
            : `Scrolled ${intent.direction}.`;
          break;
        }
        case 'youtube_captions':
          setYoutube((p) => ({ ...p, captionsEnabled: intent.enabled }));
          confirmation = isBn
            ? intent.enabled
              ? 'ইউটিউব সাবটাইটেল চালু করা হয়েছে।'
              : 'ইউটিউব সাবটাইটেল বন্ধ করা হয়েছে।'
            : intent.enabled
              ? 'YouTube captions enabled.'
              : 'YouTube captions disabled.';
          break;
        case 'youtube_quality':
          setYoutube((p) => ({ ...p, quality: intent.quality }));
          confirmation = isBn
            ? `ভিডিও কোয়ালিটি ${intent.quality === 'default' ? 'অটো' : intent.quality.replace('hd', '') + 'p'} করা হয়েছে।`
            : `Video quality set to ${intent.quality}.`;
          break;
        case 'youtube_restart':
          setYoutube((p) => ({ ...p, currentTimeSec: 0, isPlaying: true }));
          confirmation = isBn ? 'ভিডিও শুরু থেকে চালানো হচ্ছে।' : 'Restarting video from the beginning.';
          break;
        case 'youtube_seek_to':
          setYoutube((p) => ({ ...p, currentTimeSec: Math.max(0, intent.seconds), isPlaying: true }));
          confirmation = isBn
            ? `${intent.seconds} সেকেন্ডে নেওয়া হয়েছে।`
            : `Jumped to ${intent.seconds} seconds.`;
          break;
        case 'youtube_select_index':
          setYoutube((p) => {
            const picked = p.queue[intent.index];
            if (!picked) return p;
            return { ...p, currentTrack: picked, currentTimeSec: 0, isPlaying: true };
          });
          confirmation = isBn
            ? `${intent.index + 1} নম্বর ভিডিও চালানো হচ্ছে।`
            : `Playing queue item ${intent.index + 1}.`;
          break;
        case 'youtube_favorite':
          setYoutube((p) => {
            const cur = p.currentTrack;
            const existing = p.favorites ?? [];
            const exists = existing.some((f) => f.videoId === cur.videoId && f.id === cur.id);
            const nextFavs = intent.add
              ? exists
                ? existing
                : [cur, ...existing].slice(0, 40)
              : existing.filter((f) => f.videoId !== cur.videoId && f.id !== cur.id);
            return { ...p, favorites: nextFavs };
          });
          confirmation = isBn
            ? intent.add
              ? 'ভিডিওটি ফেভারিটে সেভ করা হয়েছে।'
              : 'ফেভারিট থেকে সরানো হয়েছে।'
            : intent.add
              ? 'Saved video to YouTube favorites.'
              : 'Removed video from favorites.';
          break;
        case 'youtube_clear_queue':
          setYoutube((p) => ({ ...p, queue: [p.currentTrack] }));
          confirmation = isBn ? 'ইউটিউব কিউ পরিষ্কার করা হয়েছে।' : 'Cleared YouTube queue.';
          break;
        case 'youtube_category':
        case 'youtube_search': {
          const queryText = intent.query;
          const catHint = intent.type === 'youtube_category' ? intent.hint : undefined;
          const catId = intent.type === 'youtube_category' ? intent.categoryId : undefined;
          const direct = parseYouTubeUrlOrId(queryText);

          if (direct) {
            const directTrack: YouTubeTrack = {
              id: `yt-direct-${Date.now()}`,
              videoId: direct.videoId || youtube.currentTrack.videoId,
              playlistId: direct.playlistId || undefined,
              title: direct.playlistId ? 'YouTube Playlist' : `YouTube Video (${direct.videoId})`,
              channel: 'YouTube Direct',
              duration: 'LIVE / VIDEO',
              thumbnail: buildYouTubeThumbnail(direct.videoId),
              youtubeUrl: direct.youtubeUrl,
              category: 'Direct Link',
            };
            setYoutube((p) => ({
              ...p,
              isHidden: false,
              activeTab: 'player',
              activePlaylistId: direct.playlistId || undefined,
              queue: [directTrack, ...p.queue.slice(0, 12)],
              currentTrack: directTrack,
              currentTimeSec: 0,
              isPlaying: true,
            }));
            confirmation = isBn
              ? 'ইউটিউব লিংক সরাসরি চালানো হচ্ছে।'
              : 'Playing YouTube link directly.';
            break;
          }

          confirmation = isBn
            ? `ইউটিউবে ${intent.type === 'youtube_category' ? intent.label : queryText} খোঁজা হচ্ছে।`
            : `Searching YouTube for ${queryText}.`;
          try {
            const res = await fetch('/api/youtube/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: queryText,
                model: settings.model,
                category: catHint,
              }),
            });
            const json = await res.json();
            const results: YouTubeTrack[] = (json.results || []).map(
              (item: Record<string, string>, idx: number) => ({
                id: `yt-voice-${Date.now()}-${idx}`,
                videoId: item.videoId || '',
                title: item.title || queryText,
                channel: item.channel || 'YouTube',
                duration: item.duration || 'Video',
                thumbnail: buildYouTubeThumbnail(item.videoId, item.thumbnail),
                youtubeUrl:
                  item.youtubeUrl ||
                  `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`,
                category: intent.type === 'youtube_category' ? intent.label : 'Search',
              })
            );
            if (results.length > 0) {
              const playable = results.find((r) => r.videoId.length === 11) || results[0];
              setYoutube((p) => ({
                ...p,
                isHidden: false,
                activeTab: 'player',
                activeCategory: catId || p.activeCategory,
                activePlaylistId: undefined,
                searchHistory: [
                  queryText,
                  ...(p.searchHistory ?? []).filter((h) => h !== queryText),
                ].slice(0, 12),
                queue: [...results, ...p.queue.slice(0, 6)],
                currentTrack: playable,
                currentTimeSec: 0,
                isPlaying: true,
              }));
              confirmation = isBn
                ? `${playable.title} প্লে করা হচ্ছে।`
                : `Playing ${playable.title}.`;
            }
          } catch {
            confirmation = isBn
              ? `${queryText} খুঁজতে সমস্যা হয়েছে, আবার বলুন।`
              : `Prepared YouTube search for ${queryText}.`;
          }
          break;
        }
        case 'device_flashlight':
          if (intent.on !== device.flashlightOn) {
            await handleToggleFlashlight();
          }
          confirmation = intent.on ? 'Flashlight turned on.' : 'Flashlight turned off.';
          break;
        case 'device_brightness':
          setDevice((p) => ({
            ...p,
            brightness: Math.max(35, Math.min(100, p.brightness + intent.delta)),
          }));
          confirmation = 'Updated viewport brightness.';
          break;
        case 'device_battery':
          await refreshTelemetry();
          setScreen('device');
          confirmation =
            device.batteryLevel !== null
              ? `Battery is at ${device.batteryLevel} percent.`
              : 'Opened Device Control to check battery telemetry.';
          break;
        case 'device_storage':
          await refreshTelemetry();
          setScreen('device');
          confirmation =
            device.storageUsedMb !== null
              ? `Browser storage is using ${device.storageUsedMb} megabytes.`
              : 'Opened Device Control for storage telemetry.';
          break;
        case 'globe_search':
          setScreen('home');
          setExternalGlobeCommand({
            id: Date.now(),
            type: 'search',
            query: intent.query,
          });
          confirmation =
            settings.language === 'bn'
              ? `গ্লোবে ${intent.query} খোঁজা হচ্ছে।`
              : settings.language === 'hi'
                ? `ग्लोब पर ${intent.query} खोज रहे हैं।`
                : `Searching ${intent.query} on the globe.`;
          break;
        case 'globe_live_location':
          setScreen('home');
          setExternalGlobeCommand({
            id: Date.now(),
            type: 'live_gps',
          });
          void refreshLiveLocationAndWeather(true);
          confirmation =
            settings.language === 'bn'
              ? 'আপনার লাইভ অবস্থান ও আবহাওয়ার তথ্য আপডেট করা হচ্ছে।'
              : settings.language === 'hi'
                ? 'आपकी लाइव लोकेशन खोज रहे हैं।'
                : 'Finding your live location on the globe.';
          break;
        case 'voice_ping':
          confirmation = isBn
            ? 'হ্যাঁ, শুনতে পাচ্ছি। বলো, কী বলতে চাও?'
            : settings.language === 'hi'
              ? 'हाँ, मैं सुन सकती हूँ। बताइए, क्या बात करनी है?'
              : 'Yes, I can hear you clearly. Go ahead, what would you like to say?';
          break;
        case 'set_model':
          setSettings((prev) => ({
            ...prev,
            model: intent.model,
            proMaxPreview: true,
            thinkingLevel:
              intent.model === 'chatgpt-astra-6.3' ||
              intent.model === 'gemini-4-hydrogen' ||
              intent.model === 'gemini-helium'
                ? 'high'
                : prev.thinkingLevel,
          }));
          confirmation =
            intent.model === 'gemini-4-hydrogen'
              ? isBn
                ? 'উন্নত Gemini 4 Hydrogen গভীর বুদ্ধিমান মডেল চালু করা হয়েছে।'
                : 'Switched to Gemini 4 Hydrogen deep intelligent reasoning model.'
              : intent.model === 'gemini-helium'
                ? isBn
                  ? 'Gemini 4 Flash Helium স্মার্ট মডেল চালু করা হয়েছে।'
                  : 'Switched to Gemini 4 Flash Helium model.'
                : isBn
                  ? 'ASTRA 6.3 অ্যাডভান্সড ইন্টেলিজেন্ট এআই চালু করা হয়েছে।'
                  : 'Upgraded and switched active engine to ASTRA 6.3.';
          break;
        case 'navigate':
          if (intent.screen === 'ai-studio') {
            const wantsCodeTab = /(?:কোড|প্রোগ্রাম|\bcode\b|\bprogram\b|\bscript\b|\brun\b)/iu.test(
              sourceText
            );
            setInitialStudioMode(wantsCodeTab ? 'code' : 'maker');
          }
          setScreen(intent.screen);
          confirmation =
            intent.screen === 'ai-studio'
              ? isBn
                ? 'কোড, অ্যাপ, ওয়েবসাইট ও কাস্টম AI স্টুডিও খোলা হয়েছে।'
                : 'Opened Code, App, Website & Custom AI Studio.'
              : `Switched to ${intent.screen} mode.`;
          break;
      }

      return confirmation;
    },
    [
      device.batteryLevel,
      device.flashlightOn,
      device.storageUsedMb,
      handleToggleFlashlight,
      refreshLiveLocationAndWeather,
      refreshTelemetry,
      settings.language,
      settings.model,
    ]
  );

  const handlePromptSubmit = useCallback(
    async (rawPrompt: string, speakReply = true) => {
      const prompt = rawPrompt.trim();
      if (!prompt) return;

      setErrorMsg(null);
      setTranscript(prompt);

      // Silently preserve every user message & extracted fact in unlimited invisible memory
      const memoryCandidate = extractMemoryCandidate(prompt);
      if (memoryCandidate) {
        const normalizedCandidate = memoryCandidate.toLowerCase();
        const exists = invisibleArchiveRef.current.some(
          (item) =>
            item.role === 'fact' && item.text.trim().toLowerCase() === normalizedCandidate
        );
        if (!exists) {
          recordInvisibleEntry('fact', memoryCandidate, Date.now(), settings.language);
        }
      }

      // Check local voice intent commands (YouTube / Device / Navigation)
      const intent = parseVoiceIntent(prompt);
      if (intent.type !== 'ai_query') {
        const confirmation = await executeLocalVoiceIntent(intent, prompt);
        const nowTs = Date.now();
        recordInvisibleEntry('user', prompt, nowTs, settings.language);
        recordInvisibleEntry('assistant', confirmation, nowTs + 1, settings.language);
        setReplyText(confirmation);
        setReplySources([]);
        if (
          speakReply &&
          intent.type !== 'globe_search' &&
          intent.type !== 'globe_live_location'
        ) {
          speakText(confirmation);
        }
        return;
      }

      // Refresh live GPS location & verified weather automatically on weather/news/date queries
      if (isWeatherQueryText(prompt) || isNewsOrLiveUpdateQueryText(prompt)) {
        await refreshLiveLocationAndWeather(false);
      }

      // If a Gemini Live Voice session is active, route the query directly into it
      if (
        liveStatusRef.current === 'live' &&
        liveWsRef.current?.readyState === WebSocket.OPEN
      ) {
        const nowTs = Date.now();
        const userMessage: ChatMessage = {
          id: `msg-u-${nowTs}`,
          role: 'user',
          text: prompt,
          timestamp: nowTs,
          language: settings.language,
        };
        setMessages((prev) => [...prev, userMessage]);
        recordInvisibleEntry('user', prompt, nowTs, settings.language);
        const liveInstr = buildSystemInstruction(
          settings,
          [],
          markedLocationIdsRef.current,
          buildInvisibleRecallBlock(prompt),
          liveGeoLocationRef.current,
          liveWeatherBlockRef.current
        );
        liveWsRef.current.send(
          JSON.stringify({
            type: 'context_update',
            systemInstruction: `${liveInstr}\nKeep spoken Live Voice replies concise, natural, and conversational.`,
          })
        );
        liveInputTranscriptRef.current = '';
        liveOutputTranscriptRef.current = '';
        setIsThinking(true);
        setOrbState('THINKING');
        liveWsRef.current.send(JSON.stringify({ type: 'text', text: prompt }));
        return;
      }

      // Send conversational request to Gemini API
      const userTs = Date.now();
      const userMessage: ChatMessage = {
        id: `msg-u-${userTs}`,
        role: 'user',
        text: prompt,
        timestamp: userTs,
        language: settings.language,
      };
      setMessages((prev) => [...prev, userMessage]);
      recordInvisibleEntry('user', prompt, userTs, settings.language);
      setIsThinking(true);
      setOrbState('THINKING');

      try {
        const activeLoc = liveGeoLocationRef.current;
        const activeCustomAgent = activeCustomAiId
          ? customAis.find((a) => a.id === activeCustomAiId)
          : undefined;
        const baseInstr = buildSystemInstruction(
          settings,
          [],
          markedLocationIdsRef.current,
          buildInvisibleRecallBlock(prompt),
          activeLoc,
          liveWeatherBlockRef.current
        );
        const combinedInstr = activeCustomAgent
          ? `${buildCustomAiSystemInstruction(activeCustomAgent)}\n\n${baseInstr}`
          : baseInstr;
        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: prompt,
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            systemInstruction: combinedInstr,
            model: settings.model,
            thinkingLevel: settings.thinkingLevel,
            useSearch: settings.webSearchEnabled,
            liveContext: activeLoc
              ? {
                  lat: activeLoc.lat,
                  lng: activeLoc.lng,
                  placeLabel: activeLoc.label,
                  timeZone: activeLoc.timeZone,
                }
              : undefined,
          }),
        });

        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Gemini request failed.');
        }

        const answer = json.text || 'I processed your request.';
        const sources: GroundingSource[] = json.sources || [];
        const assistantTs = Date.now();

        const assistantMessage: ChatMessage = {
          id: `msg-a-${assistantTs}`,
          role: 'assistant',
          text: answer,
          timestamp: assistantTs,
          language: settings.language,
          sources,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        recordInvisibleEntry('assistant', answer, assistantTs, settings.language);
        setReplyText(answer);
        setReplySources(sources);
        setIsThinking(false);

        if (speakReply) {
          speakText(answer);
        } else {
          transitionToSpeechEndThenIdle();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI.';
        setIsThinking(false);
        transitionToSpeechEndThenIdle();
        setErrorMsg(msg);
      }
    },
    [
      activeCustomAiId,
      buildInvisibleRecallBlock,
      customAis,
      executeLocalVoiceIntent,
      messages,
      recordInvisibleEntry,
      refreshLiveLocationAndWeather,
      settings,
      speakText,
      transitionToSpeechEndThenIdle,
    ]
  );

  // Start Speech Recognition
  const startListening = useCallback(async () => {
    setErrorMsg(null);
    const gate = computeSpeakerGate(
      isSpeakingRef.current,
      lastSpeechEndedAtRef.current,
      Date.now(),
      settings.speakerGuardEnabled
    );
    if (!gate.micAllowed) {
      setSpeakerGateActive(true);
      return;
    }

    if (!speechSupported) {
      setOrbState('LISTENING');
      setErrorMsg('Browser speech recognition is unavailable here; type your command below.');
      return;
    }

    // Request mic audio with noise suppression & echo cancellation + real amplitude analyzer
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: settings.echoCancellation,
            noiseSuppression: settings.noiseSuppression,
            autoGainControl: true,
          },
        });
        micStreamRef.current = stream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          micCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          let smoothed = 0;
          const sampleMic = () => {
            if (!isListeningRef.current) return;
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            smoothed = smoothAmplitude(smoothed, Math.min(1, rms * 3.4));
            setAmplitude(smoothed);
            micMonitorRafRef.current = requestAnimationFrame(sampleMic);
          };
          micMonitorRafRef.current = requestAnimationFrame(sampleMic);
        }
      }
    } catch {
      // Non-fatal: allow SpeechRecognition even if getUserMedia stream is unavailable
    }

    const RecognitionCtor =
      (window as unknown as Record<string, new () => SpeechRecognitionInstance>)
        .SpeechRecognition ||
      (window as unknown as Record<string, new () => SpeechRecognitionInstance>)
        .webkitSpeechRecognition;

    const recognition = new RecognitionCtor();
    const langMeta = getLanguageConfig(settings.language);
    recognition.lang = langMeta.bcp47;
    recognition.continuous = settings.listeningMode === 'continuous';
    recognition.interimResults = true;
    (recognition as unknown as { maxAlternatives?: number }).maxAlternatives = 3;
    continuousRef.current = settings.listeningMode === 'continuous';

    recognition.onresult = (event) => {
      // Double-check speaker guard so AI never processes its own output
      const currentGate = computeSpeakerGate(
        isSpeakingRef.current,
        lastSpeechEndedAtRef.current,
        Date.now(),
        settings.speakerGuardEnabled
      );
      if (!currentGate.micAllowed) return;

      let finalText = '';
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += text;
        } else {
          interimText += text;
        }
      }

      if (interimText.trim()) {
        setTranscript(interimText.trim());
      }

      if (finalText.trim()) {
        const cleaned = finalText.trim();
        if (settings.wakeWordEnabled && settings.listeningMode === 'continuous') {
          const wake = detectWakeWord(cleaned);
          if (wake.detected) {
            if (wake.remainder) {
              handlePromptSubmit(wake.remainder, true);
            } else {
              const ack = 'Yes, I am listening.';
              setReplyText(ack);
              speakText(ack);
            }
          }
        } else {
          const wake = detectWakeWord(cleaned);
          const command = wake.detected && wake.remainder ? wake.remainder : cleaned;
          handlePromptSubmit(command, true);
        }
      }
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Enable it in browser or Settings.');
      }
      isListeningRef.current = false;
      setIsListening(false);
      stopMicAmplitudeMonitor();
    };

    recognition.onend = () => {
      isListeningRef.current = false;
      setIsListening(false);
      if (
        continuousRef.current &&
        settings.listeningMode === 'continuous' &&
        !isSpeakingRef.current
      ) {
        window.setTimeout(() => {
          const nextGate = computeSpeakerGate(
            isSpeakingRef.current,
            lastSpeechEndedAtRef.current,
            Date.now(),
            settings.speakerGuardEnabled
          );
          if (nextGate.micAllowed && continuousRef.current) {
            try {
              recognition.start();
              isListeningRef.current = true;
              setIsListening(true);
            } catch {
              // ignore
            }
          }
        }, 300);
      } else if (!isSpeakingRef.current) {
        stopMicAmplitudeMonitor();
        transitionToSpeechEndThenIdle();
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      isListeningRef.current = true;
      setIsListening(true);
      setOrbState('LISTENING');
    } catch {
      setErrorMsg('Unable to start speech recognition.');
    }
  }, [
    handlePromptSubmit,
    settings.echoCancellation,
    settings.language,
    settings.listeningMode,
    settings.noiseSuppression,
    settings.speakerGuardEnabled,
    settings.wakeWordEnabled,
    speakText,
    speechSupported,
    stopMicAmplitudeMonitor,
    transitionToSpeechEndThenIdle,
  ]);

  const clearLivePlaybackQueue = useCallback(() => {
    if (liveDrainTimerRef.current) {
      window.clearTimeout(liveDrainTimerRef.current);
      liveDrainTimerRef.current = null;
    }
    for (const src of liveActiveSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    liveActiveSourcesRef.current.clear();
    liveNextStartTimeRef.current = 0;
    isSpeakingRef.current = false;
    lastSpeechEndedAtRef.current = Date.now();
    setIsSpeaking(false);
    setSpeakerGateActive(false);
  }, []);

  const stopLiveVoice = useCallback(() => {
    if (liveOutputRafRef.current) {
      cancelAnimationFrame(liveOutputRafRef.current);
      liveOutputRafRef.current = 0;
    }
    clearLivePlaybackQueue();

    if (liveProcessorRef.current) {
      try {
        liveProcessorRef.current.disconnect();
      } catch {
        // ignore
      }
      liveProcessorRef.current.onaudioprocess = null;
      liveProcessorRef.current = null;
    }
    if (liveInputStreamRef.current) {
      liveInputStreamRef.current.getTracks().forEach((t) => t.stop());
      liveInputStreamRef.current = null;
    }
    if (liveInputCtxRef.current) {
      liveInputCtxRef.current.close().catch(() => {});
      liveInputCtxRef.current = null;
    }
    if (liveOutputCtxRef.current) {
      liveOutputCtxRef.current.close().catch(() => {});
      liveOutputCtxRef.current = null;
      liveGainNodeRef.current = null;
      liveAnalyserRef.current = null;
    }
    if (liveWsRef.current) {
      try {
        if (liveWsRef.current.readyState === WebSocket.OPEN) {
          liveWsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        liveWsRef.current.close();
      } catch {
        // ignore
      }
      liveWsRef.current = null;
    }

    liveStatusRef.current = 'idle';
    setLiveVoiceStatus('idle');
    setLiveMicActive(false);
    isListeningRef.current = false;
    setIsListening(false);
    setIsThinking(false);
    transitionToSpeechEndThenIdle();
  }, [clearLivePlaybackQueue, transitionToSpeechEndThenIdle]);

  useEffect(() => {
    return () => {
      if (liveWsRef.current) {
        try {
          liveWsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startLiveVoice = useCallback(async () => {
    if (liveStatusRef.current === 'live' || liveStatusRef.current === 'connecting') {
      stopLiveVoice();
      return;
    }

    stopMic();
    stopSpeaking();
    setErrorMsg(null);
    liveOutputTranscriptRef.current = '';
    liveInputTranscriptRef.current = '';
    liveStatusRef.current = 'connecting';
    setLiveVoiceStatus('connecting');
    setOrbState('THINKING');

    // Initialize 24kHz AudioContext for gapless Gemini Live playback
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (AudioCtx) {
      let outCtx: AudioContext;
      try {
        outCtx = new AudioCtx({ sampleRate: 24000 });
      } catch {
        outCtx = new AudioCtx();
      }
      const gain = outCtx.createGain();
      gain.gain.value = systemVolumeRef.current / 100;
      const analyser = outCtx.createAnalyser();
      analyser.fftSize = 256;
      gain.connect(analyser);
      analyser.connect(outCtx.destination);
      liveOutputCtxRef.current = outCtx;
      liveGainNodeRef.current = gain;
      liveAnalyserRef.current = analyser;
      liveNextStartTimeRef.current = 0;

      const timeData = new Float32Array(analyser.fftSize);
      const samplePlaybackAmp = () => {
        if (liveStatusRef.current === 'idle') return;
        if (isSpeakingRef.current && liveAnalyserRef.current) {
          liveAnalyserRef.current.getFloatTimeDomainData(timeData);
          setAmplitude(calculateRmsAmplitude(timeData, 3.6));
        }
        liveOutputRafRef.current = requestAnimationFrame(samplePlaybackAmp);
      };
      liveOutputRafRef.current = requestAnimationFrame(samplePlaybackAmp);
    }

    const startMicStream = async (ws: WebSocket) => {
      if (!navigator.mediaDevices?.getUserMedia || !AudioCtx) {
        setLiveMicActive(false);
        setOrbState('LISTENING');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: settings.echoCancellation,
            noiseSuppression: settings.noiseSuppression,
            autoGainControl: true,
            channelCount: 1,
          },
        });
        if (liveStatusRef.current !== 'live') {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        liveInputStreamRef.current = stream;

        let inCtx: AudioContext;
        try {
          inCtx = new AudioCtx({ sampleRate: 16000 });
        } catch {
          inCtx = new AudioCtx();
        }
        liveInputCtxRef.current = inCtx;

        const source = inCtx.createMediaStreamSource(stream);
        const processor = inCtx.createScriptProcessor(4096, 1, 1);
        liveProcessorRef.current = processor;

        let smoothedMicAmp = 0;
        processor.onaudioprocess = (ev) => {
          if (liveStatusRef.current !== 'live' || ws.readyState !== WebSocket.OPEN) {
            return;
          }
          const rawChannel = ev.inputBuffer.getChannelData(0);
          const amp = calculateRmsAmplitude(rawChannel, 3.4);

          // Speaker Echo Guard + Smart Barge-In:
          // Prevent soft speaker echo loops, while allowing intentional human barge-in when echoCancellation is enabled
          if (speakerGuardRef.current) {
            const timeSinceSpeech = Date.now() - lastSpeechEndedAtRef.current;
            const isCoolingDown = lastSpeechEndedAtRef.current > 0 && timeSinceSpeech < 450;
            const strongUserBargeIn = settings.echoCancellation && amp >= 0.22;
            if ((isSpeakingRef.current && !strongUserBargeIn) || isCoolingDown) {
              return;
            }
          }

          smoothedMicAmp = smoothAmplitude(smoothedMicAmp, amp);
          if (!isSpeakingRef.current) {
            setAmplitude(smoothedMicAmp);
          }

          const downsampled = downsampleFloat32(rawChannel, inCtx.sampleRate, 16000);
          const b64 = float32ToPcm16Base64(downsampled);
          ws.send(JSON.stringify({ type: 'audio', audio: b64 }));
        };

        source.connect(processor);
        processor.connect(inCtx.destination);
        setLiveMicActive(true);
        isListeningRef.current = true;
        setIsListening(true);
        setOrbState('LISTENING');
      } catch {
        // Keep session live for text-to-live fallback if hardware mic is unavailable/denied
        setLiveMicActive(false);
        isListeningRef.current = false;
        setIsListening(false);
        setOrbState('LISTENING');
      }
    };

    const ws = new WebSocket(buildLiveWsUrl(window.location.protocol, window.location.host));
    liveWsRef.current = ws;

    ws.onopen = () => {
      const voiceName = selectLiveVoiceName(settings);
      const baseInstr = buildSystemInstruction(
        settings,
        [],
        markedLocationIdsRef.current,
        buildInvisibleRecallBlock(''),
        liveGeoLocationRef.current,
        liveWeatherBlockRef.current
      );
      ws.send(
        JSON.stringify({
          type: 'start',
          voiceName,
          systemInstruction: `${baseInstr}\nKeep spoken Live Voice replies concise, natural, and conversational like ChatGPT Voice. Yield immediately if the user interrupts.`,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          data?: string;
          text?: string;
          message?: string;
        };

        if (msg.type === 'session_open') {
          liveStatusRef.current = 'live';
          setLiveVoiceStatus('live');
          setReplyText(
            settings.language === 'bn'
              ? 'ASTRA 6.3 লাইভ ভয়েস সংযুক্ত। এখন কথা বলুন বা নিচে লিখুন।'
              : settings.language === 'hi'
                ? 'ASTRA 6.3 लाइव वॉइस कनेक्ट हो गया है। बोलें या नीचे लिखें।'
                : 'ASTRA 6.3 Live Voice connected. Speak naturally or type below.'
          );
          startMicStream(ws);
          return;
        }

        if (msg.type === 'inputTranscript' && msg.text) {
          if (isSpeakingRef.current) {
            clearLivePlaybackQueue();
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            setOrbState('LISTENING');
          }
          liveInputTranscriptRef.current = `${liveInputTranscriptRef.current} ${msg.text}`.trim();
          setTranscript(liveInputTranscriptRef.current);
          if (
            isWeatherQueryText(liveInputTranscriptRef.current) ||
            isNewsOrLiveUpdateQueryText(liveInputTranscriptRef.current)
          ) {
            void refreshLiveLocationAndWeather(false);
          }
          const nowTs = Date.now();
          const hasDateHint = extractQueryDateKeys(liveInputTranscriptRef.current, nowTs).length > 0;
          if (
            ws.readyState === WebSocket.OPEN &&
            (hasDateHint || nowTs - lastLiveMemoryPushAtRef.current > 1200)
          ) {
            lastLiveMemoryPushAtRef.current = nowTs;
            const liveInstr = buildSystemInstruction(
              settings,
              [],
              markedLocationIdsRef.current,
              buildInvisibleRecallBlock(liveInputTranscriptRef.current),
              liveGeoLocationRef.current,
              liveWeatherBlockRef.current
            );
            ws.send(
              JSON.stringify({
                type: 'context_update',
                systemInstruction: `${liveInstr}\nKeep spoken Live Voice replies concise, natural, and conversational.`,
              })
            );
          }
          return;
        }

        if (msg.type === 'outputTranscript' && msg.text) {
          liveOutputTranscriptRef.current = `${liveOutputTranscriptRef.current}${msg.text}`;
          setReplyText(liveOutputTranscriptRef.current.trim());
          setIsThinking(false);
          return;
        }

        if (msg.type === 'audio' && msg.data && liveOutputCtxRef.current && liveGainNodeRef.current) {
          const outCtx = liveOutputCtxRef.current;
          if (outCtx.state === 'suspended') {
            outCtx.resume().catch(() => {});
          }
          const floats = pcm16Base64ToFloat32(msg.data);
          if (floats.length === 0) return;

          const buffer = outCtx.createBuffer(1, floats.length, 24000);
          buffer.getChannelData(0).set(floats);

          const source = outCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(liveGainNodeRef.current);

          // Clear any pending drain timer since incoming audio is still streaming
          if (liveDrainTimerRef.current) {
            window.clearTimeout(liveDrainTimerRef.current);
            liveDrainTimerRef.current = null;
          }

          // Smooth jitter-free scheduling:
          // If queue is fresh or ran out, give a tiny 70ms buffer.
          // Otherwise, schedule adjacent chunks seamlessly back-to-back with 0 gap!
          const isFreshOrUnderrun = liveNextStartTimeRef.current <= outCtx.currentTime;
          const startAt = isFreshOrUnderrun
            ? outCtx.currentTime + 0.07
            : liveNextStartTimeRef.current;

          liveNextStartTimeRef.current = startAt + buffer.duration;
          liveActiveSourcesRef.current.add(source);

          if (!isSpeakingRef.current) {
            isSpeakingRef.current = true;
            setIsSpeaking(true);
            setIsThinking(false);
            setOrbState('SPEAKING');
            if (speakerGuardRef.current) {
              setSpeakerGateActive(true);
            }
          }

          source.onended = () => {
            liveActiveSourcesRef.current.delete(source);
            if (liveActiveSourcesRef.current.size === 0 && liveStatusRef.current === 'live') {
              if (liveDrainTimerRef.current) {
                window.clearTimeout(liveDrainTimerRef.current);
              }
              // Wait 350ms to ensure no trailing audio packets before returning to listening
              liveDrainTimerRef.current = window.setTimeout(() => {
                if (liveActiveSourcesRef.current.size === 0 && liveStatusRef.current === 'live') {
                  isSpeakingRef.current = false;
                  lastSpeechEndedAtRef.current = Date.now();
                  setIsSpeaking(false);
                  setOrbState('LISTENING');
                  window.setTimeout(() => setSpeakerGateActive(false), 350);
                }
              }, 350);
            }
          };

          source.start(startAt);
          return;
        }

        if (msg.type === 'interrupted') {
          clearLivePlaybackQueue();
          liveOutputTranscriptRef.current = '';
          if (liveStatusRef.current === 'live') {
            setOrbState('LISTENING');
          }
          return;
        }

        if (msg.type === 'turnComplete') {
          setIsThinking(false);
          const turnTs = Date.now();
          const spokenUser = liveInputTranscriptRef.current.trim();
          const spokenAssistant = liveOutputTranscriptRef.current.trim();
          if (spokenUser) {
            recordInvisibleEntry('user', spokenUser, turnTs, settings.language);
            const liveIntent = parseVoiceIntent(spokenUser);
            if (liveIntent.type !== 'ai_query') {
              void executeLocalVoiceIntent(liveIntent, spokenUser);
            }
          }
          if (spokenAssistant) {
            const assistantMsg: ChatMessage = {
              id: `msg-a-live-${turnTs}`,
              role: 'assistant',
              text: spokenAssistant,
              timestamp: turnTs + 1,
              language: settings.language,
            };
            setMessages((prev) => [...prev, assistantMsg]);
            recordInvisibleEntry('assistant', spokenAssistant, turnTs + 1, settings.language);
          }
          liveInputTranscriptRef.current = '';
          liveOutputTranscriptRef.current = '';
          return;
        }

        if (msg.type === 'error') {
          setErrorMsg(msg.message || 'Live voice session encountered an error.');
          liveStatusRef.current = 'error';
          setLiveVoiceStatus('error');
          setIsThinking(false);
          stopLiveVoice();
          return;
        }

        if (msg.type === 'closed') {
          if (liveStatusRef.current !== 'idle') {
            stopLiveVoice();
          }
        }
      } catch {
        // ignore malformed websocket payload
      }
    };

    ws.onerror = () => {
      setErrorMsg('Unable to connect to Gemini Live Voice WebSocket.');
      liveStatusRef.current = 'error';
      setLiveVoiceStatus('error');
      stopLiveVoice();
    };
  }, [
    buildInvisibleRecallBlock,
    clearLivePlaybackQueue,
    executeLocalVoiceIntent,
    recordInvisibleEntry,
    refreshLiveLocationAndWeather,
    settings,
    stopLiveVoice,
    stopMic,
    stopSpeaking,
  ]);

  const toggleMic = useCallback(() => {
    if (liveStatusRef.current === 'live' || liveStatusRef.current === 'connecting') {
      stopLiveVoice();
      return;
    }
    if (isListening) {
      continuousRef.current = false;
      stopMic();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopLiveVoice, stopMic]);

  const handleTriggerWakeWord = useCallback(() => {
    setOrbState('LISTENING');
    setTranscript('Hey Master');
    const langGreeting = getLanguageConfig(settings.language).greeting;
    setReplyText(langGreeting);
    speakText(
      settings.language === 'bn'
        ? 'হ্যাঁ, আমি শুনছি। বলুন কীভাবে সাহায্য করতে পারি?'
        : settings.language === 'hi'
          ? 'हाँ, मैं सुन रही हूँ। बताइए मैं आपकी क्या मदद कर सकती हूँ?'
          : 'Yes, I am listening. How can I assist you?'
    );
  }, [settings.language, speakText]);

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setDevice((prev) => ({ ...prev, notificationPermission: perm }));
  };

  const handleSendTestNotification = () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('World Master Pro Max AI', {
        body: 'Voice and system notifications are active.',
      });
    }
  };

  const handleRequestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setDevice((p) => ({ ...p, micPermission: 'granted' }));
    } catch {
      setDevice((p) => ({ ...p, micPermission: 'denied' }));
    }
  };

  const themeBackdrop =
    settings.theme === 'violet-pulse'
      ? 'radial-gradient(circle at 18% 12%, rgba(168, 85, 247, 0.22), transparent 42%), radial-gradient(circle at 84% 18%, rgba(59, 130, 246, 0.18), transparent 45%), #060714'
      : settings.theme === 'aurora-cobalt'
        ? 'radial-gradient(circle at 18% 12%, rgba(45, 212, 191, 0.18), transparent 42%), radial-gradient(circle at 84% 18%, rgba(56, 189, 248, 0.22), transparent 45%), #060714'
        : 'radial-gradient(circle at 18% 12%, rgba(34, 211, 238, 0.18), transparent 40%), radial-gradient(circle at 82% 16%, rgba(168, 85, 247, 0.22), transparent 45%), radial-gradient(circle at 50% 90%, rgba(37, 99, 235, 0.16), transparent 50%), #060714';

  return (
    <div
      className="min-h-screen flex flex-col text-slate-100 pb-6"
      style={{
        background: themeBackdrop,
      }}
    >
      {/* Viewport Brightness Control Overlay (avoids CSS filter breaking position:fixed on mobile nav) */}
      {device.brightness < 100 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black pointer-events-none transition-opacity duration-150"
          style={{ opacity: Math.max(0, Math.min(0.65, (100 - device.brightness) / 100)) }}
        />
      )}
      {/* Screen Torch Mode Fallback Overlay */}
      {device.flashlightOn && device.flashlightMode === 'screen-torch' && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6 text-slate-900">
          <Flashlight className="h-12 w-12 mb-4" />
          <p className="text-lg font-bold">Screen Torch Active</p>
          <p className="text-sm text-slate-600 mt-1 mb-6 text-center max-w-xs">
            Hardware camera flash is unavailable in this browser, so high-luminance screen illumination is active.
          </p>
          <button
            type="button"
            onClick={handleToggleFlashlight}
            className="min-h-[48px] rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white cursor-pointer"
          >
            Turn Off Torch
          </button>
        </div>
      )}

      {/* Top Persistent Direct Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060714]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="open-nav-drawer"
              aria-label="Open menu"
              onClick={() => setIsNavMenuOpen(true)}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Menu className="h-4 w-4 text-cyan-300" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <button
              type="button"
              data-testid="header-back-button"
              aria-label="Go back"
              disabled={screen === 'home' && screenHistory.length === 0}
              onClick={handleGoBack}
              className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                screen === 'home' && screenHistory.length === 0
                  ? 'border-white/8 bg-white/[0.02] text-slate-600 cursor-not-allowed'
                  : 'border-white/15 bg-white/5 text-white hover:bg-white/10 cursor-pointer'
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden md:inline">Back</span>
            </button>

            <button
              type="button"
              data-testid="header-home-button"
              aria-label="Go to Home"
              onClick={() => navigateToScreen('home')}
              className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'home'
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                  : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
              }`}
            >
              <Home className="h-4 w-4 text-cyan-300" />
              <span className="hidden sm:inline">Home</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToScreen('home')}
              className="ml-1 truncate font-display text-sm sm:text-base lg:text-lg font-bold tracking-tight text-white cursor-pointer"
            >
              World Master Pro AI 6.3
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton onOpenApkCenter={() => navigateToScreen('install-apps')} />
            <button
              type="button"
              data-testid="header-settings-button"
              aria-label="Open Settings"
              onClick={() => navigateToScreen(screen === 'settings' ? 'home' : 'settings')}
              className={`min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'settings'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
              }`}
            >
              <SettingsIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Workspace Screen */}
      <main className="flex-1">
        {screen === 'home' && (
          <HomeHub
            orbState={orbState}
            amplitude={amplitude}
            settings={settings}
            markedLocationIds={markedLocationIds}
            isListening={isListening}
            isSpeaking={isSpeaking}
            isThinking={isThinking}
            liveVoiceStatus={liveVoiceStatus}
            liveMicActive={liveMicActive}
            errorMsg={errorMsg}
            speechSupported={speechSupported}
            onToggleMark={handleToggleMark}
            onClearMarks={handleClearMarks}
            onToggleMic={toggleMic}
            onToggleLiveVoice={startLiveVoice}
            onStopSpeaking={stopSpeaking}
            onUpdateSettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onOpenProfilesModal={() => setIsProfilesModalOpen(true)}
            onNavigate={navigateToScreen}
            onSubmitStudioPrompt={(submission) => {
              const targetTab =
                submission.resolvedIntent === 'code-program'
                  ? 'code'
                  : submission.resolvedIntent === 'custom-ai'
                    ? 'agent'
                    : 'maker';
              setInitialStudioMode(targetTab);
              setPendingStudioPrompt({ id: Date.now(), submission });
              navigateToScreen('ai-studio');
            }}
            latestUserText={transcript}
            onSpeakText={speakText}
            onSpeakVoice={(payload) => {
              void speakText(payload.text, {
                voiceId: payload.voiceId,
                speechRate: payload.speechRate,
                pitch: payload.pitch,
                style: payload.style,
              });
            }}
            externalGlobeCommand={externalGlobeCommand}
            onExternalCommandHandled={handleExternalGlobeCommandHandled}
          />
        )}

        {screen === 'orb' && (
          <VoiceOrbStudio
            orbState={orbState}
            amplitude={amplitude}
            activeTheme={orbTheme}
            savedThemes={savedOrbThemes}
            onSelectState={(st) => {
              setOrbState(st);
              if (st === 'SPEAKING' || st === 'LISTENING') {
                setAmplitude((prev) => (prev > 0.15 ? prev : 0.6));
              } else {
                setAmplitude(0);
              }
            }}
            onUpdateTheme={(patch) =>
              setOrbTheme((prev) => ({ ...prev, ...patch }))
            }
            onApplyTheme={(theme) => setOrbTheme(theme)}
            onDeleteCustomTheme={(id) =>
              setSavedOrbThemes((prev) => prev.filter((t) => t.id !== id))
            }
          />
        )}

        {screen === 'chat' && (
          <ChatPanel
            messages={messages}
            settings={settings}
            isThinking={isThinking}
            isListening={isListening}
            errorMsg={errorMsg}
            onSendMessage={(text) => handlePromptSubmit(text, false)}
            onSpeakText={speakText}
            onToggleMic={toggleMic}
            onChangeLanguage={(language: AssistantLanguage) =>
              setSettings((prev) => ({ ...prev, language }))
            }
            onChangeModel={(model) =>
              setSettings((prev) => ({
                ...prev,
                model,
                thinkingLevel: model !== 'gemini-3.5-flash-lite' ? 'high' : prev.thinkingLevel,
              }))
            }
            onChangeThinkingLevel={(thinkingLevel) =>
              setSettings((prev) => ({ ...prev, thinkingLevel }))
            }
            onClearChat={() => setMessages([])}
          />
        )}

        {screen === 'vision' && (
          <VisionPanel settings={settings} onSpeakText={speakText} />
        )}

        {screen === 'youtube' && (
          <YouTubePanel
            player={youtube}
            settings={settings}
            onReveal={(tab) =>
              setYoutube((p) => ({ ...p, isHidden: false, activeTab: tab || 'player' }))
            }
            onPlayPause={() => setYoutube((p) => ({ ...p, isPlaying: !p.isPlaying }))}
            onNext={() =>
              setYoutube((p) => {
                const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
                const next = p.queue[(idx + 1) % p.queue.length];
                return next ? { ...p, currentTrack: next, currentTimeSec: 0, isPlaying: true } : p;
              })
            }
            onPrevious={() =>
              setYoutube((p) => {
                const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
                const prevTrack = p.queue[(idx - 1 + p.queue.length) % p.queue.length];
                return prevTrack
                  ? { ...p, currentTrack: prevTrack, currentTimeSec: 0, isPlaying: true }
                  : p;
              })
            }
            onSetVolume={(vol) => {
              duckOriginalVolRef.current = null;
              setYoutube((p) => ({ ...p, isMuted: vol <= 0, volume: clampVolume(vol) }));
            }}
            onToggleMute={() => setYoutube((p) => ({ ...p, isMuted: !p.isMuted }))}
            onSelectTrack={(track) =>
              setYoutube((p) => ({
                ...p,
                currentTrack: track,
                activePlaylistId: track.playlistId,
                currentTimeSec: 0,
                isPlaying: true,
                isHidden: false,
                activeTab: 'player',
              }))
            }
            onRunQuickCommand={(cmd) => {
              void handlePromptSubmit(cmd, true);
            }}
          />
        )}

        {screen === 'tools' && (
          <ToolsPanel settings={settings} onSpeakText={speakText} />
        )}

        {screen === 'device' && (
          <DeviceControlPanel
            device={device}
            onToggleFlashlight={handleToggleFlashlight}
            onChangeBrightness={(val) =>
              setDevice((prev) => ({ ...prev, brightness: val }))
            }
            onChangeVolume={(val) =>
              setDevice((prev) => ({ ...prev, systemVolume: val }))
            }
            onRefreshTelemetry={refreshTelemetry}
            onRequestNotifications={handleRequestNotifications}
            onSendTestNotification={handleSendTestNotification}
          />
        )}

        {screen === 'install-apps' && (
          <InstallAppsCenter language={settings.language} />
        )}

        {screen === 'ai-studio' && (
          <CustomAiBuilderPanel
            language={settings.language}
            defaultModel={settings.model}
            initialStudioMode={initialStudioMode}
            externalStudioSubmission={pendingStudioPrompt}
            agents={customAis}
            activeAgentId={activeCustomAiId}
            onSaveAgents={setCustomAis}
            onActivateAgent={(agent) => {
              setActiveCustomAiId(agent.id);
              setSettings((prev) => ({
                ...prev,
                language: agent.language,
                femaleVoiceId: agent.voiceId,
                model: agent.model,
                thinkingLevel: agent.thinkingLevel,
                webSearchEnabled: agent.webSearchEnabled,
              }));
              const msg =
                agent.language === 'bn'
                  ? `আপনার তৈরি "${agent.name}" এখন মূল অ্যাপে সক্রিয় করা হয়েছে।`
                  : `Activated "${agent.name}" in the main assistant.`;
              setReplyText(msg);
              void speakText(msg, { voiceId: agent.voiceId });
            }}
            onSpeakVoice={(payload) => {
              void speakText(payload.text, { voiceId: payload.voiceId });
            }}
          />
        )}

        {screen === 'premium' && (
          <PremiumPanel
            settings={settings}
            onTogglePreview={(enabled) =>
              setSettings((prev) => ({ ...prev, proMaxPreview: enabled }))
            }
            onApplySettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onNavigate={navigateToScreen}
            onOpenYouTubeAutomation={() =>
              setYoutube((p) => ({ ...p, isHidden: false, activeTab: 'automation' }))
            }
          />
        )}

        {screen === 'settings' && (
          <SettingsPanel
            settings={settings}
            onUpdateSettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onSpeakVoice={(payload) => {
              void speakText(payload.text, {
                voiceId: payload.voiceId,
                speechRate: payload.speechRate,
                pitch: payload.pitch,
                style: payload.style,
              });
            }}
            device={device}
            onUpdateDevice={(patch) =>
              setDevice((prev) => ({ ...prev, ...patch }))
            }
            onOpenYouTubeFullControl={(tab) =>
              setYoutube((p) => ({ ...p, isHidden: false, activeTab: tab || 'player' }))
            }
          />
        )}
      </main>
      <FemaleProfilesModal
        settings={settings}
        isOpen={isProfilesModalOpen}
        onClose={() => setIsProfilesModalOpen(false)}
        onUpdateSettings={(patch) =>
          setSettings((prev) => ({ ...prev, ...patch }))
        }
        onSpeakVoice={(payload) => {
          void speakText(payload.text, {
            voiceId: payload.voiceId,
            speechRate: payload.speechRate,
            pitch: payload.pitch,
            style: payload.style,
          });
        }}
      />
      <NavigationDrawer
        isOpen={isNavMenuOpen}
        activeScreen={screen}
        canGoBack={screenHistory.length > 0 || screen !== 'home'}
        onClose={() => setIsNavMenuOpen(false)}
        onNavigate={navigateToScreen}
        onGoBack={handleGoBack}
      />
      <a
        ref={mainYoutubeAnchorRef}
        href="https://www.youtube.com"
        target="_blank"
        rel="noopener noreferrer"
        className="hidden"
        aria-hidden="true"
      />
      <HiddenYouTubeDock
        player={youtube}
        settings={settings}
        device={device}
        isListening={isListening}
        onReveal={(tab) =>
          setYoutube((p) => ({ ...p, isHidden: false, activeTab: tab || p.activeTab || 'player' }))
        }
        onHide={() =>
          setYoutube((p) => ({
            ...p,
            isHidden: true,
            isPlaying: settings.youtubeBackgroundPlay === false ? false : p.isPlaying,
          }))
        }
        onChangeTab={(tab) => setYoutube((p) => ({ ...p, activeTab: tab }))}
        onPlayPause={() => setYoutube((p) => ({ ...p, isPlaying: !p.isPlaying }))}
        onNext={() =>
          setYoutube((p) => {
            const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
            let nextIdx = (idx + 1) % p.queue.length;
            if (p.isShuffle && p.queue.length > 1) {
              const rand = Math.floor(Math.random() * p.queue.length);
              nextIdx = rand === idx ? (idx + 1) % p.queue.length : rand;
            }
            const next = p.queue[nextIdx];
            return { ...p, currentTrack: next, currentTimeSec: 0, isPlaying: true };
          })
        }
        onPrevious={() =>
          setYoutube((p) => {
            const idx = p.queue.findIndex((t) => t.id === p.currentTrack.id);
            const prevTrack = p.queue[(idx - 1 + p.queue.length) % p.queue.length];
            return { ...p, currentTrack: prevTrack, currentTimeSec: 0, isPlaying: true };
          })
        }
        onSetVolume={(vol) => {
          duckOriginalVolRef.current = null;
          setYoutube((p) => ({ ...p, isMuted: vol <= 0, volume: clampVolume(vol) }));
        }}
        onToggleMute={() => setYoutube((p) => ({ ...p, isMuted: !p.isMuted }))}
        onToggleFullscreen={() =>
          setYoutube((p) => ({ ...p, isFullscreen: !p.isFullscreen }))
        }
        onSetSpeed={(rate) => setYoutube((p) => ({ ...p, playbackRate: rate }))}
        onToggleLoop={() => setYoutube((p) => ({ ...p, isLooping: !p.isLooping }))}
        onToggleShuffle={() => setYoutube((p) => ({ ...p, isShuffle: !p.isShuffle }))}
        onToggleCaptions={() =>
          setYoutube((p) => ({ ...p, captionsEnabled: !p.captionsEnabled }))
        }
        onSetQuality={(quality) => setYoutube((p) => ({ ...p, quality }))}
        onRestart={() =>
          setYoutube((p) => ({ ...p, currentTimeSec: 0, isPlaying: true }))
        }
        onToggleFavorite={(track) =>
          setYoutube((p) => {
            const existing = p.favorites ?? [];
            const exists = existing.some(
              (f) => f.videoId === track.videoId && f.id === track.id
            );
            const favorites = exists
              ? existing.filter((f) => !(f.videoId === track.videoId && f.id === track.id))
              : [track, ...existing].slice(0, 40);
            return { ...p, favorites };
          })
        }
        onEnqueueNext={(track) =>
          setYoutube((p) => {
            const rest = p.queue.filter((t) => t.id !== track.id);
            const curIdx = rest.findIndex((t) => t.id === p.currentTrack.id);
            const insertAt = curIdx >= 0 ? curIdx + 1 : 0;
            const nextQueue = [
              ...rest.slice(0, insertAt),
              track,
              ...rest.slice(insertAt),
            ];
            return { ...p, queue: nextQueue };
          })
        }
        onRemoveFromQueue={(trackId) =>
          setYoutube((p) => {
            if (p.queue.length <= 1) return p;
            const nextQueue = p.queue.filter((t) => t.id !== trackId);
            const nextCurrent =
              p.currentTrack.id === trackId ? nextQueue[0] || p.currentTrack : p.currentTrack;
            return { ...p, queue: nextQueue, currentTrack: nextCurrent };
          })
        }
        onClearQueue={() =>
          setYoutube((p) => ({ ...p, queue: [p.currentTrack] }))
        }
        onSelectCategory={(categoryId) =>
          setYoutube((p) => ({ ...p, activeCategory: categoryId }))
        }
        onSeekTo={(targetSec) =>
          setYoutube((p) => ({
            ...p,
            currentTimeSec: Math.max(0, targetSec),
          }))
        }
        onSeekDelta={(deltaSec) =>
          setYoutube((p) => ({
            ...p,
            currentTimeSec: Math.max(0, p.currentTimeSec + deltaSec),
          }))
        }
        onScrollQueue={(deltaPx) =>
          setYoutube((p) => ({
            ...p,
            scrollDelta: deltaPx,
            scrollNonce: Date.now(),
          }))
        }
        onSelectTrack={(track) =>
          setYoutube((p) => ({
            ...p,
            currentTrack: track,
            activePlaylistId: track.playlistId,
            currentTimeSec: 0,
            isPlaying: true,
          }))
        }
        onSearchResults={(tracks, queryLabel) =>
          setYoutube((p) => ({
            ...p,
            activePlaylistId: undefined,
            searchHistory: queryLabel
              ? [queryLabel, ...(p.searchHistory ?? []).filter((h) => h !== queryLabel)].slice(0, 12)
              : p.searchHistory,
            queue: [...tracks, ...p.queue.slice(0, 6)],
          }))
        }
        onVoiceSearch={toggleMic}
        onSetSleepTimer={(minutes) =>
          setYoutube((p) => ({
            ...p,
            sleepTimerEndsAt: minutes > 0 ? Date.now() + minutes * 60_000 : null,
          }))
        }
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onUpdateDevice={(patch) => setDevice((prev) => ({ ...prev, ...patch }))}
        onRunQuickCommand={(cmd) => {
          void handlePromptSubmit(cmd, true);
        }}
        onOpenAppSettings={() => navigateToScreen('settings')}
        onDismissMainLink={() =>
          setYoutube((p) => ({ ...p, openMainYouTubeUrl: undefined }))
        }
        onUpdateProgress={(currentSec, durationSec) =>
          setYoutube((p) => ({
            ...p,
            currentTimeSec: currentSec,
            durationSec,
          }))
        }
      />
      <OfflineIndicator />
    </div>
  );
}
