import React, { useState } from 'react';
import {
  Bot,
  ExternalLink,
  Heart,
  Link2,
  Mic,
  Monitor,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  YouTubeControlTab,
  YouTubePlayerState,
  YouTubeTrack,
} from '../types/assistant';
import {
  buildYouTubeThumbnail,
  YOUTUBE_CATEGORY_FEEDS,
} from '../utils/youtubeControl';

interface YouTubePanelProps {
  player: YouTubePlayerState;
  settings: AppSettings;
  onReveal: (tab?: YouTubeControlTab) => void;
  onPlayPause?: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  onSetVolume?: (vol: number) => void;
  onToggleMute?: () => void;
  onSelectTrack?: (track: YouTubeTrack) => void;
  onRunQuickCommand?: (cmd: string) => void;
}

export const YouTubePanel: React.FC<YouTubePanelProps> = ({
  player,
  settings,
  onReveal,
  onPlayPause,
  onNext,
  onPrevious,
  onSetVolume,
  onToggleMute,
  onSelectTrack,
  onRunQuickCommand,
}) => {
  const isBn = settings.language === 'bn';
  const [quickQuery, setQuickQuery] = useState('');
  const favorites = player.favorites ?? [];

  const handleQuickLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickQuery.trim();
    if (!clean) return;
    if (onRunQuickCommand) {
      if (/^(?:https?:\/\/|www\.)?(?:youtube\.com|youtu\.be)/i.test(clean) || /^[A-Za-z0-9_-]{11}$/.test(clean)) {
        onRunQuickCommand(clean);
      } else {
        onRunQuickCommand(`Search YouTube for ${clean}`);
      }
    }
    onReveal('player');
    setQuickQuery('');
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 flex flex-col gap-5">
      {/* Top Hero Header & Primary Triggers */}
      <div className="glass-panel rounded-3xl border border-rose-500/35 bg-[#090c1f]/90 p-5 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4 text-left">
          <button
            type="button"
            onClick={() => onReveal('player')}
            aria-label={isBn ? 'ইউটিউব আইকন' : 'YouTube Icon'}
            className={`h-16 w-16 shrink-0 rounded-2xl border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              player.isPlaying
                ? 'border-rose-400 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-[0_0_28px_rgba(239,68,68,0.55)]'
                : 'border-rose-500/45 bg-gradient-to-br from-rose-950/80 to-slate-950 text-rose-500 hover:border-rose-400'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
            </svg>
          </button>

          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-white">
              {isBn
                ? 'মেইন অটোমেশন ও সম্পূর্ণ ইউটিউব কন্ট্রোল'
                : 'Full YouTube Control & Automation Hub'}
            </h2>
            <p className="text-xs text-slate-400 max-w-xl">
              {isBn
                ? 'সার্চ, সরাসরি ইউটিউব লিংক প্লে, ভয়েস কমান্ড, কোয়ালিটি, সাবটাইটেল, কিউ ও ফেভারিট সবকিছু এখান থেকেই কন্ট্রোল করুন।'
                : 'Search videos, paste any YouTube or playlist URL, browse live categories, adjust speed/quality/captions, or control via voice.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onReveal('player')}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-2xl border border-rose-400/50 bg-rose-500/20 px-4 text-xs font-bold text-white hover:bg-rose-500/30 cursor-pointer"
          >
            <Monitor className="h-4 w-4 text-rose-300" />
            <span>{isBn ? 'ফুল কন্ট্রোল খুলুন' : 'Open Full Control'}</span>
          </button>

          <button
            type="button"
            onClick={() => onReveal('automation')}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-2xl border border-cyan-400/50 bg-cyan-500/20 px-3.5 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
          >
            <Bot className="h-4 w-4 text-cyan-300" />
            <span>{isBn ? 'অটোমেশন' : 'Automation'}</span>
          </button>

          <button
            type="button"
            onClick={() => onReveal('settings')}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-2xl border border-violet-400/50 bg-violet-500/20 px-3.5 text-xs font-bold text-violet-100 hover:bg-violet-500/30 cursor-pointer"
          >
            <Sliders className="h-4 w-4 text-violet-300" />
            <span>{isBn ? 'সেটিংস' : 'Settings'}</span>
          </button>

          <a
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5 text-rose-300" />
            <span>{isBn ? 'মেইন ইউটিউব' : 'Main YouTube'}</span>
          </a>
        </div>
      </div>

      {/* Live Quick Search / Direct URL + Now Playing Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 glass-panel rounded-3xl border border-white/10 bg-slate-950/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-rose-400" />
              {isBn
                ? 'যেকোনো ভিডিও সার্চ বা ইউটিউব লিংক পেস্ট করুন'
                : 'Search Any Video or Paste YouTube / Playlist URL'}
            </span>
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <Link2 className="h-3 w-3 text-cyan-300" />
              youtu.be / shorts / live
            </span>
          </div>

          <form onSubmit={handleQuickLaunch} className="flex items-center gap-2">
            <input
              type="text"
              data-testid="yt-hub-search-input"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={
                isBn
                  ? 'গানের নাম, চ্যানেল, অথবা https://youtube.com/watch?v=... লিখুন'
                  : 'Song name, topic, or paste https://youtube.com/watch?v=...'
              }
              className="flex-1 h-11 rounded-2xl border border-white/15 bg-slate-900/90 px-3.5 text-xs text-white placeholder:text-slate-400 focus:border-rose-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!quickQuery.trim()}
              className="h-11 px-4 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 text-xs font-bold text-white hover:opacity-95 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{isBn ? 'চালান' : 'Search & Play'}</span>
            </button>
          </form>

          {/* One-Tap YouTube Categories */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-400">
              {isBn ? 'এক ট্যাপে ইউটিউব ক্যাটাগরি ব্রাউজ করুন' : 'Browse YouTube Categories'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {YOUTUBE_CATEGORY_FEEDS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onRunQuickCommand?.(`Search YouTube for ${cat.query}`);
                    onReveal('player');
                  }}
                  className={`h-8 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    player.activeCategory === cat.id
                      ? 'border-rose-400/65 bg-rose-500/20 text-white'
                      : 'border-white/12 bg-white/5 text-slate-200 hover:bg-rose-500/15 hover:border-rose-400/40'
                  }`}
                >
                  {isBn ? cat.labelBn : cat.labelEn}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Instant Now Playing Deck */}
        <div className="lg:col-span-5 glass-panel rounded-3xl border border-white/10 bg-slate-950/80 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={buildYouTubeThumbnail(
                player.currentTrack.videoId,
                player.currentTrack.thumbnail
              )}
              alt={player.currentTrack.title}
              referrerPolicy="no-referrer"
              className="h-16 w-28 rounded-xl object-cover shrink-0 border border-white/10 bg-slate-900"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-rose-300 font-semibold">
                {player.isPlaying
                  ? isBn
                    ? 'এখন চলছে'
                    : 'Now Playing'
                  : isBn
                    ? 'প্রস্তুত প্লেয়ার'
                    : 'Ready in Player'}
              </p>
              <p className="text-xs font-bold text-white line-clamp-2 mt-0.5">
                {player.currentTrack.title}
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {player.currentTrack.channel} · {player.playbackRate}x ·{' '}
                {player.isMuted ? 'Muted' : `${player.volume}%`}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrevious}
                aria-label="Previous"
                className="h-9 w-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onPlayPause}
                aria-label={player.isPlaying ? 'Pause' : 'Play'}
                className="h-9 px-3.5 rounded-xl bg-rose-500 text-xs font-bold text-white inline-flex items-center gap-1.5 hover:bg-rose-600 cursor-pointer"
              >
                {player.isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>{isBn ? 'থামান' : 'Pause'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>{isBn ? 'চালান' : 'Play'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next"
                className="h-9 w-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-1 max-w-[160px]">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label="Toggle Mute"
                className="h-8 w-8 rounded-lg border border-white/12 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/10 shrink-0 cursor-pointer"
              >
                {player.isMuted ? (
                  <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                type="range"
                aria-label="Quick Volume"
                min={0}
                max={100}
                value={player.isMuted ? 0 : player.volume}
                onChange={(e) => onSetVolume?.(Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Saved Favorites & Hands-Free Voice Command Chips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 glass-panel rounded-3xl border border-white/10 bg-slate-950/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5 text-cyan-300" />
              {isBn ? 'ভয়েস কমান্ডে পুরো ইউটিউব কন্ট্রোল' : 'Voice Commands for Full YouTube Control'}
            </span>
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              'ইউটিউবে ট্রেন্ডিং ভিডিও দেখাও',
              'ইউটিউবে বাংলা গান চালাও',
              'ইউটিউবে লাইভ নিউজ দেখাও',
              'সাবটাইটেল অন করো',
              'কোয়ালিটি ৭২০p করো',
              'শুরু থেকে চালাও',
              'ভলিউম ৫০% রাখো',
              'পরের ভিডিও চালাও',
            ].map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => onRunQuickCommand?.(cmd)}
                className="rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-cyan-500/20 hover:border-cyan-400/40 cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 glass-panel rounded-3xl border border-white/10 bg-slate-950/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-rose-400" />
              {isBn
                ? `সেভ করা ফেভারিট (${favorites.length})`
                : `Saved Favorites (${favorites.length})`}
            </span>
            <button
              type="button"
              onClick={() => onReveal('player')}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              {isBn ? 'সব দেখুন →' : 'View All →'}
            </button>
          </div>
          {favorites.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isBn
                ? 'প্লেয়ারে ❤️ বাটনে ট্যাপ করলে বা "এই গানটা লাইক করো" বললে এখানে সেভ হবে।'
                : 'Tap ❤️ inside Full Control or say "Like this video" to save favorites here.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {favorites.slice(0, 4).map((fav) => (
                <button
                  key={`fav-${fav.id}`}
                  type="button"
                  onClick={() => onSelectTrack?.(fav)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-left hover:bg-rose-500/15 cursor-pointer"
                >
                  <img
                    src={buildYouTubeThumbnail(fav.videoId, fav.thumbnail)}
                    alt={fav.title}
                    referrerPolicy="no-referrer"
                    className="h-10 w-16 rounded-lg object-cover shrink-0 bg-slate-900"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-white line-clamp-1">
                      {fav.title}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{fav.channel}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
