import type { YouTubeQuality, YouTubeTrack } from '../types/assistant';

export const YOUTUBE_FAVORITES_STORAGE_KEY = 'wm_youtube_favorites_v1';
export const YOUTUBE_HISTORY_STORAGE_KEY = 'wm_youtube_search_history_v1';
export const DEFAULT_YT_FALLBACK_THUMB =
  '/src/assets/images/yt_thumb_neural_symphony_1797835792219.jpg';

export interface YouTubeCategoryFeed {
  id: string;
  labelEn: string;
  labelBn: string;
  query: string;
  categoryHint?: string;
}

export const YOUTUBE_CATEGORY_FEEDS: YouTubeCategoryFeed[] = [
  {
    id: 'trending',
    labelEn: 'Trending',
    labelBn: 'ট্রেন্ডিং',
    query: 'Trending popular YouTube videos today India Bengal',
    categoryHint: 'trending',
  },
  {
    id: 'bangla-hits',
    labelEn: 'Bangla Songs',
    labelBn: 'বাংলা গান',
    query: 'Latest hit Bengali romantic and Arijit Singh songs',
    categoryHint: 'music',
  },
  {
    id: 'hindi-music',
    labelEn: 'Hindi Hits',
    labelBn: 'হিন্দি হিটস',
    query: 'Latest Bollywood hit songs playlist',
    categoryHint: 'music',
  },
  {
    id: 'live-news',
    labelEn: 'Live News',
    labelBn: 'লাইভ নিউজ',
    query: 'ABP Ananda Zee 24 Ghanta Bangla Live News today',
    categoryHint: 'live',
  },
  {
    id: 'shorts',
    labelEn: 'Shorts',
    labelBn: 'শর্টস',
    query: 'Popular viral YouTube Shorts Bengali Hindi',
    categoryHint: 'shorts',
  },
  {
    id: 'tech-ai',
    labelEn: 'Tech & AI',
    labelBn: 'টেক ও AI',
    query: 'Latest AI technology breakthrough review YouTube',
    categoryHint: 'technology',
  },
  {
    id: 'podcasts',
    labelEn: 'Podcasts',
    labelBn: 'পডকাস্ট',
    query: 'Best Bengali and Hindi knowledge podcast interview',
    categoryHint: 'podcast',
  },
  {
    id: 'sports',
    labelEn: 'Cricket & Sports',
    labelBn: 'ক্রিকেট',
    query: 'India cricket match highlights YouTube',
    categoryHint: 'sports',
  },
];

export const YOUTUBE_QUALITY_OPTIONS: Array<{ id: YouTubeQuality; label: string }> = [
  { id: 'default', label: 'Auto' },
  { id: 'hd1080', label: '1080p HD' },
  { id: 'hd720', label: '720p HD' },
  { id: 'large', label: '480p' },
  { id: 'medium', label: '360p' },
  { id: 'small', label: '240p' },
];

export interface ParsedYouTubeInput {
  isDirectMedia: boolean;
  videoId: string;
  playlistId: string;
  youtubeUrl: string;
}

export function parseYouTubeUrlOrId(rawInput: string): ParsedYouTubeInput | null {
  const clean = rawInput.trim();
  if (!clean) return null;

  // Bare 11-character YouTube Video ID
  if (/^[A-Za-z0-9_-]{11}$/.test(clean)) {
    return {
      isDirectMedia: true,
      videoId: clean,
      playlistId: '',
      youtubeUrl: `https://www.youtube.com/watch?v=${clean}`,
    };
  }

  // Must look like a YouTube URL/domain to parse directly
  if (!/(?:youtube\.com|youtu\.be)/i.test(clean)) {
    return null;
  }

  const videoMatch =
    /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([A-Za-z0-9_-]{11})/i.exec(
      clean
    );
  const listMatch = /[?&]list=([A-Za-z0-9_-]{10,})/i.exec(clean);

  const videoId = videoMatch?.[1] ?? '';
  const playlistId = listMatch?.[1] ?? '';
  if (!videoId && !playlistId) return null;

  const youtubeUrl = videoId
    ? `https://www.youtube.com/watch?v=${videoId}${playlistId ? `&list=${playlistId}` : ''}`
    : `https://www.youtube.com/playlist?list=${playlistId}`;

  return {
    isDirectMedia: true,
    videoId,
    playlistId,
    youtubeUrl,
  };
}

export function buildYouTubeThumbnail(videoId?: string, fallback?: string): string {
  if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }
  return fallback || DEFAULT_YT_FALLBACK_THUMB;
}

export function loadSavedYouTubeFavorites(): YouTubeTrack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(YOUTUBE_FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

export function saveYouTubeFavorites(items: YouTubeTrack[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      YOUTUBE_FAVORITES_STORAGE_KEY,
      JSON.stringify(items.slice(0, 40))
    );
  } catch {
    // ignore quota errors
  }
}

export function loadYouTubeSearchHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(YOUTUBE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export function saveYouTubeSearchHistory(history: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      YOUTUBE_HISTORY_STORAGE_KEY,
      JSON.stringify(history.slice(0, 12))
    );
  } catch {
    // ignore quota errors
  }
}
