import React from 'react';
import type { CharacterLogoSpec } from './roster';

interface CharacterLogoProps {
  logo: CharacterLogoSpec;
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  seedId: string;
}

function renderOuterFrame(
  frame: CharacterLogoSpec['frame'],
  gradId: string,
  primaryHex: string,
  secondaryHex: string,
  isHeart: boolean
) {
  if (isHeart) {
    // Dedicated jewel-like holographic heart-prism crest for the single Emotion Soul assistant
    return (
      <>
        <polygon
          points="32,2 56,16 56,48 32,62 8,48 8,16"
          fill={`url(#${gradId}-bg)`}
          stroke={`url(#${gradId}-stroke)`}
          strokeWidth="2.4"
        />
        <polygon
          points="32,7 51,18 51,46 32,57 13,46 13,18"
          fill="none"
          stroke={secondaryHex}
          strokeWidth="1"
          strokeDasharray="5 3"
          opacity="0.72"
        />
        <circle cx="32" cy="2" r="2.2" fill="#ffffff" />
        <circle cx="56" cy="16" r="1.7" fill={primaryHex} />
        <circle cx="8" cy="48" r="1.7" fill={secondaryHex} />
        <circle cx="32" cy="62" r="2" fill={primaryHex} />
      </>
    );
  }

  switch (frame) {
    case 0:
      // Dual-Layer Digital Hex Shield with circuit corner nodes
      return (
        <>
          <polygon
            points="32,3 57,17 57,47 32,61 7,47 7,17"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <polygon
            points="32,9 51,20 51,44 32,55 13,44 13,20"
            fill="none"
            stroke={primaryHex}
            strokeWidth="0.9"
            strokeDasharray="4 3"
            opacity="0.58"
          />
          <circle cx="32" cy="3" r="2" fill="#ffffff" />
          <circle cx="57" cy="47" r="1.5" fill={secondaryHex} />
          <circle cx="7" cy="17" r="1.5" fill={primaryHex} />
        </>
      );
    case 1:
      // Futuristic Octagonal Cyber Crest
      return (
        <>
          <polygon
            points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <polygon
            points="22,9 42,9 55,22 55,42 42,55 22,55 9,42 9,22"
            fill="none"
            stroke={secondaryHex}
            strokeWidth="0.9"
            opacity="0.55"
          />
          <circle cx="20" cy="4" r="1.6" fill={primaryHex} />
          <circle cx="44" cy="4" r="1.6" fill="#ffffff" />
          <circle cx="60" cy="44" r="1.6" fill={secondaryHex} />
          <circle cx="4" cy="20" r="1.6" fill={primaryHex} />
        </>
      );
    case 2:
      // Rotated Holographic Prism Diamond
      return (
        <>
          <rect
            x="13"
            y="13"
            width="38"
            height="38"
            rx="10"
            transform="rotate(45 32 32)"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <rect
            x="18"
            y="18"
            width="28"
            height="28"
            rx="7"
            transform="rotate(45 32 32)"
            fill="none"
            stroke={primaryHex}
            strokeWidth="0.9"
            strokeDasharray="3 3"
            opacity="0.6"
          />
          <circle cx="32" cy="5" r="2" fill="#ffffff" />
          <circle cx="59" cy="32" r="1.6" fill={secondaryHex} />
          <circle cx="5" cy="32" r="1.6" fill={primaryHex} />
        </>
      );
    case 3:
      // Sleek Digital Squircle Glass Matrix
      return (
        <>
          <rect
            x="5"
            y="5"
            width="54"
            height="54"
            rx="17"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <rect
            x="10"
            y="10"
            width="44"
            height="44"
            rx="13"
            fill="none"
            stroke={secondaryHex}
            strokeWidth="0.9"
            strokeDasharray="6 3"
            opacity="0.58"
          />
          <rect x="24" y="3" width="16" height="2.4" rx="1.2" fill={primaryHex} />
          <rect x="24" y="58.6" width="16" height="2.4" rx="1.2" fill={secondaryHex} />
        </>
      );
    case 4:
      // Orbital Telemetry Halo Circle
      return (
        <>
          <circle
            cx="32"
            cy="32"
            r="27"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <circle
            cx="32"
            cy="32"
            r="22"
            fill="none"
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="1.2"
            strokeDasharray="6 4 2 4"
            opacity="0.78"
          />
          <circle cx="32" cy="5" r="2" fill="#ffffff" />
          <circle cx="54" cy="48" r="1.6" fill={primaryHex} />
        </>
      );
    case 5:
    default:
      // Luminous Crown Star Core
      return (
        <>
          <circle
            cx="32"
            cy="32"
            r="27.5"
            fill={`url(#${gradId}-bg)`}
            stroke={`url(#${gradId}-stroke)`}
            strokeWidth="2.4"
          />
          <path
            d="M32 9 L36.5 18.5 L47 19.5 L39 26.5 L41 37 L32 31.8 L23 37 L25 26.5 L17 19.5 L27.5 18.5 Z"
            fill={`url(#${gradId}-stroke)`}
            opacity="0.18"
          />
          <circle cx="32" cy="4.5" r="2" fill="#ffffff" />
          <circle cx="10" cy="48" r="1.6" fill={secondaryHex} />
          <circle cx="54" cy="48" r="1.6" fill={primaryHex} />
        </>
      );
  }
}

function renderInnerMotif(
  motif: CharacterLogoSpec['motif'],
  color: string,
  secondary: string,
  isHeart: boolean
) {
  if (isHeart) {
    return (
      <>
        <path
          d="M32 50 C14 39 11 25 20 18 C25 14 30 18 32 22 C34 18 39 14 44 18 C53 25 50 39 32 50 Z"
          fill={color}
          fillOpacity="0.32"
          stroke={secondary}
          strokeWidth="1.2"
        />
        <path
          d="M15 33 L23 33 L26 27 L30 39 L34 25 L38 35 L41 33 L49 33"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.8"
        />
      </>
    );
  }

  switch (motif) {
    case 0:
      return (
        <>
          <circle cx="32" cy="32" r="17" fill="none" stroke={color} strokeWidth="1.2" opacity="0.58" />
          <path d="M19 19 L25 25 M45 19 L39 25 M19 45 L25 39 M45 45 L39 39" stroke={secondary} strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
        </>
      );
    case 1:
      return (
        <>
          <ellipse cx="32" cy="32" rx="22" ry="9.5" transform="rotate(-26 32 32)" fill="none" stroke={color} strokeWidth="1.3" opacity="0.72" />
          <ellipse cx="32" cy="32" rx="22" ry="9.5" transform="rotate(26 32 32)" fill="none" stroke={secondary} strokeWidth="0.9" opacity="0.45" />
        </>
      );
    case 2:
      return (
        <path
          d="M14 32 L22 20 L42 20 L50 32 L42 44 L22 44 Z"
          fill={color}
          fillOpacity="0.08"
          stroke={color}
          strokeWidth="1.2"
          opacity="0.65"
        />
      );
    case 3:
      return (
        <>
          <line x1="11" y1="32" x2="18" y2="32" stroke={color} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <line x1="46" y1="32" x2="53" y2="32" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <line x1="32" y1="11" x2="32" y2="17" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          <line x1="32" y1="47" x2="32" y2="53" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
        </>
      );
    case 4:
      return (
        <rect
          x="19"
          y="19"
          width="26"
          height="26"
          rx="6"
          transform="rotate(45 32 32)"
          fill={secondary}
          fillOpacity="0.08"
          stroke={color}
          strokeWidth="1.15"
          opacity="0.6"
        />
      );
    case 5:
    default:
      return (
        <path
          d="M32 49 C16 39 12 27 20 19 C25 15 30 18 32 22 C34 18 39 15 44 19 C52 27 48 39 32 49 Z"
          fill={color}
          opacity="0.26"
        />
      );
  }
}

export const CharacterLogo: React.FC<CharacterLogoProps> = ({
  logo,
  size = 'md',
  active = false,
  seedId,
}) => {
  const safeId = `clogo-${seedId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dim = size === 'lg' ? 'h-16 w-16' : size === 'sm' ? 'h-10 w-10' : 'h-12 w-12';
  const isHeart = logo.monogram === '♥';
  const fontSize = isHeart ? '20' : '14.5';

  return (
    <div
      className={`relative ${dim} shrink-0 flex items-center justify-center transition-transform duration-200 ${
        active ? 'scale-105' : ''
      }`}
      style={{
        filter: active
          ? `drop-shadow(0 0 12px ${logo.primaryHex}cc)`
          : `drop-shadow(0 0 5px ${logo.primaryHex}44)`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <defs>
          <linearGradient id={`${safeId}-stroke`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={logo.primaryHex} />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="100%" stopColor={logo.secondaryHex} />
          </linearGradient>
          <radialGradient id={`${safeId}-bg`} cx="30%" cy="24%" r="78%">
            <stop offset="0%" stopColor={logo.primaryHex} stopOpacity="0.42" />
            <stop offset="58%" stopColor="#080d22" stopOpacity="0.97" />
            <stop offset="100%" stopColor={logo.secondaryHex} stopOpacity="0.34" />
          </radialGradient>
        </defs>
        {renderOuterFrame(logo.frame, safeId, logo.primaryHex, logo.secondaryHex, isHeart)}
        {renderInnerMotif(logo.motif, logo.primaryHex, logo.secondaryHex, isHeart)}
        <text
          x="32"
          y={isHeart ? '38.5' : '37'}
          textAnchor="middle"
          fill="#f8fafc"
          fontSize={fontSize}
          fontWeight="800"
          fontFamily="Outfit, system-ui, sans-serif"
          letterSpacing="0.04em"
          style={{ textShadow: `0 0 8px ${logo.primaryHex}` }}
        >
          {logo.monogram}
        </text>
      </svg>
    </div>
  );
};
