import type { AppSettings, YouTubeTrack } from '../types/assistant';

export const STAGE_BACKDROP_IMAGE =
  '/src/assets/images/stage_cyber_sanctuary_1797835790512.jpg';

export const DEFAULT_YOUTUBE_QUEUE: YouTubeTrack[] = [
  {
    id: 'yt-1',
    videoId: '4xDzrJKXOOY',
    title: 'Synthwave Radio — Chill Cyber & Focus Beats',
    channel: 'Lofi Girl Synthwave',
    duration: 'LIVE',
    thumbnail: '/src/assets/images/yt_thumb_neural_symphony_1797835792219.jpg',
    youtubeUrl: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
    category: 'Music',
  },
  {
    id: 'yt-2',
    videoId: 'libKVRa01L8',
    title: 'Solar System 101 — Deep Space Visual Tour',
    channel: 'National Geographic',
    duration: '04:11',
    thumbnail: '/src/assets/images/yt_thumb_cosmos_doc_1797835793564.jpg',
    youtubeUrl: 'https://www.youtube.com/watch?v=libKVRa01L8',
    category: 'Science',
  },
  {
    id: 'yt-3',
    videoId: 'jfKfPfyJRdk',
    title: 'Midnight Rain & Study Beats — Focus Stream',
    channel: 'Lofi Girl',
    duration: 'LIVE',
    thumbnail: '/src/assets/images/yt_thumb_tokyo_rain_1797835794476.jpg',
    youtubeUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    category: 'Ambient',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  voiceGender: 'female',
  femaleVoiceId: 'Kore',
  maleVoiceId: 'Puck',
  voiceEngine: 'gemini-tts',
  ttsModel: 'gemini-3.8-flash-tts',
  speechRate: 1.0,
  listeningMode: 'tap',
  wakeWordEnabled: true,
  wakeWordPhrase: 'Hey Master',
  speakerGuardEnabled: true,
  noiseSuppression: true,
  echoCancellation: true,
  model: 'chatgpt-astra-6.3',
  thinkingLevel: 'high',
  webSearchEnabled: true,
  longTermMemoryConsent: false,
  theme: 'cyber-cyan',
  glassIntensity: 'high',
  proMaxPreview: false,
  assistantPersona: 'genius',
  activeFemaleProfileId: 'profile-1',
  micDesignId: 'cyber-orb',
  voiceModeId: 'balanced-core',
  youtubeAutoPlayNext: true,
  youtubeBackgroundPlay: true,
  youtubeAutoDuck: true,
  youtubeVolumeStep: 15,
  youtubeScrollStep: 260,
  youtubeAutoHideSec: 0,
  youtubeShowMainBadge: true,
};

export interface CapabilityRow {
  feature: string;
  browserStatus: 'Live Now' | 'Partial / Hardware-Dependent' | 'Android APK Required';
  detail: string;
  androidApi: string;
}

export const PLATFORM_CAPABILITY_MATRIX: CapabilityRow[] = [
  {
    feature: '3D Procedural Voice Orb & Waveform',
    browserStatus: 'Live Now',
    detail: '60fps volumetric orb, orbital rings, particles, and real-time audio-driven waveform.',
    androidApi: 'Android Canvas / OpenGL + AudioRecord',
  },
  {
    feature: 'Gemini AI Chat, Vision & Search',
    browserStatus: 'Live Now',
    detail: 'Server-side @google/genai Interactions API with Google Search grounding & multimodal input.',
    androidApi: 'Backend Proxy / Google GenAI SDK',
  },
  {
    feature: 'Multilingual Voice (EN / HI / BN)',
    browserStatus: 'Live Now',
    detail: 'Web Speech API STT + Gemini 3.8 Flash TTS Realistic Female Voices + speaker echo gating.',
    androidApi: 'SpeechRecognizer + TextToSpeech',
  },
  {
    feature: 'YouTube Player & Voice Control',
    browserStatus: 'Live Now',
    detail: 'Embedded YouTube IFrame API controls, Gemini voice search, and external YouTube launch.',
    androidApi: 'YouTube Android Player / Intent',
  },
  {
    feature: 'Battery & Storage Telemetry',
    browserStatus: 'Partial / Hardware-Dependent',
    detail: 'Reads navigator.getBattery() and navigator.storage.estimate() where supported by Chromium.',
    androidApi: 'BatteryManager + StorageStatsManager',
  },
  {
    feature: 'Flashlight / Torch & Brightness',
    browserStatus: 'Partial / Hardware-Dependent',
    detail: 'Camera rear-torch constraint when available plus viewport screen-torch & brightness filter.',
    androidApi: 'CameraManager.setTorchMode + WRITE_SETTINGS',
  },
  {
    feature: 'Background Wake Word ("Hey Master")',
    browserStatus: 'Partial / Hardware-Dependent',
    detail: 'Active while app tab is open and mic granted; background always-on requires native service.',
    androidApi: 'ForegroundService + Porcupine/SpeechRecognizer',
  },
  {
    feature: 'System App Launch & Accessibility',
    browserStatus: 'Android APK Required',
    detail: 'Browser security sandbox restricts launching arbitrary installed apps or cross-app UI taps.',
    androidApi: 'PackageManager + AccessibilityService',
  },
];
