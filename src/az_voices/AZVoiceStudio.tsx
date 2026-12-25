import React from 'react';
import { Volume2 } from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import {
  AZ_ALPHABET_VOICES,
  AZ_CARD_STYLES,
  applyAZVoicePatch,
  buildAZVoiceIntro,
  findAZVoiceById,
  resolveAZCardStyle,
  type AZCardStyle,
  type AlphabetVoiceSpec,
} from './alphabetVoices';

interface AZVoiceStudioProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSpeakAZVoice: (text: string, spec: AlphabetVoiceSpec) => void;
}

function getLetterTileClasses(style: AZCardStyle, isSelected: boolean): string {
  switch (style) {
    case 'orbital':
      return `aspect-square rounded-full border-2 flex items-center justify-center transition-transform duration-150 active:scale-95 ${
        isSelected ? 'scale-105' : 'hover:scale-105'
      }`;
    case 'prism':
      return `aspect-square rounded-2xl rotate-45 border flex items-center justify-center transition-transform duration-150 active:scale-95 m-1.5 ${
        isSelected ? 'scale-105' : 'hover:scale-105'
      }`;
    case 'horizon':
      return `aspect-[4/3] rounded-xl border-b-2 border-x border-t flex items-center justify-center transition-transform duration-150 active:scale-95 ${
        isSelected ? 'scale-[1.04]' : 'hover:scale-[1.04]'
      }`;
    case 'glass':
    default:
      return `aspect-square rounded-2xl border flex items-center justify-center transition-transform duration-150 active:scale-95 ${
        isSelected ? 'scale-105' : 'hover:scale-105'
      }`;
  }
}

export const AZVoiceStudio: React.FC<AZVoiceStudioProps> = ({
  settings,
  onUpdateSettings,
  onSpeakAZVoice,
}) => {
  const activeStyle = resolveAZCardStyle(settings.azCardStyle);
  const activeVoice = findAZVoiceById(settings.azVoiceId);

  const handleSelectLetter = (spec: AlphabetVoiceSpec) => {
    onUpdateSettings(applyAZVoicePatch(spec));
    onSpeakAZVoice(buildAZVoiceIntro(spec, settings.language), spec);
  };

  return (
    <section
      aria-label="A to Z Letter Voices"
      className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-white leading-tight">
            {settings.language === 'bn' ? 'A – Z অক্ষর ভয়েস স্টাইল' : 'A – Z Letter Voices'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {activeVoice ? (
              <>
                <span className="text-cyan-200 font-semibold">{activeVoice.letter}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{settings.language === 'bn' ? activeVoice.nameBn : activeVoice.nameEn}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{activeVoice.voiceId}</span>
              </>
            ) : (
              <span>26 Letter Voices · Tap any letter</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Letter design style"
            className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-1"
          >
            {AZ_CARD_STYLES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={activeStyle === opt.id}
                data-testid={`az-style-${opt.id}`}
                onClick={() => onUpdateSettings({ azCardStyle: opt.id })}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeStyle === opt.id
                    ? 'bg-cyan-500/20 text-cyan-100'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {settings.language === 'bn' ? opt.banglaLabel : opt.label}
              </button>
            ))}
          </div>

          {activeVoice && (
            <button
              type="button"
              data-testid="az-replay-voice"
              onClick={() =>
                onSpeakAZVoice(buildAZVoiceIntro(activeVoice, settings.language), activeVoice)
              }
              aria-label={`Play voice ${activeVoice.letter}`}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {activeVoice.letter}
            </button>
          )}
        </div>
      </div>

      {/* Pure sculptural A–Z letter grid — each tile looks purely like a crafted letter emblem */}
      <div
        data-testid="az-voice-grid"
        data-az-style={activeStyle}
        className={`grid ${
          activeStyle === 'prism'
            ? 'grid-cols-5 sm:grid-cols-7 lg:grid-cols-9 gap-3 py-1'
            : 'grid-cols-6 sm:grid-cols-9 lg:grid-cols-13 gap-2.5'
        }`}
      >
        {AZ_ALPHABET_VOICES.map((spec) => {
          const isSelected = activeVoice?.id === spec.id;
          return (
            <button
              key={spec.id}
              type="button"
              data-testid={`az-letter-${spec.letter}`}
              aria-label={`${spec.letter} — ${spec.nameEn}`}
              title={`${spec.letter} · ${spec.nameEn} (${spec.nameBn})`}
              onClick={() => handleSelectLetter(spec)}
              className={`${getLetterTileClasses(activeStyle, isSelected)} cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400`}
              style={{
                borderColor: isSelected ? spec.primaryHex : `${spec.primaryHex}38`,
                background: isSelected
                  ? `radial-gradient(circle at 30% 25%, ${spec.primaryHex}42, #0b1026 72%, ${spec.secondaryHex}3a 100%)`
                  : `linear-gradient(145deg, ${spec.primaryHex}16 0%, rgba(10, 14, 34, 0.9) 62%, ${spec.secondaryHex}14 100%)`,
                boxShadow: isSelected
                  ? `0 0 20px ${spec.primaryHex}66`
                  : activeStyle === 'horizon'
                    ? `0 4px 12px -6px ${spec.primaryHex}55`
                    : 'none',
              }}
            >
              <span
                className={`font-display font-bold tracking-wide select-none ${
                  activeStyle === 'prism' ? '-rotate-45 text-lg' : 'text-xl'
                }`}
                style={{
                  backgroundImage: `linear-gradient(135deg, #ffffff 10%, ${spec.primaryHex} 62%, ${spec.secondaryHex} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {spec.letter}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
