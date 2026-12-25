import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  buildMisspelledName,
  getLetterAccentColor,
  splitNameGraphemes,
  type WriterScenePhase,
} from '../utils/nameWriterLogic';

interface NameWritingDollsProps {
  name: string;
  lightsOn: boolean;
}

export const NameWritingDolls: React.FC<NameWritingDollsProps> = ({
  name,
  lightsOn,
}) => {
  const [phase, setPhase] = useState<WriterScenePhase>('writing-wrong');
  const [typedCount, setTypedCount] = useState(0);

  const effectiveName = name.trim() || 'আপনার নাম';
  const wrongName = useMemo(() => buildMisspelledName(effectiveName), [effectiveName]);
  const rightGraphemes = useMemo(() => splitNameGraphemes(effectiveName), [effectiveName]);
  const wrongGraphemes = useMemo(() => splitNameGraphemes(wrongName), [wrongName]);

  const activeGraphemes =
    phase === 'writing-wrong' || phase === 'bonk' || phase === 'flee'
      ? wrongGraphemes
      : rightGraphemes;

  // Storyboard loop:
  // 1) writing-wrong (writes misspelled name)
  // 2) bonk (second doll rushes in and bonks writer doll)
  // 3) flee (writer doll panics and runs away while second doll chases)
  // 4) writing-right (writer doll carefully writes the exact full name)
  // 5) celebrate (rainbow sparkles with full correct name)
  useEffect(() => {
    if (phase === 'writing-wrong') {
      setTypedCount(0);
      let idx = 0;
      const tick = window.setInterval(() => {
        idx += 1;
        setTypedCount(idx);
        if (idx >= wrongGraphemes.length) {
          window.clearInterval(tick);
          window.setTimeout(() => setPhase('bonk'), 520);
        }
      }, 240);
      return () => window.clearInterval(tick);
    }

    if (phase === 'bonk') {
      const t = window.setTimeout(() => setPhase('flee'), 950);
      return () => window.clearTimeout(t);
    }

    if (phase === 'flee') {
      const t = window.setTimeout(() => setPhase('writing-right'), 1450);
      return () => window.clearTimeout(t);
    }

    if (phase === 'writing-right') {
      setTypedCount(0);
      let idx = 0;
      const tick = window.setInterval(() => {
        idx += 1;
        setTypedCount(idx);
        if (idx >= rightGraphemes.length) {
          window.clearInterval(tick);
          window.setTimeout(() => setPhase('celebrate'), 320);
        }
      }, 210);
      return () => window.clearInterval(tick);
    }

    // celebrate
    const t = window.setTimeout(() => setPhase('writing-wrong'), 4200);
    return () => window.clearTimeout(t);
  }, [phase, wrongGraphemes.length, rightGraphemes.length]);

  const isWrongBoard = phase === 'writing-wrong' || phase === 'bonk' || phase === 'flee';
  const showGuardDoll = phase === 'bonk' || phase === 'flee';
  const isFleeing = phase === 'flee';
  const isBonking = phase === 'bonk';

  const visibleGraphemes =
    phase === 'writing-wrong' || phase === 'writing-right'
      ? activeGraphemes.slice(0, Math.min(typedCount, activeGraphemes.length))
      : activeGraphemes;

  const writerClass = isFleeing
    ? 'animate-writer-flee'
    : isBonking
      ? 'translate-x-[-44px] rotate-[-12deg]'
      : 'translate-x-[-58px]';

  const guardClass = isFleeing
    ? 'animate-guard-chase'
    : isBonking
      ? 'animate-guard-bonk'
      : 'translate-x-[120px] opacity-0';

  return (
    <div
      data-testid="name-writing-dolls"
      data-scene-phase={phase}
      className="relative w-full flex flex-col items-center gap-1.5"
    >
      {/* Mini digital chalkboard + two playful dolls */}
      <div className="relative w-full h-[64px] rounded-2xl border border-white/12 bg-slate-950/75 px-3 flex flex-col items-center justify-center overflow-hidden shadow-inner">
        {/* Live neon trim line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[1.5px] opacity-80"
          style={{
            background: isWrongBoard
              ? 'linear-gradient(90deg, transparent, #fb7185, #fbbf24, transparent)'
              : lightsOn
                ? 'linear-gradient(90deg, transparent, #22d3ee, #a78bfa, #f472b6, transparent)'
                : 'linear-gradient(90deg, transparent, #38bdf8, #f472b6, #fde047, transparent)',
          }}
        />

        {/* Chalkboard written name */}
        <div className="relative z-10 flex items-center justify-center gap-1.5 max-w-full px-10 -mt-3">
          {phase === 'celebrate' && <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0 animate-pulse" />}
          <span className="text-[13px] font-bold tracking-wide flex flex-wrap items-center justify-center leading-tight">
            {visibleGraphemes.map((g, idx) => (
              <span
                key={`${phase}-${idx}-${g}`}
                className={isWrongBoard ? 'text-rose-300' : 'animate-letter-dance inline-block'}
                style={{
                  color: isWrongBoard ? '#fda4af' : getLetterAccentColor(idx),
                  animationDelay: `${idx * 90}ms`,
                }}
              >
                {g === ' ' ? '\u00A0' : g}
              </span>
            ))}
            {(phase === 'writing-wrong' || phase === 'writing-right') && (
              <span className="ml-0.5 inline-block h-3.5 w-[2px] bg-cyan-300 animate-pulse" />
            )}
          </span>
          {isWrongBoard && (
            <span className="rounded-md bg-rose-500/25 border border-rose-400/50 px-1 py-0.5 text-[9px] font-bold text-rose-200 shrink-0">
              ভুল!
            </span>
          )}
        </div>

        {/* Two animated SVG dolls on the bottom floor track */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[2px] h-[34px] flex items-end justify-center">
          {/* Doll 1: Writer Doll (holds glowing pen; gets bonked & runs away if typo!) */}
          <div className={`absolute bottom-0 w-[30px] h-[32px] transition-all duration-300 ${writerClass}`}>
            <svg viewBox="0 0 36 38" className="h-full w-full" fill="none">
              {/* Pen / Stylus */}
              <line
                x1="24"
                y1="20"
                x2="33"
                y2="13"
                stroke="#fde047"
                strokeWidth="2.4"
                strokeLinecap="round"
                className={phase === 'writing-wrong' || phase === 'writing-right' ? 'animate-doll-arm-run-a' : ''}
              />
              {/* Legs */}
              <line x1="14" y1="26" x2="12" y2="35" stroke="#fde2c8" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="22" y1="26" x2="24" y2="35" stroke="#fde2c8" strokeWidth="3.2" strokeLinecap="round" />
              {/* Dress */}
              <path d="M12 18 L24 18 L27 28 L9 28 Z" fill={isWrongBoard ? '#fb7185' : '#22d3ee'} />
              {/* Head */}
              <circle cx="18" cy="11" r="7.5" fill="#fde2c8" />
              {/* Hair + bow */}
              <path d="M11 10 Q18 2 25 10 Q21 7 18 8 Q15 7 11 10 Z" fill="#4a154b" />
              <circle cx="14" cy="4.5" r="2" fill="#f472b6" />
              {/* Eyes */}
              {isFleeing || isBonking ? (
                <>
                  <path d="M14 10 L16.5 12 M16.5 10 L14 12" stroke="#1e1b4b" strokeWidth="1.2" />
                  <path d="M19.5 10 L22 12 M22 10 L19.5 12" stroke="#1e1b4b" strokeWidth="1.2" />
                  <circle cx="18" cy="14.5" r="1.4" fill="#e11d48" />
                </>
              ) : (
                <>
                  <circle cx="15.4" cy="11" r="1.1" fill="#1e1b4b" />
                  <circle cx="20.6" cy="11" r="1.1" fill="#1e1b4b" />
                  <path d="M16 14 Q18 16 20 14" stroke="#be123c" strokeWidth="1.1" strokeLinecap="round" />
                </>
              )}
            </svg>
          </div>

          {/* Cartoon BONK burst star */}
          {isBonking && (
            <div className="absolute bottom-[18px] -translate-x-4 z-20 animate-bounce">
              <span className="inline-flex items-center rounded-lg border border-amber-300 bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.9)]">
                BONK!
              </span>
            </div>
          )}

          {/* Doll 2: Guard Doll (rushes in with toy hammer when name is misspelled) */}
          {showGuardDoll && (
            <div className={`absolute bottom-0 w-[32px] h-[34px] transition-all duration-300 ${guardClass}`}>
              <svg viewBox="0 0 38 40" className="h-full w-full" fill="none">
                {/* Playful toy mallet */}
                <g
                  className={isBonking ? 'animate-hammer-bonk' : ''}
                  style={{ transformOrigin: '14px 20px' }}
                >
                  <line x1="14" y1="22" x2="6" y2="10" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
                  <rect x="1" y="5" width="9" height="6" rx="2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1" />
                </g>
                {/* Legs */}
                <line x1="16" y1="27" x2="14" y2="36" stroke="#fde2c8" strokeWidth="3.2" strokeLinecap="round" />
                <line x1="24" y1="27" x2="26" y2="36" stroke="#fde2c8" strokeWidth="3.2" strokeLinecap="round" />
                {/* Suit */}
                <path d="M13 18 L27 18 L29 29 L11 29 Z" fill="#8b5cf6" />
                {/* Head */}
                <circle cx="20" cy="11" r="7.5" fill="#fde2c8" />
                {/* Spiky hair / cap */}
                <path d="M12.5 9.5 Q20 1 27.5 9.5 Z" fill="#1e3a8a" />
                {/* Determined eyes */}
                <line x1="16" y1="10" x2="18.5" y2="11.4" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="24" y1="10" x2="21.5" y2="11.4" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M17.5 14.8 Q20 13.5 22.5 14.8" stroke="#991b1b" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
