export type AppScreen =
  | 'home'
  | 'orb'
  | 'chat'
  | 'vision'
  | 'youtube'
  | 'tools'
  | 'device'
  | 'install-apps'
  | 'ai-studio'
  | 'premium'
  | 'settings';

export type AssistantLanguage = 'en' | 'hi' | 'bn';

export type AssistantPersona = 'angry' | 'sassy' | 'genius' | 'rural';

export type VoiceGender = 'female' | 'male';

export type VoiceEngine = 'gemini-tts' | 'browser-tts';

export type ListeningMode = 'tap' | 'continuous';

export type AssistantMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy';

export type NeonTheme = 'cyber-cyan' | 'violet-pulse' | 'aurora-cobalt';

export type FemaleStudioVoice =
  | 'Kore'
  | 'Aoede'
  | 'Leda'
  | 'Callirrhoe'
  | 'Autonoe'
  | 'Despina'
  | 'Sulafat'
  | 'Gacrux'
  | 'Vindemiatrix'
  | 'Achernar'
  | 'Laomedeia';

export type TtsModelId = 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';

export type GeminiModelId =
  | 'chatgpt-astra-6.3'
  | 'gemini-helium'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface GroundingSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  language: AssistantLanguage;
  sources?: GroundingSource[];
}

export interface MemoryItem {
  id: string;
  content: string;
  createdAt: number;
}

export type YouTubeQuality = 'default' | 'hd1080' | 'hd720' | 'large' | 'medium' | 'small';

export interface YouTubeTrack {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
  youtubeUrl: string;
  category: string;
  playlistId?: string;
}

export type YouTubeControlTab = 'player' | 'automation' | 'settings';

export interface YouTubePlayerState {
  currentTrack: YouTubeTrack;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  isFullscreen: boolean;
  isHidden: boolean;
  playbackRate: number;
  isLooping: boolean;
  isShuffle?: boolean;
  captionsEnabled?: boolean;
  quality?: YouTubeQuality;
  activePlaylistId?: string;
  activeCategory?: string;
  activeTab?: YouTubeControlTab;
  sleepTimerEndsAt?: number | null;
  currentTimeSec: number;
  durationSec: number;
  scrollDelta?: number;
  scrollNonce?: number;
  openMainYouTubeUrl?: string;
  favorites?: YouTubeTrack[];
  searchHistory?: string[];
  queue: YouTubeTrack[];
}

export interface AppSettings {
  language: AssistantLanguage;
  voiceGender: VoiceGender;
  femaleVoiceId: FemaleStudioVoice;
  maleVoiceId: 'Puck' | 'Charon';
  voiceEngine: VoiceEngine;
  ttsModel?: TtsModelId;
  speechRate: number;
  listeningMode: ListeningMode;
  wakeWordEnabled: boolean;
  wakeWordPhrase: string;
  speakerGuardEnabled: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  model: GeminiModelId;
  thinkingLevel: ThinkingLevel;
  webSearchEnabled: boolean;
  longTermMemoryConsent: boolean;
  theme: NeonTheme;
  glassIntensity: 'subtle' | 'high';
  proMaxPreview: boolean;
  assistantPersona: AssistantPersona;
  activeFemaleProfileId: string;
  micDesignId?: string;
  voiceModeId?: string;
  voiceCharacterId?: string;
  emotionMoodId?: string;
  azVoiceId?: string;
  azCardStyle?: string;
  youtubeAutoPlayNext?: boolean;
  youtubeBackgroundPlay?: boolean;
  youtubeAutoDuck?: boolean;
  youtubeVolumeStep?: number;
  youtubeScrollStep?: number;
  youtubeAutoHideSec?: number;
  youtubeShowMainBadge?: boolean;
}

export interface DeviceStatus {
  brightness: number;
  systemVolume: number;
  flashlightOn: boolean;
  flashlightMode: 'hardware' | 'screen-torch' | 'off';
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  batterySupported: boolean;
  storageUsedMb: number | null;
  storageQuotaMb: number | null;
  notificationPermission: NotificationPermission | 'unsupported';
  micPermission: 'granted' | 'denied' | 'prompt' | 'unknown';
}

export interface CustomAiAgent {
  id: string;
  name: string;
  roleTitle: string;
  language: AssistantLanguage;
  voiceId: FemaleStudioVoice;
  model: GeminiModelId;
  thinkingLevel: ThinkingLevel;
  systemPrompt: string;
  knowledgeNotes: string;
  welcomeMessage: string;
  webSearchEnabled: boolean;
  accentColor: 'cyan' | 'emerald' | 'rose' | 'amber';
  createdAt: number;
  updatedAt: number;
}

