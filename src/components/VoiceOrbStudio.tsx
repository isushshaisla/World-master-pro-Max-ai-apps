import React from 'react';
import { Trash2 } from 'lucide-react';
import type {
  OrbParticleStyle,
  OrbRingStyle,
  OrbState,
  OrbThemeConfig,
} from '../utils/voiceOrbLogic';
import { BUILTIN_ORB_THEMES } from '../utils/voiceOrbLogic';
import { VoiceOrbCanvas } from './VoiceOrbCanvas';

interface VoiceOrbStudioProps {
  orbState: OrbState;
  amplitude: number;
  activeTheme: OrbThemeConfig;
  savedThemes: OrbThemeConfig[];
  onSelectState: (state: OrbState) => void;
  onUpdateTheme: (patch: Partial<OrbThemeConfig>) => void;
  onApplyTheme: (theme: OrbThemeConfig) => void;
  onDeleteCustomTheme: (id: string) => void;
}

export const VoiceOrbStudio: React.FC<VoiceOrbStudioProps> = ({
  orbState,
  amplitude,
  activeTheme,
  savedThemes,
  onSelectState,
  onUpdateTheme,
  onApplyTheme,
  onDeleteCustomTheme,
}) => {

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Live 3D Orb Preview */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <VoiceOrbCanvas
            orbState={orbState}
            amplitude={amplitude}
            theme={activeTheme}
            isListening={orbState === 'LISTENING'}
            isSpeaking={orbState === 'SPEAKING'}
            showStateTester={false}
            showFooterStatus={false}
            onSelectState={onSelectState}
            onTapOrb={() =>
              onSelectState(
                orbState === 'IDLE'
                  ? 'LISTENING'
                  : orbState === 'LISTENING'
                    ? 'THINKING'
                    : orbState === 'THINKING'
                      ? 'SPEAKING'
                      : orbState === 'SPEAKING'
                        ? 'SPEECH_END'
                        : 'IDLE'
              )
            }
          />
        </section>

        {/* Right: Customizer Controls */}
        <section className="lg:col-span-7 glass-panel rounded-3xl p-5 flex flex-col gap-5">
          <div className="space-y-5">
              {/* Colors & Gradients */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="flex items-center justify-between rounded-2xl border border-white/12 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <span>Primary</span>
                  <input
                    type="color"
                    aria-label="Primary orb color"
                    value={activeTheme.primaryColor}
                    onChange={(e) => onUpdateTheme({ primaryColor: e.target.value })}
                    className="h-7 w-10 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between rounded-2xl border border-white/12 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <span>Secondary</span>
                  <input
                    type="color"
                    aria-label="Secondary orb color"
                    value={activeTheme.secondaryColor}
                    onChange={(e) => onUpdateTheme({ secondaryColor: e.target.value })}
                    className="h-7 w-10 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between rounded-2xl border border-white/12 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
                  <span>Waveform</span>
                  <input
                    type="color"
                    aria-label="Waveform accent color"
                    value={activeTheme.accentColor}
                    onChange={(e) => onUpdateTheme({ accentColor: e.target.value })}
                    className="h-7 w-10 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              {/* Sliders: Orb Size, Animation Speed, Glow Intensity */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Orb Size</span>
                    <span className="font-mono tabular-nums">
                      {activeTheme.orbSize.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Orb size"
                    min={0.65}
                    max={1.35}
                    step={0.05}
                    value={activeTheme.orbSize}
                    onChange={(e) => onUpdateTheme({ orbSize: Number(e.target.value) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Speed</span>
                    <span className="font-mono tabular-nums">
                      {activeTheme.animationSpeed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Animation speed"
                    min={0.4}
                    max={2.0}
                    step={0.05}
                    value={activeTheme.animationSpeed}
                    onChange={(e) =>
                      onUpdateTheme({ animationSpeed: Number(e.target.value) })
                    }
                    className="w-full accent-purple-400 cursor-pointer"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Glow Intensity</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(activeTheme.glowIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Glow intensity"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={activeTheme.glowIntensity}
                    onChange={(e) =>
                      onUpdateTheme({ glowIntensity: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Ring Styles & Particle Effects */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-300">Ring Style</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'gyro', label: 'Orbital Gyro' },
                        { id: 'dual-halo', label: 'Dual Halo' },
                        { id: 'segmented', label: 'Segmented' },
                        { id: 'none', label: 'None' },
                      ] as Array<{ id: OrbRingStyle; label: string }>
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onUpdateTheme({ ringStyle: r.id })}
                        className={`min-h-[38px] rounded-xl border text-xs font-medium cursor-pointer ${
                          activeTheme.ringStyle === r.id
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                            : 'border-white/12 bg-slate-950/60 text-slate-300'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-300">
                    Particle Effects
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'stardust', label: 'Stardust' },
                        { id: 'sparks', label: 'Sparks' },
                        { id: 'audio-burst', label: 'Audio Burst' },
                        { id: 'off', label: 'Off' },
                      ] as Array<{ id: OrbParticleStyle; label: string }>
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onUpdateTheme({ particleStyle: p.id })}
                        className={`min-h-[38px] rounded-xl border text-xs font-medium cursor-pointer ${
                          activeTheme.particleStyle === p.id
                            ? 'border-purple-400 bg-purple-500/20 text-purple-100'
                            : 'border-white/12 bg-slate-950/60 text-slate-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Built-in & Saved Custom Themes */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-300">Themes Library</p>
                <div className="flex flex-wrap gap-2">
                  {BUILTIN_ORB_THEMES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyTheme(preset)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        activeTheme.id === preset.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-white/12 bg-slate-950/60 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${preset.primaryColor}, ${preset.secondaryColor})`,
                        }}
                      />
                      {preset.name}
                    </button>
                  ))}

                  {savedThemes.map((custom) => (
                    <div
                      key={custom.id}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs ${
                        activeTheme.id === custom.id
                          ? 'border-purple-400 bg-purple-500/20 text-white'
                          : 'border-white/15 bg-slate-950/65 text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onApplyTheme(custom)}
                        className="inline-flex items-center gap-1.5 cursor-pointer pr-1"
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{
                            background: `linear-gradient(135deg, ${custom.primaryColor}, ${custom.secondaryColor})`,
                          }}
                        />
                        <span>{custom.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTheme(custom.id)}
                        aria-label={`Delete theme ${custom.name}`}
                        className="text-slate-400 hover:text-rose-300 p-0.5 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
        </section>
      </div>
    </div>
  );
};
