import React, { useState } from 'react';
import { Cpu, Mic2, SlidersHorizontal, Check } from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import {
  MIC_DESIGNS,
  resolveMicDesign,
} from './micDesigns';
import {
  NEXT_GEN_MODEL_PRESETS,
  VOICE_ASSISTANT_MODES,
  applyModelPresetPatch,
  applyVoiceModePatch,
  findMatchingModelPreset,
  resolveVoiceMode,
} from './modelProfiles';
import { FuturisticMicButton } from './FuturisticMicButton';

type UpdateTab = 'mic' | 'models' | 'assistants';

interface ProMaxUpdateDockProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export const ProMaxUpdateDock: React.FC<ProMaxUpdateDockProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [activeTab, setActiveTab] = useState<UpdateTab>('mic');

  const activeMic = resolveMicDesign(settings.micDesignId);
  const activePreset = findMatchingModelPreset(settings);
  const activeMode = resolveVoiceMode(settings.voiceModeId);

  return (
    <section
      aria-label="Pro Max Studio Controls"
      className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white leading-tight">
            Pro Max 8.5 Studio Controls
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            <span>{activeMic.name}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{activePreset.label}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{activeMode.title}</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Studio selector tabs"
          className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mic'}
            data-testid="tab-mic-designs"
            onClick={() => setActiveTab('mic')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'mic'
                ? 'bg-cyan-500/20 text-cyan-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Mic Style
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'models'}
            data-testid="tab-ai-models"
            onClick={() => setActiveTab('models')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'models'
                ? 'bg-cyan-500/20 text-cyan-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Models
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'assistants'}
            data-testid="tab-voice-modes"
            onClick={() => setActiveTab('assistants')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'assistants'
                ? 'bg-cyan-500/20 text-cyan-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic2 className="h-3.5 w-3.5" />
            Assistants
          </button>
        </div>
      </div>

      {activeTab === 'mic' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {MIC_DESIGNS.map((design) => {
            const isSelected = activeMic.id === design.id;
            return (
              <button
                key={design.id}
                type="button"
                data-testid={`select-mic-${design.id}`}
                onClick={() => onUpdateSettings({ micDesignId: design.id })}
                className={`group flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-colors cursor-pointer min-h-[44px] ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/12 text-white'
                    : 'border-white/10 bg-slate-950/55 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <FuturisticMicButton
                  designId={design.id}
                  isListening={isSelected}
                  isSpeaking={false}
                  amplitude={isSelected ? 0.6 : 0}
                  size="sm"
                  asPreview
                />
                <div className="w-full">
                  <div className="flex items-center justify-center gap-1 text-xs font-semibold leading-tight">
                    <span className="truncate">{design.name}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-cyan-300 shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {design.banglaName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'models' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {NEXT_GEN_MODEL_PRESETS.map((preset) => {
            const isSelected = activePreset.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`select-model-${preset.id}`}
                onClick={() => onUpdateSettings(applyModelPresetPatch(preset))}
                className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer min-h-[44px] ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/12 text-white'
                    : 'border-white/10 bg-slate-950/55 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">{preset.label}</span>
                  {isSelected && <Check className="h-4 w-4 text-cyan-300 shrink-0" />}
                </div>
                <p className="text-[11px] text-cyan-200/80">{preset.engineLabel}</p>
                <p className="text-xs text-slate-400 leading-snug mt-0.5">
                  {settings.language === 'bn' ? preset.banglaSummary : preset.strength}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'assistants' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {VOICE_ASSISTANT_MODES.map((mode) => {
            const isSelected = activeMode.id === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                data-testid={`select-voice-mode-${mode.id}`}
                onClick={() => onUpdateSettings(applyVoiceModePatch(mode))}
                className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer min-h-[44px] ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/12 text-white'
                    : 'border-white/10 bg-slate-950/55 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {settings.language === 'bn' ? mode.banglaTitle : mode.title}
                  </span>
                  {isSelected && <Check className="h-4 w-4 text-cyan-300 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-400">{mode.subtitle}</p>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
