import React, { useState } from 'react';
import { Volume2, Check, Heart } from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import {
  EMOTION_MOODS,
  EMOTION_SOUL_ASSISTANT,
  NEW_MODEL_ASSISTANTS,
  OLD_CLASSIC_ASSISTANTS,
  applyCharacterSelectionPatch,
  buildCharacterIntroText,
  findCharacterById,
  getEmotionMoodById,
  type CharacterCategory,
  type VoiceCharacter,
} from './roster';
import { CharacterLogo } from './CharacterLogo';

interface VoiceUniversePanelProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSpeakCharacterIntro: (text: string, character: VoiceCharacter, moodId?: string) => void;
}

export const VoiceUniversePanel: React.FC<VoiceUniversePanelProps> = ({
  settings,
  onUpdateSettings,
  onSpeakCharacterIntro,
}) => {
  const activeCharacter = findCharacterById(settings.voiceCharacterId);
  const [activeTab, setActiveTab] = useState<CharacterCategory>(
    activeCharacter?.category ?? 'new'
  );
  const activeMood = getEmotionMoodById(settings.emotionMoodId);

  const handleSelectCharacter = (character: VoiceCharacter, speakIntro = false) => {
    const moodId = character.category === 'emotion' ? activeMood.id : undefined;
    onUpdateSettings(applyCharacterSelectionPatch(character, moodId));
    if (speakIntro) {
      const intro = buildCharacterIntroText(character, settings.language, moodId);
      onSpeakCharacterIntro(intro, character, moodId);
    }
  };

  const handleSelectEmotionMood = (moodId: string) => {
    const mood = getEmotionMoodById(moodId);
    onUpdateSettings({
      ...applyCharacterSelectionPatch(EMOTION_SOUL_ASSISTANT, mood.id),
      emotionMoodId: mood.id,
    });
  };

  const list = activeTab === 'new' ? NEW_MODEL_ASSISTANTS : OLD_CLASSIC_ASSISTANTS;

  return (
    <section
      aria-label="Voice Assistants Universe"
      className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white leading-tight">
            {settings.language === 'bn'
              ? 'ভয়েস অ্যাসিস্ট্যান্ট ও ইউনিক লোগো স্টুডিও'
              : 'Voice Assistants & Custom Logos'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            <span>{activeCharacter ? activeCharacter.nameBn : 'Default Profile'}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{NEW_MODEL_ASSISTANTS.length} New</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{OLD_CLASSIC_ASSISTANTS.length} Classic</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>1 Human Emotion</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Voice assistant categories"
          className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-1 overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'new'}
            data-testid="tab-vu-new"
            onClick={() => setActiveTab('new')}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'new'
                ? 'bg-cyan-500/20 text-cyan-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            New 15
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'old'}
            data-testid="tab-vu-old"
            onClick={() => setActiveTab('old')}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'old'
                ? 'bg-amber-500/20 text-amber-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Old 20
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'emotion'}
            data-testid="tab-vu-emotion"
            onClick={() => setActiveTab('emotion')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'emotion'
                ? 'bg-pink-500/20 text-pink-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            Emotions
          </button>
        </div>
      </div>

      {/* Active selected character spotlight */}
      {activeCharacter &&
        !(activeTab === 'emotion' && activeCharacter.id === EMOTION_SOUL_ASSISTANT.id) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-slate-950/60 px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <CharacterLogo
              logo={activeCharacter.logo}
              size="md"
              active
              seedId={`active-${activeCharacter.id}`}
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {activeCharacter.nameBn}
                <span aria-hidden="true" className="mx-1.5 text-slate-500 font-normal">·</span>
                <span className="text-xs font-medium text-cyan-200">{activeCharacter.nameEn}</span>
              </p>
              <p className="text-xs text-slate-400 truncate">
                {activeCharacter.roleBn}
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{activeCharacter.voiceId}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{activeCharacter.speechRate.toFixed(2)}x</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="speak-active-character-name"
            onClick={() => {
              const intro = buildCharacterIntroText(
                activeCharacter,
                settings.language,
                activeMood.id
              );
              onSpeakCharacterIntro(intro, activeCharacter, activeMood.id);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" />
            {settings.language === 'bn' ? 'নাম শোনো' : 'Hear Name'}
          </button>
        </div>
      )}

      {activeTab === 'emotion' ? (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-pink-400/35 bg-gradient-to-br from-pink-950/35 via-slate-950/75 to-indigo-950/40 p-4">
            <div className="flex items-center gap-4">
              <CharacterLogo
                logo={EMOTION_SOUL_ASSISTANT.logo}
                size="lg"
                active={activeCharacter?.id === EMOTION_SOUL_ASSISTANT.id}
                seedId="hero-emotion"
              />
              <div>
                <h3 className="text-base font-bold text-white">
                  {EMOTION_SOUL_ASSISTANT.nameBn}
                  <span aria-hidden="true" className="mx-1.5 text-slate-500 font-normal">·</span>
                  <span className="text-xs font-medium text-pink-200">
                    {EMOTION_SOUL_ASSISTANT.nameEn}
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {EMOTION_SOUL_ASSISTANT.roleBn}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="select-emotion-soul"
              onClick={() => handleSelectCharacter(EMOTION_SOUL_ASSISTANT, true)}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-pink-400/55 bg-pink-500/20 px-4 text-xs font-semibold text-pink-100 hover:bg-pink-500/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
              {activeCharacter?.id === EMOTION_SOUL_ASSISTANT.id
                ? 'Active · Hear Voice'
                : 'Select & Hear'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {EMOTION_MOODS.map((mood) => {
              const isMoodSelected =
                activeCharacter?.id === EMOTION_SOUL_ASSISTANT.id &&
                activeMood.id === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  data-testid={`select-mood-${mood.id}`}
                  onClick={() => handleSelectEmotionMood(mood.id)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-colors min-h-[44px] cursor-pointer ${
                    isMoodSelected
                      ? 'border-pink-400/75 bg-pink-500/18 text-white'
                      : 'border-white/10 bg-slate-950/55 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate" style={{ color: isMoodSelected ? '#fff' : mood.accentHex }}>
                      {mood.labelBn}
                    </span>
                    {isMoodSelected && <Check className="h-3.5 w-3.5 text-pink-300 shrink-0" />}
                  </div>
                  <span className="text-[11px] text-slate-400 leading-snug line-clamp-1">
                    {mood.subtitleBn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-[380px] overflow-y-auto pr-1">
          {list.map((character) => {
            const isSelected = activeCharacter?.id === character.id;
            return (
              <div
                key={character.id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 transition-colors ${
                  isSelected
                    ? 'border-cyan-400/75 bg-cyan-500/14 text-white'
                    : 'border-white/10 bg-slate-950/55 text-slate-300 hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  data-testid={`select-character-${character.id}`}
                  onClick={() => handleSelectCharacter(character, false)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer min-h-[44px]"
                >
                  <CharacterLogo
                    logo={character.logo}
                    size="sm"
                    active={isSelected}
                    seedId={character.id}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-white truncate">
                        {character.nameBn}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-cyan-300 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {character.roleBn}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={`Hear ${character.nameEn} speak their name`}
                  title={`Hear ${character.nameEn}`}
                  data-testid={`speak-character-${character.id}`}
                  onClick={() => handleSelectCharacter(character, true)}
                  className="h-9 w-9 shrink-0 rounded-xl border border-white/12 bg-white/5 flex items-center justify-center text-cyan-200 hover:border-cyan-400/50 hover:bg-cyan-500/15 transition-colors cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
