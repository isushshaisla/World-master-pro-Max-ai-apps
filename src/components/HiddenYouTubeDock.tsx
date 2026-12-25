import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  EyeOff,
  FastForward,
  Heart,
  History,
  ListMusic,
  Maximize2,
  Mic,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Plus,
  Repeat,
  Rewind,
  RotateCcw,
  Search,
  Settings2,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  DeviceStatus,
  YouTubeControlTab,
  YouTubePlayerState,
  YouTubeQuality,
  YouTubeTrack,
} from '../types/assistant';
import {
  buildYouTubeThumbnail,
  parseYouTubeUrlOrId,
  YOUTUBE_CATEGORY_FEEDS,
  YOUTUBE_QUALITY_OPTIONS,
} from '../utils/youtubeControl';

interface HiddenYouTubeDockProps {
  player: YouTubePlayerState;
  settings: AppSettings;
  device: DeviceStatus;
  isListening: boolean;
  onReveal: (tab?: YouTubeControlTab) => void;
  onHide: () => void;
  onChangeTab: (tab: YouTubeControlTab) => void;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSetVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onSetSpeed: (rate: number) => void;
  onToggleLoop: () => void;
  onToggleShuffle: () => void;
  onToggleCaptions?: () => void;
  onSetQuality?: (quality: YouTubeQuality) => void;
  onRestart?: () => void;
  onToggleFavorite?: (track: YouTubeTrack) => void;
  onEnqueueNext?: (track: YouTubeTrack) => void;
  onRemoveFromQueue?: (trackId: string) => void;
  onClearQueue?: () => void;
  onSelectCategory?: (categoryId: string) => void;
  onSeekTo: (targetSec: number) => void;
  onSeekDelta: (deltaSec: number) => void;
  onScrollQueue: (deltaPx: number) => void;
  onSelectTrack: (track: YouTubeTrack) => void;
  onSearchResults: (tracks: YouTubeTrack[], queryLabel?: string) => void;
  onVoiceSearch: () => void;
  onSetSleepTimer: (minutes: number) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateDevice: (patch: Partial<Pick<DeviceStatus, 'brightness' | 'systemVolume'>>) => void;
  onRunQuickCommand: (cmd: string) => void;
  onOpenAppSettings: () => void;
  onDismissMainLink?: () => void;
  onUpdateProgress?: (currentSec: number, durationSec: number) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const VOLUME_PRESETS = [10, 25, 30, 50, 75, 100];
const SLEEP_TIMER_PRESETS = [0, 15, 30, 45, 60];

function formatTimeMMSS(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export const HiddenYouTubeDock: React.FC<HiddenYouTubeDockProps> = ({
  player,
  settings,
  device,
  isListening,
  onReveal,
  onHide,
  onChangeTab,
  onPlayPause,
  onNext,
  onPrevious,
  onSetVolume,
  onToggleMute,
  onToggleFullscreen,
  onSetSpeed,
  onToggleLoop,
  onToggleShuffle,
  onToggleCaptions,
  onSetQuality,
  onRestart,
  onToggleFavorite,
  onEnqueueNext,
  onRemoveFromQueue,
  onClearQueue,
  onSelectCategory,
  onSeekTo,
  onSeekDelta,
  onScrollQueue,
  onSelectTrack,
  onSearchResults,
  onVoiceSearch,
  onSetSleepTimer,
  onUpdateSettings,
  onUpdateDevice,
  onRunQuickCommand,
  onOpenAppSettings,
  onDismissMainLink,
  onUpdateProgress,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [exactVolInput, setExactVolInput] = useState(String(player.volume));
  const [theaterWide, setTheaterWide] = useState(false);
  const [listMode, setListMode] = useState<'queue' | 'favorites'>('queue');
  const [copiedLink, setCopiedLink] = useState(false);

  // Automation macro builder inputs
  const [autoQuery, setAutoQuery] = useState('');
  const [autoVolume, setAutoVolume] = useState(35);
  const [autoHideAfterRun, setAutoHideAfterRun] = useState(true);
  const [autoSleepMin, setAutoSleepMin] = useState(0);
  const [autoRunning, setAutoRunning] = useState(false);
  const [remainingTimerSec, setRemainingTimerSec] = useState<number>(0);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const queueContainerRef = useRef<HTMLDivElement>(null);
  const lastSeekTimeRef = useRef<number>(0);

  const isBn = settings.language === 'bn';
  const activeTab: YouTubeControlTab = player.activeTab || 'player';
  const autoPlayNext = settings.youtubeAutoPlayNext !== false;
  const favorites = player.favorites ?? [];
  const searchHistory = player.searchHistory ?? [];
  const isCurrentFavorite = favorites.some(
    (f) => f.videoId === player.currentTrack.videoId && f.id === player.currentTrack.id
  );

  useEffect(() => {
    setExactVolInput(String(player.volume));
  }, [player.volume]);

  // Countdown tick for display when sleep timer is active
  useEffect(() => {
    if (!player.sleepTimerEndsAt) {
      setRemainingTimerSec(0);
      return undefined;
    }
    const updateRem = () => {
      const diff = Math.max(0, Math.ceil((player.sleepTimerEndsAt! - Date.now()) / 1000));
      setRemainingTimerSec(diff);
    };
    updateRem();
    const id = window.setInterval(updateRem, 1000);
    return () => window.clearInterval(id);
  }, [player.sleepTimerEndsAt]);

  const sendYouTubeCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({
        event: 'command',
        func,
        args,
      }),
      '*'
    );
  };

  // Listen to YouTube IFrame postMessage telemetry (progress, end -> loop or next)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      if (!event.origin.includes('youtube.com')) return;
      try {
        const payload = JSON.parse(event.data) as {
          event?: string;
          info?: {
            currentTime?: number;
            duration?: number;
            playerState?: number;
          };
        };
        if (payload.info) {
          if (
            typeof payload.info.currentTime === 'number' &&
            typeof payload.info.duration === 'number'
          ) {
            lastSeekTimeRef.current = payload.info.currentTime;
            onUpdateProgress?.(payload.info.currentTime, payload.info.duration);
          }
          if (payload.info.playerState === 0) {
            if (player.isLooping) {
              sendYouTubeCommand('seekTo', [0, true]);
              sendYouTubeCommand('playVideo');
            } else if (autoPlayNext) {
              onNext();
            }
          }
        }
      } catch {
        // ignore unrelated postMessages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [autoPlayNext, onNext, onUpdateProgress, player.isLooping]);

  useEffect(() => {
    sendYouTubeCommand(player.isPlaying ? 'playVideo' : 'pauseVideo');
  }, [player.isPlaying, player.currentTrack.videoId, player.activePlaylistId]);

  useEffect(() => {
    sendYouTubeCommand(player.isMuted ? 'mute' : 'unMute');
  }, [player.isMuted]);

  useEffect(() => {
    sendYouTubeCommand('setVolume', [player.volume]);
  }, [player.volume]);

  useEffect(() => {
    sendYouTubeCommand('setPlaybackRate', [player.playbackRate]);
  }, [player.playbackRate]);

  useEffect(() => {
    if (player.quality) {
      sendYouTubeCommand('setPlaybackQuality', [player.quality]);
    }
  }, [player.quality]);

  useEffect(() => {
    if (player.captionsEnabled === true) {
      sendYouTubeCommand('loadModule', ['captions']);
      sendYouTubeCommand('setOption', ['captions', 'track', { languageCode: isBn ? 'bn' : 'en' }]);
    } else if (player.captionsEnabled === false) {
      sendYouTubeCommand('unloadModule', ['captions']);
    }
  }, [player.captionsEnabled, isBn]);

  // Apply voice/UI seek commands smoothly
  useEffect(() => {
    if (
      player.currentTimeSec >= 0 &&
      Math.abs(player.currentTimeSec - lastSeekTimeRef.current) > 1.5
    ) {
      lastSeekTimeRef.current = player.currentTimeSec;
      sendYouTubeCommand('seekTo', [player.currentTimeSec, true]);
    }
  }, [player.currentTimeSec]);

  // Smoothly scroll song queue when voice scroll commands arrive
  useEffect(() => {
    if (!player.scrollNonce || !player.scrollDelta) return;
    const container = queueContainerRef.current;
    if (container && !player.isHidden) {
      if (player.scrollDelta >= 9999) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else if (player.scrollDelta <= -9999) {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ top: player.scrollDelta, behavior: 'smooth' });
      }
    }
  }, [player.isHidden, player.scrollDelta, player.scrollNonce]);

  const handleFullscreen = async () => {
    onToggleFullscreen();
    try {
      if (!document.fullscreenElement && playerContainerRef.current) {
        await playerContainerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen permission errors
    }
  };

  // Standard YouTube Keyboard Shortcuts when Full Control overlay is open
  useEffect(() => {
    if (player.isHidden || activeTab !== 'player') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (key === ' ' || key === 'k') {
        e.preventDefault();
        onPlayPause();
      } else if (key === 'j') {
        e.preventDefault();
        onSeekDelta(-10);
      } else if (key === 'l') {
        e.preventDefault();
        onSeekDelta(10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeekDelta(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeekDelta(5);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onSetVolume(player.volume + 5);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onSetVolume(player.volume - 5);
      } else if (key === 'm') {
        e.preventDefault();
        onToggleMute();
      } else if (key === 'f') {
        e.preventDefault();
        void handleFullscreen();
      } else if (key === 'c') {
        e.preventDefault();
        onToggleCaptions?.();
      } else if (key === 'n') {
        e.preventDefault();
        onNext();
      } else if (key === 'p') {
        e.preventDefault();
        onPrevious();
      } else if (key === '0' || key === 'r') {
        e.preventDefault();
        if (onRestart) onRestart();
        else onSeekTo(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const executeYouTubeSearch = async (queryText: string, categoryHint?: string, categoryId?: string) => {
    const clean = queryText.trim();
    if (!clean) return null;

    // Instant direct URL / Video ID / Playlist detection
    const parsedDirect = parseYouTubeUrlOrId(clean);
    if (parsedDirect) {
      const directTrack: YouTubeTrack = {
        id: `yt-direct-${Date.now()}`,
        videoId: parsedDirect.videoId || player.currentTrack.videoId,
        playlistId: parsedDirect.playlistId || undefined,
        title: parsedDirect.playlistId
          ? 'YouTube Playlist Stream'
          : `YouTube Video (${parsedDirect.videoId})`,
        channel: 'YouTube Direct',
        duration: 'VIDEO',
        thumbnail: buildYouTubeThumbnail(parsedDirect.videoId),
        youtubeUrl: parsedDirect.youtubeUrl,
        category: 'Direct Link',
      };
      onSearchResults([directTrack], clean);
      onSelectTrack(directTrack);
      return directTrack;
    }

    const res = await fetch('/api/youtube/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: clean, model: settings.model, category: categoryHint }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Search failed.');

    const mapped: YouTubeTrack[] = (json.results || []).map(
      (item: Record<string, string>, idx: number) => ({
        id: `yt-search-${Date.now()}-${idx}`,
        videoId: item.videoId || '',
        title: item.title || clean,
        channel: item.channel || 'YouTube',
        duration: item.duration || 'Video',
        thumbnail: buildYouTubeThumbnail(item.videoId, item.thumbnail),
        youtubeUrl:
          item.youtubeUrl ||
          `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}`,
        category: categoryHint || 'Search',
      })
    );

    if (mapped.length > 0) {
      if (categoryId) onSelectCategory?.(categoryId);
      onSearchResults(mapped, clean);
      const firstPlayable = mapped.find((m) => m.videoId && m.videoId.length === 11) || mapped[0];
      onSelectTrack(firstPlayable);
      setListMode('queue');
      return firstPlayable;
    }
    return null;
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      await executeYouTubeSearch(searchQuery);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search YouTube.');
    } finally {
      setSearching(false);
    }
  };

  const handleCategoryBrowse = async (
    feedQuery: string,
    categoryHint?: string,
    categoryId?: string
  ) => {
    setSearching(true);
    setSearchError(null);
    try {
      await executeYouTubeSearch(feedQuery, categoryHint, categoryId);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to load category.');
    } finally {
      setSearching(false);
    }
  };

  const handleRunCustomAutomation = async (e: React.FormEvent) => {
    e.preventDefault();
    setAutoRunning(true);
    setSearchError(null);
    try {
      onSetVolume(autoVolume);
      if (autoSleepMin > 0) {
        onSetSleepTimer(autoSleepMin);
      }
      if (autoQuery.trim()) {
        await executeYouTubeSearch(autoQuery.trim());
      } else if (!player.isPlaying) {
        onPlayPause();
      }
      if (autoHideAfterRun) {
        onHide();
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Automation run failed.');
    } finally {
      setAutoRunning(false);
    }
  };

  const applyExactVolume = () => {
    const parsed = Number(exactVolInput);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
      onSetVolume(clamped);
      setExactVolInput(String(clamped));
    }
  };

  const handleCopyTrackLink = async () => {
    try {
      await navigator.clipboard.writeText(player.currentTrack.youtubeUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const playlistId = player.activePlaylistId || player.currentTrack.playlistId;
  const ccParam = player.captionsEnabled ? '&cc_load_policy=1' : '';
  const listParam = playlistId ? `&list=${encodeURIComponent(playlistId)}` : '';
  const embedUrl = player.currentTrack.videoId
    ? `https://www.youtube.com/embed/${player.currentTrack.videoId}?enablejsapi=1&rel=0&modestbranding=1&autoplay=${
        player.isPlaying ? 1 : 0
      }${ccParam}${listParam}`
    : playlistId
      ? `https://www.youtube.com/embed/videoseries?enablejsapi=1&list=${encodeURIComponent(
          playlistId
        )}&autoplay=${player.isPlaying ? 1 : 0}${ccParam}`
      : '';

  const showMainQuickBadge = settings.youtubeShowMainBadge !== false && Boolean(player.openMainYouTubeUrl);
  const visibleTracks = listMode === 'favorites' ? favorites : player.queue;

  return (
    <>
      {/* Strictly Icon-Only Floating YouTube Trigger when Hidden */}
      {player.isHidden && (
        <div className="fixed bottom-5 right-5 z-30 flex items-center gap-2">
          {showMainQuickBadge && player.openMainYouTubeUrl && (
            <a
              href={player.openMainYouTubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="youtube-main-quick-link"
              onClick={onDismissMainLink}
              aria-label={isBn ? 'মেইন ইউটিউব খুলুন' : 'Open Main YouTube'}
              className="h-11 inline-flex items-center gap-1.5 rounded-2xl border border-rose-400/60 bg-slate-950/90 px-3 text-xs font-bold text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.35)] hover:bg-rose-600/30"
            >
              <ExternalLink className="h-3.5 w-3.5 text-rose-300" />
              <span>{isBn ? 'মেইন ইউটিউব' : 'Main YouTube'}</span>
            </a>
          )}
          <button
            type="button"
            data-testid="youtube-hidden-icon"
            onClick={() => onReveal('player')}
            title={isBn ? 'ইউটিউব ফুল কন্ট্রোল ও অটোমেশন খুলুন' : 'Open YouTube Full Control & Automation'}
            aria-label={isBn ? 'ইউটিউব আইকন' : 'YouTube Icon'}
            className={`group relative h-14 w-14 rounded-2xl border flex items-center justify-center transition-all duration-300 cursor-pointer active:scale-95 ${
              player.isPlaying
                ? 'border-rose-400/85 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-[0_0_28px_rgba(239,68,68,0.65)]'
                : 'border-rose-500/55 bg-gradient-to-br from-[#1f070d]/95 to-[#0b0e24]/95 text-rose-500 hover:border-rose-400 hover:shadow-[0_0_22px_rgba(244,63,94,0.4)]'
            }`}
          >
            {player.isPlaying && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-2xl border border-rose-400/50 animate-ping opacity-30"
              />
            )}
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-7 w-7 relative z-10"
              fill="currentColor"
            >
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
            </svg>
          </button>
        </div>
      )}

      {/* Persistent Single IFrame Host + Revealed Main Automation YouTube Full Control Screen */}
      <div
        data-testid={player.isHidden ? 'youtube-background-host' : 'youtube-expanded-panel'}
        aria-hidden={player.isHidden}
        className={
          player.isHidden
            ? 'fixed -left-[9999px] top-0 w-[320px] h-[180px] opacity-0 pointer-events-none overflow-hidden'
            : 'fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 overflow-y-auto'
        }
      >
        <div
          ref={playerContainerRef}
          className={
            player.isHidden
              ? 'w-full h-full'
              : `w-full ${theaterWide ? 'max-w-[96vw]' : 'max-w-6xl'} glass-panel rounded-3xl border border-rose-500/40 bg-[#080b1d]/96 shadow-[0_0_60px_rgba(244,63,94,0.24)] overflow-hidden flex flex-col max-h-[96vh]`
          }
        >
          {/* Top Bar of Main Automation YouTube Full Control Screen */}
          {!player.isHidden && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 px-4 py-3 bg-slate-950/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-red-600/20 border border-red-500/45 flex items-center justify-center text-red-400 shrink-0">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-white truncate">
                    {isBn
                      ? 'সম্পূর্ণ ইউটিউব কন্ট্রোল ও অটোমেশন'
                      : 'Main Automation · YouTube Full Control'}
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    {player.currentTrack.title} · {player.isMuted ? 'Muted' : `${player.volume}%`} ·{' '}
                    {player.playbackRate}x
                    {player.captionsEnabled ? ' · CC' : ''}
                    {remainingTimerSec > 0 ? ` · Timer ${formatTimeMMSS(remainingTimerSec)}` : ''}
                  </p>
                </div>
              </div>

              {/* Navigation Tabs inside Revealed Screen */}
              <div
                role="tablist"
                aria-label="YouTube Control Sections"
                className="flex items-center gap-1 rounded-2xl border border-white/10 bg-slate-900/90 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'player'}
                  data-testid="yt-tab-player"
                  onClick={() => onChangeTab('player')}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'player'
                      ? 'bg-rose-500/25 border border-rose-400/50 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>{isBn ? 'ফুল কন্ট্রোল' : 'Full Control'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'automation'}
                  data-testid="yt-tab-automation"
                  onClick={() => onChangeTab('automation')}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'automation'
                      ? 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-100'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>{isBn ? 'মেইন অটোমেশন' : 'Automation'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'settings'}
                  data-testid="yt-tab-settings"
                  onClick={() => onChangeTab('settings')}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeTab === 'settings'
                      ? 'bg-violet-500/25 border border-violet-400/50 text-violet-100'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>{isBn ? 'অতিরিক্ত সেটিংস' : 'Additional Settings'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={player.openMainYouTubeUrl || 'https://www.youtube.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="open-main-youtube-link"
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-3 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{isBn ? 'মেইন ইউটিউব' : 'Main YouTube'}</span>
                </a>
                <button
                  type="button"
                  data-testid="youtube-hide-button"
                  onClick={onHide}
                  aria-label={isBn ? 'সেটিং হাইড করুন' : 'Hide to YouTube Icon'}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-semibold text-slate-100 hover:bg-white/15 cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5 text-cyan-300" />
                  <span>{isBn ? 'হাইড করুন' : 'Hide'}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Body Content */}
          <div
            className={
              player.isHidden
                ? 'w-full h-full'
                : 'grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-y-auto'
            }
          >
            {/* Left Video Host — kept mounted continuously even while switching tabs */}
            <div
              className={
                player.isHidden
                  ? 'w-full h-full'
                  : activeTab === 'player'
                    ? 'lg:col-span-7 flex flex-col gap-3'
                    : 'lg:col-span-5 flex flex-col gap-3'
              }
            >
              <div
                className={
                  player.isHidden
                    ? 'w-full h-full'
                    : 'relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/10 shadow-inner'
                }
              >
                {embedUrl ? (
                  <iframe
                    ref={iframeRef}
                    id="wm-youtube-player"
                    src={embedUrl}
                    title={player.currentTrack.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : (
                  <img
                    src={buildYouTubeThumbnail(
                      player.currentTrack.videoId,
                      player.currentTrack.thumbnail
                    )}
                    alt={player.currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              {!player.isHidden && (
                <div className="rounded-2xl border border-white/10 bg-slate-950/80 p-3.5 space-y-3">
                  {/* Track Info + Copy/Favorite/Theater/Watch */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {player.currentTrack.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {player.currentTrack.channel} · {formatTimeMMSS(player.currentTimeSec)}
                        {player.durationSec > 0 ? ` / ${formatTimeMMSS(player.durationSec)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="yt-favorite-btn"
                        onClick={() => onToggleFavorite?.(player.currentTrack)}
                        aria-label={isBn ? 'ফেভারিট সেভ' : 'Favorite Video'}
                        title={isBn ? 'ফেভারিটে সেভ করুন' : 'Save to Favorites'}
                        className={`h-8 px-2 rounded-lg border inline-flex items-center gap-1 text-[11px] cursor-pointer ${
                          isCurrentFavorite
                            ? 'border-rose-400/70 bg-rose-500/25 text-rose-200'
                            : 'border-white/12 bg-white/5 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isCurrentFavorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyTrackLink}
                        aria-label="Copy YouTube Link"
                        title={isBn ? 'লিংক কপি করুন' : 'Copy Link'}
                        className="h-8 px-2 rounded-lg border border-white/12 bg-white/5 text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheaterWide((w) => !w)}
                        className="text-[11px] h-8 px-2.5 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                      >
                        {theaterWide ? 'Compact' : 'Wide'}
                      </button>
                      <a
                        href={player.currentTrack.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-2 rounded-lg border border-rose-400/35 bg-rose-500/15 text-[11px] text-rose-200 hover:bg-rose-500/25 inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Watch
                      </a>
                    </div>
                  </div>

                  {player.durationSec > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400 w-9">
                        {formatTimeMMSS(player.currentTimeSec)}
                      </span>
                      <input
                        type="range"
                        aria-label="Seek video timeline"
                        min={0}
                        max={Math.floor(player.durationSec)}
                        value={Math.min(Math.floor(player.durationSec), Math.floor(player.currentTimeSec))}
                        onChange={(e) => onSeekTo(Number(e.target.value))}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-slate-400 w-9 text-right">
                        {formatTimeMMSS(player.durationSec)}
                      </span>
                    </div>
                  )}

                  {/* Primary Transport Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => (onRestart ? onRestart() : onSeekTo(0))}
                        aria-label="Restart Video"
                        title={isBn ? 'শুরু থেকে চালাও' : 'Restart Video'}
                        className="h-10 w-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onPrevious}
                        aria-label="Previous"
                        className="h-10 w-10 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSeekDelta(-30)}
                        aria-label="Rewind 30s"
                        className="h-10 px-2 rounded-xl border border-white/12 bg-white/5 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer hidden sm:inline-flex items-center"
                      >
                        -30s
                      </button>
                      <button
                        type="button"
                        onClick={() => onSeekDelta(-10)}
                        aria-label="Rewind 10s"
                        className="h-10 px-2.5 rounded-xl border border-white/15 bg-white/5 flex items-center gap-1 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                      >
                        <Rewind className="h-3.5 w-3.5" />
                        <span>10s</span>
                      </button>
                      <button
                        type="button"
                        data-testid="yt-play-pause"
                        onClick={onPlayPause}
                        aria-label={player.isPlaying ? 'Pause' : 'Play'}
                        className="h-11 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(244,63,94,0.35)]"
                      >
                        {player.isPlaying ? (
                          <>
                            <Pause className="h-4 w-4" />
                            <span>{isBn ? 'থামান' : 'Pause'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4" />
                            <span>{isBn ? 'চালান' : 'Play'}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSeekDelta(10)}
                        aria-label="Forward 10s"
                        className="h-10 px-2.5 rounded-xl border border-white/15 bg-white/5 flex items-center gap-1 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                      >
                        <span>10s</span>
                        <FastForward className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSeekDelta(30)}
                        aria-label="Forward 30s"
                        className="h-10 px-2 rounded-xl border border-white/12 bg-white/5 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer hidden sm:inline-flex items-center"
                      >
                        +30s
                      </button>
                      <button
                        type="button"
                        onClick={onNext}
                        aria-label="Next"
                        className="h-10 w-10 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="yt-captions-toggle"
                        onClick={onToggleCaptions}
                        aria-label="Toggle Captions"
                        title={isBn ? 'সাবটাইটেল (CC)' : 'Subtitles / Captions (C)'}
                        className={`h-10 px-2.5 rounded-xl border flex items-center gap-1 text-xs cursor-pointer ${
                          player.captionsEnabled
                            ? 'border-cyan-400/70 bg-cyan-500/25 text-cyan-100'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Subtitles className="h-3.5 w-3.5" />
                        <span className="text-[11px] font-bold">CC</span>
                      </button>
                      <select
                        aria-label="Video Quality"
                        data-testid="yt-quality-select"
                        value={player.quality || 'default'}
                        onChange={(e) => onSetQuality?.(e.target.value as YouTubeQuality)}
                        className="h-10 rounded-xl border border-white/15 bg-slate-900 px-2 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        {YOUTUBE_QUALITY_OPTIONS.map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={onToggleShuffle}
                        aria-label="Toggle Shuffle"
                        title={isBn ? 'শাফল মোড' : 'Shuffle Queue'}
                        className={`h-10 px-2.5 rounded-xl border flex items-center gap-1 text-xs cursor-pointer ${
                          player.isShuffle
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onToggleLoop}
                        aria-label="Toggle Loop"
                        title={isBn ? 'লুপ / রিপিট' : 'Repeat Loop'}
                        className={`h-10 px-2.5 rounded-xl border flex items-center gap-1 text-xs cursor-pointer ${
                          player.isLooping
                            ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Repeat className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onToggleMute}
                        aria-label={player.isMuted ? 'Unmute' : 'Mute'}
                        className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer ${
                          player.isMuted
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                        }`}
                      >
                        {player.isMuted ? (
                          <VolumeX className="h-4 w-4" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleFullscreen}
                        aria-label="Fullscreen"
                        className="h-10 w-10 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        {player.isFullscreen ? (
                          <Minimize2 className="h-4 w-4" />
                        ) : (
                          <Maximize2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Exact Volume % & Speed Control */}
                  <div className="space-y-2 border-t border-white/8 pt-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSetVolume(player.volume - 10)}
                        aria-label="Volume -10%"
                        className="h-8 px-2 rounded-lg border border-white/12 bg-white/5 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Volume1 className="h-3.5 w-3.5" />
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetVolume(player.volume - 1)}
                        aria-label="Volume -1%"
                        className="h-8 px-2 rounded-lg border border-white/12 bg-white/5 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer"
                      >
                        -1
                      </button>
                      <input
                        id="dock-yt-volume"
                        type="range"
                        min={0}
                        max={100}
                        value={player.isMuted ? 0 : player.volume}
                        onChange={(e) => onSetVolume(Number(e.target.value))}
                        className="flex-1 min-w-[90px] accent-rose-500 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => onSetVolume(player.volume + 1)}
                        aria-label="Volume +1%"
                        className="h-8 px-2 rounded-lg border border-white/12 bg-white/5 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetVolume(player.volume + 10)}
                        aria-label="Volume +10%"
                        className="h-8 px-2 rounded-lg border border-white/12 bg-white/5 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        +10
                      </button>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label="Exact Volume Percent"
                          value={exactVolInput}
                          onChange={(e) => setExactVolInput(e.target.value)}
                          onBlur={applyExactVolume}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') applyExactVolume();
                          }}
                          className="h-8 w-14 rounded-lg border border-white/15 bg-slate-900 px-2 text-center text-xs font-mono text-white"
                        />
                        <button
                          type="button"
                          data-testid="yt-volume-apply"
                          onClick={applyExactVolume}
                          className="h-8 px-2 rounded-lg border border-rose-400/40 bg-rose-500/20 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                        >
                          %
                        </button>
                      </div>
                      <span
                        data-testid="yt-volume-percent"
                        className="w-11 text-right text-xs font-mono font-bold text-rose-200"
                      >
                        {player.isMuted ? '0%' : `${player.volume}%`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {VOLUME_PRESETS.map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => onSetVolume(pct)}
                            className={`h-7 px-2 rounded-lg text-[11px] font-mono border cursor-pointer ${
                              !player.isMuted && player.volume === pct
                                ? 'border-rose-400/70 bg-rose-500/25 text-white'
                                : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {SPEED_OPTIONS.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => onSetSpeed(rate)}
                            className={`h-7 px-2 rounded-lg text-[11px] font-mono border cursor-pointer ${
                              player.playbackRate === rate
                                ? 'border-cyan-400/70 bg-cyan-500/25 text-cyan-100'
                                : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-500 hidden sm:block">
                      {isBn
                        ? 'শর্টকাট: Space/K (প্লে-পজ), J/L (±১০স), ↑↓ (ভলিউম), M (মিউট), C (সাবটাইটেল), F (ফুলস্ক্রিন), N/P (পরের/আগের)'
                        : 'Shortcuts: Space/K (Play), J/L (±10s), ↑↓ (Vol), M (Mute), C (Captions), F (Fullscreen), N/P (Next/Prev)'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Right Panel Switching by Tab */}
            {!player.isHidden && activeTab === 'player' && (
              <div className="lg:col-span-5 flex flex-col gap-3">
                {/* Search + Direct YouTube URL / Playlist Bar */}
                <form onSubmit={handleSearch} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onVoiceSearch}
                    aria-label="Voice Search YouTube"
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
                      isListening
                        ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isBn
                        ? 'যেকোনো ভিডিও সার্চ বা ইউটিউব URL পেস্ট করুন...'
                        : 'Search YouTube or paste video/playlist URL...'
                    }
                    className="flex-1 h-10 rounded-xl border border-white/15 bg-slate-950/75 px-3 text-xs text-white placeholder:text-slate-400 focus:border-rose-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searching || !searchQuery.trim()}
                    className="h-10 px-3 rounded-xl border border-white/15 bg-white/10 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{searching ? '...' : isBn ? 'খুঁজুন' : 'Find'}</span>
                  </button>
                  {searchQuery.trim() && (
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                        searchQuery.trim()
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={isBn ? 'মেইন ইউটিউবে সার্চ করুন' : 'Open Search on Main YouTube'}
                      className="h-10 w-10 rounded-xl border border-rose-400/40 bg-rose-500/15 flex items-center justify-center text-rose-200 hover:bg-rose-500/25 shrink-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </form>

                {searchError && <p className="text-xs text-rose-300">{searchError}</p>}

                {/* Category Browse Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {YOUTUBE_CATEGORY_FEEDS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={searching}
                      onClick={() =>
                        void handleCategoryBrowse(cat.query, cat.categoryHint, cat.id)
                      }
                      className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                        player.activeCategory === cat.id
                          ? 'border-rose-400/65 bg-rose-500/25 text-white'
                          : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {isBn ? cat.labelBn : cat.labelEn}
                    </button>
                  ))}
                </div>

                {/* Recent Search Chips */}
                {searchHistory.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <History className="h-3 w-3 text-slate-500 shrink-0" />
                    {searchHistory.slice(0, 5).map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setSearchQuery(term);
                          void handleCategoryBrowse(term);
                        }}
                        className="h-6 px-2 rounded-md border border-white/10 bg-white/[0.03] text-[10px] text-slate-300 hover:text-white shrink-0 truncate max-w-[140px] cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}

                {/* Queue / Favorites Switch + Scroll + Clear */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setListMode('queue')}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        listMode === 'queue'
                          ? 'bg-rose-500/25 border border-rose-400/50 text-white'
                          : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <ListMusic className="h-3 w-3" />
                      <span>
                        {isBn ? `কিউ (${player.queue.length})` : `Queue (${player.queue.length})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setListMode('favorites')}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        listMode === 'favorites'
                          ? 'bg-rose-500/25 border border-rose-400/50 text-white'
                          : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Heart className="h-3 w-3" />
                      <span>
                        {isBn ? `ফেভারিট (${favorites.length})` : `Liked (${favorites.length})`}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {listMode === 'queue' && player.queue.length > 1 && onClearQueue && (
                      <button
                        type="button"
                        onClick={onClearQueue}
                        title={isBn ? 'কিউ পরিষ্কার করুন' : 'Clear Queue'}
                        className="h-7 px-2 rounded-lg border border-white/12 bg-white/5 text-[10px] text-slate-300 hover:text-rose-200 cursor-pointer"
                      >
                        {isBn ? 'ক্লিয়ার' : 'Clear'}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="yt-scroll-up"
                      onClick={() => onScrollQueue(-(settings.youtubeScrollStep || 240))}
                      aria-label="Scroll Up"
                      className="h-7 px-2 rounded-lg border border-white/12 bg-white/5 text-[11px] text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      data-testid="yt-scroll-down"
                      onClick={() => onScrollQueue(settings.youtubeScrollStep || 240)}
                      aria-label="Scroll Down"
                      className="h-7 px-2 rounded-lg border border-white/12 bg-white/5 text-[11px] text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div
                  ref={queueContainerRef}
                  data-testid="yt-queue-list"
                  className="space-y-2 overflow-y-auto max-h-[340px] pr-1"
                >
                  {visibleTracks.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
                      {listMode === 'favorites'
                        ? isBn
                          ? 'এখনো কোনো ভিডিও ফেভারিটে সেভ করা হয়নি।'
                          : 'No liked videos saved yet.'
                        : isBn
                          ? 'কিউ খালি আছে। উপরে সার্চ করুন বা ক্যাটাগরি বেছে নিন।'
                          : 'Queue is empty. Search or pick a category above.'}
                    </div>
                  ) : (
                    visibleTracks.map((track, idx) => {
                      const active = track.id === player.currentTrack.id;
                      const isFav = favorites.some(
                        (f) => f.videoId === track.videoId && f.id === track.id
                      );
                      return (
                        <div
                          key={`${listMode}-${track.id}-${idx}`}
                          className={`w-full flex items-center gap-2 rounded-2xl border p-2 transition-colors ${
                            active
                              ? 'border-rose-400/65 bg-rose-500/15'
                              : 'border-white/10 bg-slate-950/60 hover:bg-slate-900/80'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTrack(track)}
                            className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            <span className="text-[10px] font-mono text-slate-400 w-4 text-center shrink-0">
                              {idx + 1}
                            </span>
                            <img
                              src={buildYouTubeThumbnail(track.videoId, track.thumbnail)}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="h-12 w-20 rounded-xl object-cover shrink-0 bg-slate-900"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white line-clamp-2">
                                {track.title}
                              </p>
                              <p className="mt-0.5 text-[10px] text-slate-400 truncate">
                                {track.channel} · {track.duration}
                              </p>
                            </div>
                          </button>

                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleFavorite?.(track)}
                              aria-label="Favorite Track"
                              title={isBn ? 'ফেভারিট' : 'Favorite'}
                              className={`h-6 w-6 rounded-md flex items-center justify-center cursor-pointer ${
                                isFav ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <Heart className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                            {listMode === 'queue' && onEnqueueNext && !active && (
                              <button
                                type="button"
                                onClick={() => onEnqueueNext(track)}
                                aria-label="Play Next"
                                title={isBn ? 'পরেই চালাও' : 'Play Next'}
                                className="h-6 w-6 rounded-md text-slate-400 hover:text-cyan-300 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            )}
                            {listMode === 'queue' &&
                              onRemoveFromQueue &&
                              player.queue.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveFromQueue(track.id)}
                                  aria-label="Remove from queue"
                                  title={isBn ? 'সরান' : 'Remove'}
                                  className="h-6 w-6 rounded-md text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Main Automation Screen Tab */}
            {!player.isHidden && activeTab === 'automation' && (
              <div
                data-testid="yt-automation-panel"
                className="lg:col-span-7 flex flex-col gap-3.5"
              >
                {/* Custom One-Click Automation Launcher */}
                <form
                  onSubmit={handleRunCustomAutomation}
                  className="rounded-2xl border border-cyan-400/30 bg-slate-950/75 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-cyan-300" />
                      <h3 className="text-xs sm:text-sm font-bold text-white">
                        {isBn
                          ? 'কাস্টম ইউটিউব অটোমেশন রানার'
                          : 'Main YouTube Automation Runner'}
                      </h3>
                    </div>
                    <span className="text-[11px] text-cyan-300 font-mono">
                      {autoVolume}% Vol
                    </span>
                  </div>

                  <input
                    type="text"
                    value={autoQuery}
                    onChange={(e) => setAutoQuery(e.target.value)}
                    placeholder={
                      isBn
                        ? 'গানের নাম বা ইউটিউব URL লিখুন (খালি রাখলে বর্তমান গান চলবে)...'
                        : 'Song, artist, or YouTube URL (leave blank for current track)...'
                    }
                    className="w-full h-10 rounded-xl border border-white/15 bg-slate-900/90 px-3 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>
                        {isBn ? `টার্গেট ভলিউম: ${autoVolume}%` : `Target Volume: ${autoVolume}%`}
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={autoVolume}
                        onChange={(e) => setAutoVolume(Number(e.target.value))}
                        className="accent-cyan-400 cursor-pointer"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>{isBn ? 'অটো স্টপ টাইমার' : 'Auto-Stop Sleep Timer'}</span>
                      <select
                        value={autoSleepMin}
                        onChange={(e) => setAutoSleepMin(Number(e.target.value))}
                        className="h-9 rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                      >
                        <option value={0}>{isBn ? 'টাইমার বন্ধ' : 'Off'}</option>
                        <option value={15}>15 min</option>
                        <option value={30}>30 min</option>
                        <option value={45}>45 min</option>
                        <option value={60}>60 min</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoHideAfterRun}
                        onChange={(e) => setAutoHideAfterRun(e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                      <span>
                        {isBn
                          ? 'চালু করেই আইকনে হাইড করুন'
                          : 'Minimize to YouTube Icon after starting'}
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={autoRunning}
                      data-testid="yt-run-automation-btn"
                      className="min-h-[38px] rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-xs font-bold text-slate-950 hover:opacity-95 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {autoRunning
                          ? isBn
                            ? 'চালু হচ্ছে...'
                            : 'Running...'
                          : isBn
                            ? 'অটোমেশন চালান'
                            : 'Run Automation'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* One-Tap Smart Automation Presets */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-300">
                    {isBn ? 'এক ক্লিকে স্মার্ট রুটিন' : 'One-Tap Smart Routines'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSetVolume(30);
                        if (!player.isPlaying) onPlayPause();
                        onHide();
                      }}
                      className="rounded-xl border border-white/12 bg-white/5 p-3 text-left hover:bg-white/10 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-cyan-200">
                        {isBn ? 'ফোকাস মোড (৩০% + হিডেন)' : 'Focus Beats (30% + Hidden Icon)'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isBn
                          ? '৩০% সাউন্ডে প্লে করে স্ক্রিন থেকে কন্ট্রোল লুকাবে'
                          : 'Plays track at 30% volume & hides controls'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetVolume(20);
                        if (!player.isLooping) onToggleLoop();
                        onSetSleepTimer(30);
                        if (!player.isPlaying) onPlayPause();
                      }}
                      className="rounded-xl border border-white/12 bg-white/5 p-3 text-left hover:bg-white/10 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-violet-200">
                        {isBn ? 'নাইট স্লিপ মোড (২০% + ৩০ মি.)' : 'Sleep Relax (20% + Loop + 30m)'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isBn
                          ? '২০% ভলিউম, লুপ ও ৩০ মিনিট পর অটো বন্ধ'
                          : 'Lowers to 20%, loops track & stops in 30m'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunQuickCommand('বাংলা রোমান্টিক গান প্লে করো')}
                      className="rounded-xl border border-white/12 bg-white/5 p-3 text-left hover:bg-white/10 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-pink-200">
                        {isBn ? 'বাংলা অটো গান সার্চ ও প্লে' : 'Auto Search & Play Bengali Hits'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isBn
                          ? 'লাইভ ইউটিউব সার্চ করে সেরা গান প্লে করবে'
                          : 'Searches live YouTube and auto-plays'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRunQuickCommand('ইউটিউবে লাইভ নিউজ দেখাও')
                      }
                      className="rounded-xl border border-white/12 bg-white/5 p-3 text-left hover:bg-white/10 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-amber-200">
                        {isBn ? 'লাইভ নিউজ ও ট্রেন্ডিং প্লে' : 'Live News & Trending Autoplay'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isBn
                          ? 'ইউটিউবে সরাসরি আজকের লাইভ নিউজ চালাবে'
                          : 'Loads live Bengali & global news channels'}
                      </p>
                    </button>
                  </div>
                </div>

                {/* Clickable Voice Command Chips */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-300">
                    {isBn
                      ? 'ভয়েস বা ক্লিক কমান্ড টেস্ট করুন'
                      : 'Quick Voice / Click Commands'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'ভলিউম ৩০ পার্সেন্ট রাখো',
                      'ভলিউম ফুল করো',
                      'সাউন্ড ২০ কমাও',
                      'সাবটাইটেল অন করো',
                      'কোয়ালিটি ১০৮০p করো',
                      'শুরু থেকে চালাও',
                      '২ নম্বর গান চালাও',
                      'এই গানটা লাইক করো',
                      'নিচে স্ক্রল করো',
                      'উপরে স্ক্রল করো',
                      'রিপিট চালু করো',
                      'মেইন ইউটিউব ওপেন করো',
                    ].map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onRunQuickCommand(cmd)}
                        className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-cyan-500/20 hover:border-cyan-400/40 cursor-pointer"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Additional Settings Tab inside YouTube Screen */}
            {!player.isHidden && activeTab === 'settings' && (
              <div
                data-testid="yt-additional-settings-panel"
                className="lg:col-span-7 flex flex-col gap-3.5"
              >
                {/* Sleep Timer Card */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-violet-300" />
                      <h3 className="text-xs sm:text-sm font-bold text-white">
                        {isBn ? 'স্লিপ টাইমার (অটো স্টপ)' : 'Sleep Timer (Auto-Stop)'}
                      </h3>
                    </div>
                    {remainingTimerSec > 0 && (
                      <span className="text-xs font-mono font-bold text-emerald-300">
                        {formatTimeMMSS(remainingTimerSec)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SLEEP_TIMER_PRESETS.map((min) => (
                      <button
                        key={min}
                        type="button"
                        data-testid={`yt-sleep-preset-${min}`}
                        onClick={() => onSetSleepTimer(min)}
                        className={`h-8 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                          (min === 0 && !player.sleepTimerEndsAt) ||
                          (min > 0 && player.sleepTimerEndsAt)
                            ? 'border-violet-400/55 bg-violet-500/20 text-white'
                            : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {min === 0 ? (isBn ? 'বন্ধ' : 'Off') : `${min}m`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Behavior Toggles */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 mb-1">
                    <Settings2 className="h-4 w-4 text-cyan-300" />
                    <h3 className="text-xs sm:text-sm font-bold text-white">
                      {isBn
                        ? 'ইউটিউব অতিরিক্ত কন্ট্রোল সেটিংস'
                        : 'YouTube Automation & Additional Settings'}
                    </h3>
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs cursor-pointer">
                    <span className="text-slate-200">
                      {isBn
                        ? 'হিডেন থাকলেও ব্যাকগ্রাউন্ডে গান চলবে'
                        : 'Keep playing when hidden to icon'}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.youtubeBackgroundPlay !== false}
                      onChange={(e) =>
                        onUpdateSettings({ youtubeBackgroundPlay: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs cursor-pointer">
                    <span className="text-slate-200">
                      {isBn
                        ? 'গান শেষে অটোমেটিক পরের গান প্লে হবে'
                        : 'Auto-play next track in queue'}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.youtubeAutoPlayNext !== false}
                      onChange={(e) =>
                        onUpdateSettings({ youtubeAutoPlayNext: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs cursor-pointer">
                    <span className="text-slate-200">
                      {isBn
                        ? 'অ্যাসিস্ট্যান্ট কথা বললে ইউটিউব সাউন্ড অটো কমবে (Auto-Duck)'
                        : 'Auto-duck YouTube volume while AI speaks'}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.youtubeAutoDuck !== false}
                      onChange={(e) =>
                        onUpdateSettings({ youtubeAutoDuck: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs cursor-pointer">
                    <span className="text-slate-200">
                      {isBn
                        ? 'মেইন ইউটিউব খুললে আইকনের পাশে লিংক দেখাও'
                        : 'Show "Main YouTube" quick badge beside icon'}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.youtubeShowMainBadge !== false}
                      onChange={(e) =>
                        onUpdateSettings({ youtubeShowMainBadge: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>

                  {/* Step & Timer Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>{isBn ? 'ভয়েস ভলিউম স্টেপ' : 'Voice Volume Step'}</span>
                      <select
                        value={settings.youtubeVolumeStep || 15}
                        onChange={(e) =>
                          onUpdateSettings({ youtubeVolumeStep: Number(e.target.value) })
                        }
                        className="h-9 rounded-xl border border-white/15 bg-slate-900 px-2 text-xs text-white"
                      >
                        <option value={5}>5%</option>
                        <option value={10}>10%</option>
                        <option value={15}>15%</option>
                        <option value={20}>20%</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>{isBn ? 'স্ক্রল স্পিড' : 'Scroll Step'}</span>
                      <select
                        value={settings.youtubeScrollStep || 260}
                        onChange={(e) =>
                          onUpdateSettings({ youtubeScrollStep: Number(e.target.value) })
                        }
                        className="h-9 rounded-xl border border-white/15 bg-slate-900 px-2 text-xs text-white"
                      >
                        <option value={160}>{isBn ? 'ছোট (160px)' : 'Fine (160px)'}</option>
                        <option value={260}>{isBn ? 'স্বাভাবিক (260px)' : 'Normal (260px)'}</option>
                        <option value={420}>{isBn ? 'বড় (420px)' : 'Fast (420px)'}</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>{isBn ? 'অটো হাইড সময়' : 'Auto-Hide Timer'}</span>
                      <select
                        value={settings.youtubeAutoHideSec || 0}
                        onChange={(e) =>
                          onUpdateSettings({ youtubeAutoHideSec: Number(e.target.value) })
                        }
                        className="h-9 rounded-xl border border-white/15 bg-slate-900 px-2 text-xs text-white"
                      >
                        <option value={0}>{isBn ? 'বন্ধ' : 'Off'}</option>
                        <option value={5}>5 sec</option>
                        <option value={10}>10 sec</option>
                        <option value={20}>20 sec</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* System Screen Brightness & Master Volume Quick Sync + Open Full Settings */}
                <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs text-slate-300">
                      <span>
                        {isBn
                          ? `অ্যাসিস্ট্যান্ট ও সিস্টেম সাউন্ড: ${device.systemVolume}%`
                          : `System Audio Level: ${device.systemVolume}%`}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={device.systemVolume}
                        onChange={(e) =>
                          onUpdateDevice({ systemVolume: Number(e.target.value) })
                        }
                        className="accent-cyan-400 cursor-pointer"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-300">
                      <span>
                        {isBn
                          ? `স্ক্রিন ব্রাইটনেস: ${device.brightness}%`
                          : `Screen Brightness: ${device.brightness}%`}
                      </span>
                      <input
                        type="range"
                        min={35}
                        max={100}
                        value={device.brightness}
                        onChange={(e) =>
                          onUpdateDevice({ brightness: Number(e.target.value) })
                        }
                        className="accent-amber-400 cursor-pointer"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onHide();
                      onOpenAppSettings();
                    }}
                    className="w-full min-h-[38px] rounded-xl border border-violet-400/40 bg-violet-500/15 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 cursor-pointer"
                  >
                    {isBn
                      ? 'সব অতিরিক্ত সেটিংস দেখুন (App Settings)'
                      : 'Open Full Additional Settings Panel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
