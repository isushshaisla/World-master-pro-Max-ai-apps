import React, { useEffect, useRef } from 'react';
import type { OrbState, OrbThemeConfig } from '../utils/voiceOrbLogic';
import {
  getBatteryOptimizedBudget,
  getOrbStateTargets,
  hexToRgb,
  lerpColorHex,
} from '../utils/voiceOrbLogic';

interface VoiceOrbCanvasProps {
  orbState: OrbState;
  amplitude: number;
  theme: OrbThemeConfig;
  isListening: boolean;
  isSpeaking: boolean;
  onTapOrb?: () => void;
  onSelectState?: (state: OrbState) => void;
  showStateTester?: boolean;
  showFooterStatus?: boolean;
}

interface Particle {
  theta: number;
  phi: number;
  dist: number;
  speed: number;
  size: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export const VoiceOrbCanvas: React.FC<VoiceOrbCanvasProps> = ({
  orbState,
  amplitude,
  theme,
  isListening,
  isSpeaking,
  onTapOrb,
  onSelectState,
  showStateTester = true,
  showFooterStatus = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Store latest props in refs so requestAnimationFrame never tears down
  const stateRef = useRef<OrbState>(orbState);
  const ampRef = useRef<number>(amplitude);
  const themeRef = useRef<OrbThemeConfig>(theme);

  useEffect(() => {
    stateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    ampRef.current = amplitude;
  }, [amplitude]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const particles: Particle[] = Array.from({ length: 48 }, (_, i) => ({
      theta: (i / 48) * Math.PI * 2,
      phi: ((i * 7) % 13) / 13 * Math.PI,
      dist: 1.32 + ((i * 19) % 10) * 0.06,
      speed: 0.4 + ((i * 11) % 7) * 0.12,
      size: 1.2 + ((i * 5) % 4) * 0.45,
    }));

    let currentScale = 0.78 * themeRef.current.orbSize;
    let currentGlow = themeRef.current.glowIntensity * 0.65;
    let currentPrimary = themeRef.current.primaryColor;
    let currentSecondary = themeRef.current.secondaryColor;
    let currentAccent = themeRef.current.accentColor;
    let currentWaveStrength = 0.05;
    let elapsed = 0;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let rafId = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.round(rect.width * dpr));
      const h = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resizeCanvas();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeCanvas) : null;
    ro?.observe(canvas);

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);

      const activeState = stateRef.current;
      const activeTheme = themeRef.current;
      const rawAmp = Math.max(0, Math.min(1, ampRef.current));
      const budget = getBatteryOptimizedBudget(
        activeState,
        activeTheme.particleStyle,
        activeTheme.batterySaver
      );

      const minIntervalMs = 1000 / budget.targetFps;
      if (now - lastDrawTime < minIntervalMs - 1) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      lastDrawTime = now;

      if (!prefersReducedMotion) {
        elapsed += dt * activeTheme.animationSpeed;
      }

      const targets = getOrbStateTargets(activeState, activeTheme, rawAmp);

      // Smooth Animatable-style interpolation (no abrupt jumps)
      const scaleRate = activeState === 'SPEECH_END' || activeState === 'IDLE' ? 4.5 : 8.5;
      currentScale += (targets.targetScale - currentScale) * Math.min(1, dt * scaleRate);
      currentGlow +=
        (activeTheme.glowIntensity * targets.glowMultiplier - currentGlow) *
        Math.min(1, dt * 6);
      currentWaveStrength +=
        (targets.waveformStrength - currentWaveStrength) * Math.min(1, dt * 7);

      // Gradual color transitions across states
      const targetPrimary =
        activeState === 'SPEAKING'
          ? activeTheme.accentColor
          : activeState === 'THINKING'
            ? activeTheme.secondaryColor
            : activeTheme.primaryColor;
      const targetSecondary =
        activeState === 'SPEAKING' ? activeTheme.primaryColor : activeTheme.secondaryColor;

      const colorT = Math.min(1, dt * 3.2);
      currentPrimary = lerpColorHex(currentPrimary, targetPrimary, colorT);
      currentSecondary = lerpColorHex(currentSecondary, targetSecondary, colorT);
      currentAccent = lerpColorHex(currentAccent, activeTheme.accentColor, colorT);

      const pRgb = hexToRgb(currentPrimary);
      const sRgb = hexToRgb(currentSecondary);
      const aRgb = hexToRgb(currentAccent);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle deep-space backdrop gradient (pure procedural Canvas, zero static images)
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        w * 0.04,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      bgGrad.addColorStop(0, `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.16)`);
      bgGrad.addColorStop(0.55, 'rgba(10, 13, 34, 0.92)');
      bgGrad.addColorStop(1, 'rgba(5, 7, 19, 1)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const floatY = prefersReducedMotion ? 0 : Math.sin(elapsed * 1.4) * (h * 0.014);
      const cx = w * 0.5;
      const cy = h * 0.5 + floatY;
      const baseRadius = Math.min(w, h) * 0.215 * currentScale;

      // 1. Volumetric Breathing Glow Halo
      const haloRadius = baseRadius * 2.35;
      const halo = ctx.createRadialGradient(cx, cy, baseRadius * 0.3, cx, cy, haloRadius);
      halo.addColorStop(
        0,
        `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${Math.min(0.62, 0.42 * currentGlow)})`
      );
      halo.addColorStop(
        0.48,
        `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${Math.min(0.32, 0.22 * currentGlow)})`
      );
      halo.addColorStop(1, 'rgba(6, 7, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2. 3D Particles (Behind & Around Orb)
      if (budget.particleCount > 0) {
        for (let i = 0; i < budget.particleCount; i++) {
          const p = particles[i];
          const angle = p.theta + elapsed * p.speed * (activeState === 'THINKING' ? 1.7 : 0.7);
          const pulseDist =
            activeTheme.particleStyle === 'audio-burst'
              ? p.dist + rawAmp * 0.48
              : activeTheme.particleStyle === 'sparks'
                ? p.dist + ((elapsed * p.speed) % 0.45)
                : p.dist;
          const px3d = Math.cos(angle) * Math.sin(p.phi) * baseRadius * pulseDist;
          const py3d = Math.cos(p.phi + elapsed * 0.3) * baseRadius * pulseDist * 0.72;
          const pz3d = Math.sin(angle) * Math.sin(p.phi);
          const alpha = (0.25 + (pz3d + 1) * 0.32) * Math.min(1, currentGlow + 0.2);
          const col = i % 2 === 0 ? pRgb : aRgb;
          ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx + px3d, cy + py3d, p.size * (w / 520), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. 3D Volumetric Sphere Core
      const sphereGrad = ctx.createRadialGradient(
        cx - baseRadius * 0.32,
        cy - baseRadius * 0.32,
        baseRadius * 0.08,
        cx,
        cy,
        baseRadius
      );
      sphereGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      sphereGrad.addColorStop(0.28, `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.95)`);
      sphereGrad.addColorStop(0.72, `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.92)`);
      sphereGrad.addColorStop(1, 'rgba(9, 13, 36, 0.98)');

      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.fill();

      // 4. 3D Fibonacci Lattice Points on Sphere Surface
      const pts = budget.spherePoints;
      const rotY = elapsed * (activeState === 'THINKING' ? 1.4 : 0.45);
      const rotX = Math.sin(elapsed * 0.35) * 0.45;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      for (let i = 0; i < pts; i++) {
        const y0 = 1 - (i / (pts - 1)) * 2;
        const r0 = Math.sqrt(Math.max(0, 1 - y0 * y0));
        const theta = GOLDEN_ANGLE * i;
        const x0 = Math.cos(theta) * r0;
        const z0 = Math.sin(theta) * r0;

        // Rotate Y then X
        const x1 = x0 * cosY - z0 * sinY;
        const z1 = x0 * sinY + z0 * cosY;
        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;

        if (z2 > -0.15) {
          const depthAlpha = Math.max(0.08, (z2 + 0.15) / 1.15) * 0.72;
          const waveBump =
            1 + Math.sin(i * 0.6 + elapsed * 6) * currentWaveStrength * 0.08;
          const sx = cx + x1 * baseRadius * 0.94 * waveBump;
          const sy = cy + y2 * baseRadius * 0.94 * waveBump;
          ctx.fillStyle = `rgba(255, 255, 255, ${depthAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (1.1 + z2 * 1.1) * (w / 600), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Holographic 3D Orbital Rings
      if (activeTheme.ringStyle !== 'none') {
        const ringCount = activeTheme.ringStyle === 'dual-halo' ? 2 : 3;
        for (let r = 0; r < ringCount; r++) {
          const spin =
            elapsed * targets.ringSpeedMultiplier * (r % 2 === 0 ? 1 : -0.82) + r * 1.05;
          const rx = baseRadius * (1.28 + r * 0.15);
          const ry = rx * (0.32 + Math.abs(Math.cos(spin * 0.6)) * 0.28);
          const tilt = spin * 0.45 + r * 0.65;
          const col = r % 2 === 0 ? pRgb : sRgb;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tilt);
          ctx.strokeStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${targets.ringOpacity.toFixed(2)})`;
          ctx.lineWidth = Math.max(1.5, w / 340);
          if (activeTheme.ringStyle === 'segmented') {
            ctx.setLineDash([rx * 0.22, rx * 0.14]);
          } else {
            ctx.setLineDash([]);
          }
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 6. Synchronized Audio Waveform Halo & Equatorial Wave
      if (currentWaveStrength > 0.08) {
        const wavePts = 84;
        const waveRadius = baseRadius * 1.14;
        ctx.strokeStyle = `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, ${Math.min(
          0.92,
          0.35 + currentWaveStrength * 0.6
        ).toFixed(2)})`;
        ctx.lineWidth = Math.max(2, w / 280);
        ctx.beginPath();
        for (let i = 0; i <= wavePts; i++) {
          const ang = (i / wavePts) * Math.PI * 2;
          const harmonic =
            Math.sin(ang * 6 + elapsed * 7.5) * Math.cos(ang * 3 - elapsed * 4.5);
          const disp = harmonic * baseRadius * (0.04 + currentWaveStrength * 0.18);
          const wx = cx + Math.cos(ang) * (waveRadius + disp);
          const wy = cy + Math.sin(ang) * (waveRadius + disp);
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  const stateLabels: Record<OrbState, string> = {
    IDLE: 'Idle · Breathing glow',
    LISTENING: 'Listening · Reacting to microphone',
    THINKING: 'Thinking · Rotating holographic rings',
    SPEAKING: 'Speaking · Synchronized audio waveform',
    SPEECH_END: 'Speech End · Shrinking smoothly to idle',
  };

  return (
    <div
      data-testid="voice-orb-stage"
      data-orb-state={orbState}
      className="relative w-full overflow-hidden rounded-3xl border border-white/15 bg-[#050713] shadow-2xl"
    >
      <button
        type="button"
        onClick={onTapOrb}
        aria-label={`3D AI Voice Orb, current state ${orbState}. Tap to toggle voice listening.`}
        className="relative block w-full aspect-[4/3] max-h-[320px] sm:max-h-[340px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-cyan-400"
      >
        <canvas
          ref={canvasRef}
          data-testid="voice-orb-canvas"
          className="h-full w-full block"
        />
      </button>

      {/* Optional Interactive State Preview Strip */}
      {showStateTester && onSelectState && (
        <div className="border-t border-white/10 bg-slate-950/80 px-4 py-2 flex flex-wrap items-center justify-center gap-1.5">
          {(['IDLE', 'LISTENING', 'THINKING', 'SPEAKING'] as OrbState[]).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => onSelectState(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  orbState === st
                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45'
                    : 'text-slate-300 hover:text-white border border-transparent hover:border-white/10'
                }`}
              >
                {st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            )
          )}
        </div>
      )}

      {/* Footer Status Scrim */}
      {showFooterStatus && (
        <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-slate-950/85 px-5 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              3D Voice Orb · {theme.name}
            </p>
            <p className="text-xs text-slate-300 truncate">{stateLabels[orbState]}</p>
          </div>
        </div>
      )}
    </div>
  );
};
