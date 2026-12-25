import React from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import {
  computeBarScale,
  resolveMicDesign,
  type MicDesignId,
} from './micDesigns';

export interface FuturisticMicButtonProps {
  designId?: MicDesignId | string;
  isListening: boolean;
  isSpeaking: boolean;
  isThinking?: boolean;
  amplitude?: number;
  size?: 'lg' | 'sm';
  onClick?: () => void;
  ariaLabel?: string;
  dataTestId?: string;
  asPreview?: boolean;
}

const BAR_RATIOS = [0.42, 0.78, 1.0, 0.68, 0.48];

export const FuturisticMicButton: React.FC<FuturisticMicButtonProps> = ({
  designId,
  isListening,
  isSpeaking,
  isThinking = false,
  amplitude = 0,
  size = 'lg',
  onClick,
  ariaLabel,
  dataTestId,
  asPreview = false,
}) => {
  const design = resolveMicDesign(designId);
  const clampedAmp = Math.max(0, Math.min(1, amplitude));
  const isLg = size === 'lg';
  const dim = isLg ? 'h-28 w-28' : 'h-14 w-14';
  const iconDim = isLg ? 'h-9 w-9' : 'h-5 w-5';
  const coreDim = isLg ? 'h-[76px] w-[76px]' : 'h-10 w-10';
  const activeState = isListening || isSpeaking || isThinking;
  const lightsOn = asPreview || activeState;

  // Dynamic colorful hue shift synchronized to voice amplitude & speaking state
  const dynamicHue = Math.round(
    isSpeaking
      ? 290 + clampedAmp * 140
      : isThinking
        ? 45 + clampedAmp * 60
        : isListening
          ? 185 + clampedAmp * 175
          : 0
  );
  const activeColor = !lightsOn
    ? '#334155'
    : isListening || isSpeaking
      ? `hsl(${dynamicHue % 360}, 95%, 64%)`
      : isThinking
        ? '#fbbf24'
        : design.accentHex;
  const secondaryColor = !lightsOn
    ? '#1e293b'
    : isListening || isSpeaking
      ? `hsl(${(dynamicHue + 110) % 360}, 92%, 62%)`
      : design.secondaryHex;
  const tertiaryColor = !lightsOn
    ? '#0f172a'
    : `hsl(${(dynamicHue + 220) % 360}, 96%, 66%)`;
  const glowSpread = isLg ? Math.round(24 + clampedAmp * 34) : 12;

  const renderDesignVisual = () => {
    switch (design.id) {
      case 'quantum-halo':
        return (
          <>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full pointer-events-none ${
                isListening || isThinking ? 'animate-spin-slow' : ''
              }`}
            >
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={activeColor}
                strokeWidth={isLg ? '3' : '4'}
                strokeDasharray="18 10 8 10"
                strokeLinecap="round"
                opacity={activeState ? 0.95 : 0.62}
              />
              <circle
                cx="60"
                cy="60"
                r="43"
                fill="none"
                stroke={secondaryColor}
                strokeWidth={isLg ? '2' : '3'}
                strokeDasharray="24 14"
                strokeLinecap="round"
                opacity={activeState ? 0.85 : 0.45}
              />
            </svg>
            <div
              className={`relative z-10 flex ${coreDim} items-center justify-center rounded-full border transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `radial-gradient(circle at 32% 28%, ${activeColor}40, #0c1229 72%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 32 : 14}px ${activeColor}80`
                  : asPreview ? `0 0 ${isLg ? 18 : 8}px ${design.ringGlow}` : 'none',
              }}
            >
              {isSpeaking ? (
                <Volume2 className={`${iconDim} text-white`} />
              ) : isListening ? (
                <Mic className={`${iconDim} text-white`} />
              ) : (
                <MicOff className={`${iconDim} text-sky-100`} />
              )}
            </div>
          </>
        );

      case 'studio-capsule':
        return (
          <>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              <path
                d="M22 40 Q12 60 22 80"
                fill="none"
                stroke={activeColor}
                strokeWidth={isLg ? '3' : '4'}
                strokeLinecap="round"
                opacity={activeState ? 0.95 : 0.45}
                className={isListening || isSpeaking ? 'animate-prism-breath' : ''}
              />
              <path
                d="M98 40 Q108 60 98 80"
                fill="none"
                stroke={activeColor}
                strokeWidth={isLg ? '3' : '4'}
                strokeLinecap="round"
                opacity={activeState ? 0.95 : 0.45}
                className={isListening || isSpeaking ? 'animate-prism-breath' : ''}
              />
              <path
                d="M12 30 Q2 60 12 90"
                fill="none"
                stroke={secondaryColor}
                strokeWidth={isLg ? '2' : '3'}
                strokeLinecap="round"
                opacity={activeState ? 0.72 : 0.25}
              />
              <path
                d="M108 30 Q118 60 108 90"
                fill="none"
                stroke={secondaryColor}
                strokeWidth={isLg ? '2' : '3'}
                strokeLinecap="round"
                opacity={activeState ? 0.72 : 0.25}
              />
            </svg>
            <div
              className={`relative z-10 flex ${
                isLg ? 'h-[86px] w-[60px]' : 'h-12 w-8'
              } flex-col items-center justify-center rounded-[999px] border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `linear-gradient(180deg, ${activeColor}35 0%, #0b1124 45%, ${secondaryColor}40 100%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 32 : 14}px ${activeColor}85`
                  : asPreview ? `0 0 ${isLg ? 20 : 8}px ${design.ringGlow}` : 'none',
              }}
            >
              {isSpeaking ? (
                <Volume2 className={`${isLg ? 'h-8 w-8' : 'h-4 w-4'} text-white`} />
              ) : isListening ? (
                <Mic className={`${isLg ? 'h-8 w-8' : 'h-4 w-4'} text-white`} />
              ) : (
                <Mic className={`${isLg ? 'h-8 w-8' : 'h-4 w-4'} text-teal-100`} />
              )}
              {isLg && (
                <div className="mt-1.5 flex gap-1" aria-hidden="true">
                  <span className="h-0.5 w-3 rounded-full bg-white/35" />
                  <span className="h-0.5 w-3 rounded-full bg-white/35" />
                </div>
              )}
            </div>
          </>
        );

      case 'aurora-prism':
        return (
          <>
            <div
              aria-hidden="true"
              className={`absolute ${
                isLg ? 'h-20 w-20 rounded-2xl' : 'h-10 w-10 rounded-lg'
              } rotate-45 border transition-transform duration-200 pointer-events-none ${
                isListening || isThinking ? 'animate-prism-breath' : ''
              }`}
              style={{
                borderColor: secondaryColor,
                background: `linear-gradient(135deg, ${activeColor}1c, ${secondaryColor}18)`,
                opacity: activeState ? 0.95 : 0.65,
              }}
            />
            <div
              className={`relative z-10 flex ${
                isLg ? 'h-[72px] w-[72px] rounded-2xl' : 'h-9 w-9 rounded-lg'
              } rotate-45 items-center justify-center border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `linear-gradient(135deg, ${activeColor}3b, #0c0f24 68%, ${secondaryColor}45)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 32 : 14}px ${activeColor}80`
                  : asPreview ? `0 0 ${isLg ? 20 : 8}px ${design.ringGlow}` : 'none',
              }}
            >
              <div className="-rotate-45 flex items-center justify-center">
                {isSpeaking ? (
                  <Volume2 className={`${isLg ? 'h-8 w-8' : 'h-4 w-4'} text-white`} />
                ) : isListening ? (
                  <Mic className={`${isLg ? 'h-8 w-8' : 'h-4 w-4'} text-white`} />
                ) : (
                  <MicOff className={`${isLg ? 'h-7 w-7' : 'h-4 w-4'} text-pink-100`} />
                )}
              </div>
            </div>
          </>
        );

      case 'matrix-wave':
        return (
          <>
            <div
              aria-hidden="true"
              className={`absolute inset-1 rounded-3xl border pointer-events-none ${
                isListening || isSpeaking ? 'animate-pulse-ring' : ''
              }`}
              style={{
                borderColor: activeColor,
                opacity: activeState ? 0.65 : 0.25,
              }}
            />
            <div
              className={`relative z-10 flex ${
                isLg ? 'h-[82px] w-[96px] rounded-3xl px-4' : 'h-11 w-12 rounded-xl px-2'
              } items-center justify-center gap-1.5 border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `linear-gradient(160deg, #07131e 0%, #0d1630 58%, ${secondaryColor}30 100%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 30 : 12}px ${activeColor}75`
                  : asPreview ? `0 0 ${isLg ? 16 : 8}px ${design.ringGlow}` : 'none',
              }}
            >
              {BAR_RATIOS.map((ratio, idx) => {
                const scale = computeBarScale(ratio, amplitude, isListening || isThinking, isSpeaking);
                return (
                  <span
                    key={idx}
                    className={`rounded-full transition-transform duration-150 ${
                      isLg ? 'h-10 w-2' : 'h-5 w-1'
                    } ${activeState ? 'animate-wave-bar' : ''}`}
                    style={{
                      transform: `scaleY(${scale})`,
                      animationDelay: `${idx * 110}ms`,
                      background:
                        idx === 2
                          ? `linear-gradient(180deg, #ffffff, ${activeColor})`
                          : `linear-gradient(180deg, ${activeColor}, ${secondaryColor})`,
                    }}
                  />
                );
              })}
            </div>
          </>
        );

      case 'nova-crown':
        return (
          <>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full pointer-events-none ${
                isListening || isThinking ? 'animate-spin-slow' : ''
              }`}
            >
              {Array.from({ length: 12 }).map((_, idx) => (
                <line
                  key={idx}
                  x1="60"
                  y1="8"
                  x2="60"
                  y2={idx % 2 === 0 ? '20' : '16'}
                  stroke={idx % 2 === 0 ? activeColor : secondaryColor}
                  strokeWidth={isLg ? '3' : '4'}
                  strokeLinecap="round"
                  transform={`rotate(${idx * 30} 60 60)`}
                  opacity={activeState ? 0.95 : 0.6}
                />
              ))}
            </svg>
            <div
              className={`relative z-10 flex ${coreDim} items-center justify-center rounded-full border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `radial-gradient(circle at 35% 30%, ${activeColor}48, #1a1106 72%, ${secondaryColor}35 100%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 36 : 14}px ${activeColor}85`
                  : asPreview ? `0 0 ${isLg ? 20 : 10}px ${design.ringGlow}` : 'none',
              }}
            >
              {isSpeaking ? (
                <Volume2 className={`${iconDim} text-white`} />
              ) : isListening ? (
                <Mic className={`${iconDim} text-white`} />
              ) : (
                <Mic className={`${iconDim} text-amber-100`} />
              )}
            </div>
          </>
        );

      case 'sonic-hex':
        return (
          <>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full pointer-events-none ${
                isListening || isSpeaking ? 'animate-pulse-ring' : ''
              }`}
            >
              <polygon
                points="60,6 106,33 106,87 60,114 14,87 14,33"
                fill="none"
                stroke={secondaryColor}
                strokeWidth={isLg ? '2.5' : '3.5'}
                opacity={activeState ? 0.85 : 0.45}
              />
            </svg>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              <polygon
                points="60,16 98,38 98,82 60,104 22,82 22,38"
                fill="rgba(11, 20, 44, 0.9)"
                stroke={activeColor}
                strokeWidth={isLg ? '2.5' : '3.5'}
                opacity={0.95}
              />
            </svg>
            <div className="relative z-10 flex items-center justify-center">
              {isSpeaking ? (
                <Volume2 className={`${iconDim} text-white`} />
              ) : isListening ? (
                <Mic className={`${iconDim} text-white`} />
              ) : (
                <MicOff className={`${iconDim} text-blue-100`} />
              )}
            </div>
          </>
        );

      case 'pulse-horizon':
        return (
          <>
            <div
              className={`relative z-10 flex ${
                isLg ? 'h-[64px] w-[108px] px-4' : 'h-9 w-14 px-1.5'
              } items-center justify-between rounded-full border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `linear-gradient(90deg, ${secondaryColor}28 0%, #0b0e24 50%, ${activeColor}32 100%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 32 : 12}px ${activeColor}80`
                  : asPreview ? `0 0 ${isLg ? 18 : 8}px ${design.ringGlow}` : 'none',
              }}
            >
              <span
                className={`rounded-full ${isLg ? 'h-5 w-1' : 'h-3 w-0.5'} ${
                  activeState ? 'animate-wave-bar' : ''
                }`}
                style={{ backgroundColor: secondaryColor }}
              />
              {isSpeaking ? (
                <Volume2 className={`${isLg ? 'h-7 w-7' : 'h-4 w-4'} text-white`} />
              ) : isListening ? (
                <Mic className={`${isLg ? 'h-7 w-7' : 'h-4 w-4'} text-white`} />
              ) : (
                <Mic className={`${isLg ? 'h-7 w-7' : 'h-4 w-4'} text-purple-100`} />
              )}
              <span
                className={`rounded-full ${isLg ? 'h-5 w-1' : 'h-3 w-0.5'} ${
                  activeState ? 'animate-wave-bar' : ''
                }`}
                style={{ backgroundColor: activeColor, animationDelay: '180ms' }}
              />
            </div>
          </>
        );

      case 'cyber-orb':
      default:
        return (
          <>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full pointer-events-none ${
                isListening || isThinking ? 'animate-spin-slow' : ''
              }`}
            >
              <ellipse
                cx="60"
                cy="60"
                rx="54"
                ry="28"
                transform="rotate(-24 60 60)"
                fill="none"
                stroke={activeColor}
                strokeWidth={isLg ? '2.5' : '3'}
                opacity={activeState ? 0.92 : 0.55}
              />
            </svg>
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className={`absolute inset-0 h-full w-full pointer-events-none ${
                isListening || isSpeaking ? 'animate-spin-reverse-slow' : ''
              }`}
            >
              <ellipse
                cx="60"
                cy="60"
                rx="52"
                ry="24"
                transform="rotate(32 60 60)"
                fill="none"
                stroke={secondaryColor}
                strokeWidth={isLg ? '2' : '3'}
                opacity={activeState ? 0.85 : 0.45}
              />
            </svg>
            <div
              className={`relative z-10 flex ${coreDim} items-center justify-center rounded-full border-2 transition-transform duration-150`}
              style={{
                borderColor: activeColor,
                background: `radial-gradient(circle at 30% 28%, ${activeColor}48, ${secondaryColor}28 52%, #090d22 100%)`,
                boxShadow: activeState
                  ? `0 0 ${isLg ? 36 : 14}px ${activeColor}85`
                  : asPreview ? `0 0 ${isLg ? 22 : 10}px ${design.ringGlow}` : 'none',
              }}
            >
              {isSpeaking ? (
                <Volume2 className={`${iconDim} text-white`} />
              ) : isListening ? (
                <Mic className={`${iconDim} text-white`} />
              ) : (
                <MicOff className={`${iconDim} text-cyan-100`} />
              )}
            </div>
          </>
        );
    }
  };

  if (asPreview) {
    return (
      <div
        className={`relative flex ${dim} items-center justify-center select-none`}
        aria-hidden="true"
      >
        {renderDesignVisual()}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid={dataTestId}
      data-mic-design={design.id}
      data-lights-on={activeState ? 'true' : 'false'}
      onClick={onClick}
      aria-label={ariaLabel}
      className={`relative flex ${dim} items-center justify-center rounded-full transition-all duration-300 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400`}
      style={{
        filter: activeState ? 'brightness(1.08)' : 'brightness(0.72) saturate(0.25)',
      }}
    >
      {/* Colorful voice-reactive rainbow aura (strictly OFF when silent/idle) */}
      {activeState && (
        <>
          <span
            aria-hidden="true"
            className="absolute -inset-2.5 rounded-full animate-rainbow-spin pointer-events-none opacity-90 blur-md transition-transform duration-150"
            style={{
              background: `conic-gradient(from 0deg, ${activeColor}, ${secondaryColor}, ${tertiaryColor}, #fde047, #f472b6, ${activeColor})`,
              transform: `scale(${1 + clampedAmp * 0.24})`,
            }}
          />
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full animate-rainbow-spin pointer-events-none p-[2.5px]"
            style={{
              background: `conic-gradient(from 180deg, ${activeColor}, ${secondaryColor}, ${tertiaryColor}, ${activeColor})`,
              boxShadow: `0 0 ${glowSpread}px ${activeColor}`,
            }}
          >
            <span className="block h-full w-full rounded-full bg-[#060818]" />
          </span>
        </>
      )}
      {isListening && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 animate-pulse-ring pointer-events-none"
          style={{ borderColor: activeColor }}
        />
      )}
      {renderDesignVisual()}
    </button>
  );
};
