import React from 'react';
import type { DollMood } from '../utils/dollMood';

interface DollCompanionProps {
  mood: DollMood;
  lightsOn: boolean;
}

const MOOD_HINT_BN: Record<DollMood, string> = {
  idle: 'চলাফেরা করছে',
  walking: 'শুনছে ও হাঁটছে',
  running: 'হাস্যকর! দৌড়াচ্ছে',
  sitting: 'উল্টাপাল্টা! বসে গেছে',
};

export const DollCompanion: React.FC<DollCompanionProps> = ({ mood, lightsOn }) => {
  const isRunning = mood === 'running';
  const isSitting = mood === 'sitting';
  const isWalking = mood === 'walking';

  const trackClass = isRunning
    ? 'animate-doll-run'
    : isSitting
      ? 'animate-doll-sit-pos'
      : isWalking
        ? 'animate-doll-walk'
        : 'animate-doll-stroll';

  const accent = isRunning
    ? '#fbbf24'
    : isSitting
      ? '#94a3b8'
      : lightsOn
        ? '#38bdf8'
        : '#a78bfa';

  const dressTop = isRunning ? '#f472b6' : isSitting ? '#64748b' : '#22d3ee';
  const dressBottom = isRunning ? '#fb923c' : isSitting ? '#475569' : '#a855f7';

  return (
    <div
      data-testid="doll-companion"
      data-doll-mood={mood}
      aria-label={MOOD_HINT_BN[mood]}
      className="relative w-full max-w-[260px] h-[74px] flex items-end justify-center overflow-hidden select-none pointer-events-none"
    >
      {/* Sleek mini stage floor line */}
      <div
        className="absolute bottom-[5px] left-4 right-4 h-[2px] rounded-full transition-all duration-300"
        style={{
          background: lightsOn
            ? 'linear-gradient(90deg, transparent, rgba(56,189,248,0.65), rgba(244,114,182,0.65), rgba(167,139,250,0.65), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(148,163,184,0.22), transparent)',
          boxShadow: lightsOn ? '0 0 10px rgba(56,189,248,0.45)' : 'none',
        }}
      />

      {/* Moving Doll Runner Container */}
      <div className={`relative bottom-[4px] w-[54px] h-[64px] ${trackClass}`}>
        <svg
          viewBox="0 0 64 76"
          className={`h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)] ${
            isRunning ? 'animate-doll-bounce-fast' : isSitting ? 'animate-doll-breathe' : 'animate-doll-bounce-slow'
          }`}
          fill="none"
        >
          <defs>
            <linearGradient id="dollDressGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={dressTop} />
              <stop offset="100%" stopColor={dressBottom} />
            </linearGradient>
            <radialGradient id="dollFaceGrad" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fff1e6" />
              <stop offset="100%" stopColor="#fcd5b5" />
            </radialGradient>
          </defs>

          {/* Soft floor shadow */}
          <ellipse
            cx="32"
            cy="72"
            rx={isSitting ? 16 : isRunning ? 14 : 12}
            ry="3.2"
            fill="rgba(0,0,0,0.45)"
          />

          {/* Tiny speed trails when running */}
          {isRunning && (
            <g stroke="#fde047" strokeWidth="2" strokeLinecap="round" opacity="0.85">
              <line x1="6" y1="42" x2="14" y2="42" />
              <line x1="2" y1="50" x2="11" y2="50" />
              <line x1="8" y1="58" x2="15" y2="58" />
            </g>
          )}

          {/* Tiny sulky dots when sitting */}
          {isSitting && (
            <g fill="#cbd5e1" opacity="0.8">
              <circle cx="46" cy="14" r="2" />
              <circle cx="51" cy="9" r="2.6" />
              <circle cx="57" cy="5" r="3" />
            </g>
          )}

          {/* Joyful sparkle star when running */}
          {isRunning && (
            <path
              d="M52 10 L53.5 14 L57.5 15.5 L53.5 17 L52 21 L50.5 17 L46.5 15.5 L50.5 14 Z"
              fill="#fde047"
            />
          )}

          {/* Entire doll shifts lower when sitting */}
          <g transform={isSitting ? 'translate(0, 14)' : 'translate(0, 0)'}>
            {/* Legs */}
            {isSitting ? (
              /* Folded seated legs */
              <g>
                <path
                  d="M25 49 Q18 55 24 58 L32 58"
                  stroke="#334155"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M39 49 Q46 55 40 58 L32 58"
                  stroke="#334155"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                <ellipse cx="22" cy="58.5" rx="4.5" ry="2.8" fill="#1e293b" />
                <ellipse cx="42" cy="58.5" rx="4.5" ry="2.8" fill="#1e293b" />
              </g>
            ) : (
              /* Stepping / Running Legs */
              <g>
                <g
                  className={isRunning ? 'animate-doll-leg-run-a' : 'animate-doll-leg-walk-a'}
                  style={{ transformOrigin: '27px 49px' }}
                >
                  <line x1="27" y1="49" x2="25" y2="66" stroke="#fde2c8" strokeWidth="5.2" strokeLinecap="round" />
                  <ellipse cx="26.5" cy="68" rx="4.6" ry="2.6" fill="#ec4899" />
                </g>
                <g
                  className={isRunning ? 'animate-doll-leg-run-b' : 'animate-doll-leg-walk-b'}
                  style={{ transformOrigin: '37px 49px' }}
                >
                  <line x1="37" y1="49" x2="39" y2="66" stroke="#fde2c8" strokeWidth="5.2" strokeLinecap="round" />
                  <ellipse cx="40.5" cy="68" rx="4.6" ry="2.6" fill="#ec4899" />
                </g>
              </g>
            )}

            {/* Back hair */}
            <ellipse cx="32" cy="24" rx="15" ry="13.5" fill="#31102f" />

            {/* Dress / Body */}
            <path
              d="M23 36 Q32 32 41 36 L45 53 Q32 57 19 53 Z"
              fill="url(#dollDressGrad)"
              stroke={lightsOn ? accent : 'rgba(255,255,255,0.2)'}
              strokeWidth="1.2"
            />

            {/* Tiny glowing heart badge on dress */}
            <circle cx="32" cy="44" r="2.8" fill={lightsOn ? '#ffffff' : '#cbd5e1'} opacity={lightsOn ? 0.9 : 0.4} />

            {/* Arms */}
            {isSitting ? (
              <g>
                <path d="M23 38 Q17 45 22 50" stroke="#fde2c8" strokeWidth="4.6" strokeLinecap="round" fill="none" />
                <path d="M41 38 Q47 45 42 50" stroke="#fde2c8" strokeWidth="4.6" strokeLinecap="round" fill="none" />
              </g>
            ) : (
              <g>
                <g
                  className={isRunning ? 'animate-doll-arm-run-a' : 'animate-doll-arm-walk-a'}
                  style={{ transformOrigin: '23px 38px' }}
                >
                  <line x1="23" y1="38" x2="15" y2="48" stroke="#fde2c8" strokeWidth="4.6" strokeLinecap="round" />
                </g>
                <g
                  className={isRunning ? 'animate-doll-arm-run-b' : 'animate-doll-arm-walk-b'}
                  style={{ transformOrigin: '41px 38px' }}
                >
                  <line x1="41" y1="38" x2="49" y2="48" stroke="#fde2c8" strokeWidth="4.6" strokeLinecap="round" />
                </g>
              </g>
            )}

            {/* Cute Head */}
            <circle cx="32" cy="24" r="12.2" fill="url(#dollFaceGrad)" />

            {/* Hair bangs + cute bow */}
            <path
              d="M20 22 Q24 10 32 11 Q40 10 44 22 Q39 16 32 18 Q25 16 20 22 Z"
              fill="#3b1538"
            />
            <g transform="translate(32, 10)">
              <ellipse cx="-5" cy="0" rx="4.5" ry="2.8" fill="#f472b6" />
              <ellipse cx="5" cy="0" rx="4.5" ry="2.8" fill="#f472b6" />
              <circle cx="0" cy="0" r="2.2" fill="#fde047" />
            </g>

            {/* Rosy Cheeks */}
            <circle cx="25.5" cy="27.2" r="2.1" fill="#fb7185" opacity={isSitting ? 0.35 : 0.6} />
            <circle cx="38.5" cy="27.2" r="2.1" fill="#fb7185" opacity={isSitting ? 0.35 : 0.6} />

            {/* Expressive Eyes & Mouth */}
            {isRunning ? (
              <>
                <path d="M25.2 23.8 Q27.2 21.5 29.2 23.8" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" fill="none" />
                <path d="M34.8 23.8 Q36.8 21.5 38.8 23.8" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" fill="none" />
                <path d="M28 28.2 Q32 33 36 28.2 Z" fill="#e11d48" />
              </>
            ) : isSitting ? (
              <>
                <line x1="25.2" y1="24.2" x2="29" y2="24.2" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" />
                <line x1="35" y1="24.2" x2="38.8" y2="24.2" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" />
                <path d="M29 30.2 Q32 27.8 35 30.2" stroke="#9f1239" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              </>
            ) : (
              <>
                <circle cx="27.3" cy="24" r="1.9" fill="#1e1b4b" />
                <circle cx="36.7" cy="24" r="1.9" fill="#1e1b4b" />
                <circle cx="27.9" cy="23.4" r="0.6" fill="#ffffff" />
                <circle cx="37.3" cy="23.4" r="0.6" fill="#ffffff" />
                <path d="M28.5 28.2 Q32 31.2 35.5 28.2" stroke="#be123c" strokeWidth="1.7" strokeLinecap="round" fill="none" />
              </>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};
