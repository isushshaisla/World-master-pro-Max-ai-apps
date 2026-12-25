import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, FileText, Film, Image as ImageIcon, Volume2, Sparkles, Music } from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import { getLanguageConfig } from '../utils/assistantLogic';

interface VisionPanelProps {
  settings: AppSettings;
  onSpeakText: (text: string) => void;
}

type MediaKind = 'image' | 'video' | 'audio' | 'document';

export const VisionPanel: React.FC<VisionPanelProps> = ({ settings, onSpeakText }) => {
  const [mediaKind, setMediaKind] = useState<MediaKind>('image');
  const [prompt, setPrompt] = useState('Describe what you see and highlight any key details.');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [dataBase64, setDataBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [analysis, setAnalysis] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setError('Camera access was denied or no camera device is available.');
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setMediaKind('image');
    setPreviewUrl(dataUrl);
    setFileName('camera-capture.jpg');
    setMimeType('image/jpeg');
    setDataBase64(dataUrl.split(',')[1] || '');
    stopCamera();
  };

  const generateSampleDiagram = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);

    // Draw clean orbital solar-system schematic for Gemini Vision to inspect
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    [90, 145, 205].forEach((r) => {
      ctx.beginPath();
      ctx.ellipse(320, 200, r * 1.2, r * 0.75, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(320, 200, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(428, 200, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('Orbital Telemetry Diagram', 28, 40);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Inner Star · 3 Elliptical Orbits · Planet B', 28, 66);

    const dataUrl = canvas.toDataURL('image/png');
    setMediaKind('image');
    setPreviewUrl(dataUrl);
    setFileName('sample-orbital-diagram.png');
    setMimeType('image/png');
    setDataBase64(dataUrl.split(',')[1] || '');
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 15 * 1024 * 1024) {
      setError('Please select a file smaller than 15 MB.');
      return;
    }

    const detectedKind: MediaKind = file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
        ? 'audio'
        : file.type.startsWith('image/')
          ? 'image'
          : 'document';

    setMediaKind(detectedKind);
    setFileName(file.name);
    setMimeType(file.type || 'application/octet-stream');

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setDataBase64(base64);
      setPreviewUrl(detectedKind === 'document' ? null : result);
    };
    reader.readAsDataURL(file);
  };

  const runAnalysis = async () => {
    if (!dataBase64) {
      setError('Capture a camera frame, upload a file, or load a sample diagram first.');
      return;
    }
    setIsAnalyzing(true);
    setError(null);

    try {
      const langMeta = getLanguageConfig(settings.language);
      const res = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataBase64,
          mimeType,
          mediaKind,
          prompt,
          model: settings.model,
          languageLabel: langMeta.label,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Analysis failed.');
      }
      setAnalysis(json.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze media.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input Capture & Upload */}
        <section className="lg:col-span-6 glass-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">ASTRA 6.3 · Vision, Audio &amp; Docs</h2>
              <p className="text-xs text-slate-300">
                Image, video, audio intelligence, PDF, Word, Excel/CSV, and code understanding
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-950/75 p-1 border border-white/10">
              {(['image', 'video', 'audio', 'document'] as MediaKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setMediaKind(kind)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    mediaKind === kind
                      ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>

          {/* Preview Area */}
          <div className="relative rounded-2xl border border-white/12 bg-slate-950/75 min-h-[240px] flex flex-col items-center justify-center overflow-hidden p-4">
            {cameraActive ? (
              <div className="w-full flex flex-col items-center gap-3">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-[260px] rounded-xl object-cover"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={captureFrame}
                    className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    Capture Frame
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : previewUrl && mediaKind === 'image' ? (
              <img
                src={previewUrl}
                alt="Selected vision input"
                className="max-h-[260px] rounded-xl object-contain"
              />
            ) : previewUrl && mediaKind === 'video' ? (
              <video
                src={previewUrl}
                controls
                className="max-h-[260px] w-full rounded-xl"
              />
            ) : previewUrl && mediaKind === 'audio' ? (
              <div className="w-full flex flex-col items-center gap-3 p-2">
                <Music className="h-10 w-10 text-cyan-300" />
                <p className="text-sm font-medium text-white truncate max-w-full">{fileName}</p>
                <audio src={previewUrl} controls className="w-full" />
              </div>
            ) : fileName ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <FileText className="h-10 w-10 text-cyan-300" />
                <p className="text-sm font-medium text-white">{fileName}</p>
                <p className="text-xs text-slate-400">{mimeType}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-center text-slate-400">
                {mediaKind === 'video' ? (
                  <Film className="h-9 w-9 text-purple-300" />
                ) : mediaKind === 'audio' ? (
                  <Music className="h-9 w-9 text-emerald-300" />
                ) : mediaKind === 'document' ? (
                  <FileText className="h-9 w-9 text-blue-300" />
                ) : (
                  <ImageIcon className="h-9 w-9 text-cyan-300" />
                )}
                <p className="text-sm text-slate-200">
                  Capture camera frame, upload media, or load sample
                </p>
                <p className="text-xs text-slate-400">
                  Supports PNG, JPEG, MP4, WebM, MP3, WAV, M4A, PDF, DOCX, CSV, XLSX, TXT
                </p>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              <Camera className="h-4 w-4 text-cyan-300" />
              {cameraActive ? 'Close Camera' : 'Camera Snapshot'}
            </button>

            <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium text-white hover:bg-white/10 cursor-pointer">
              <Upload className="h-4 w-4 text-purple-300" />
              <span>Upload File</span>
              <input
                type="file"
                accept="image/*,video/*,audio/*,.pdf,.txt,.md,.csv,.doc,.docx,.xls,.xlsx,.json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={generateSampleDiagram}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Diagram
            </button>
          </div>

          {/* Prompt + Analyze */}
          <div className="space-y-2">
            <label htmlFor="vision-prompt-input" className="text-xs font-medium text-slate-300">
              Analysis Instruction
            </label>
            <input
              id="vision-prompt-input"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950/75 px-4 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={runAnalysis}
            disabled={isAnalyzing || !dataBase64}
            className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 px-5 text-sm font-semibold text-slate-950 disabled:opacity-45 cursor-pointer"
          >
            {isAnalyzing ? 'Analyzing with Gemini...' : 'Analyze Media'}
          </button>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </p>
          )}
        </section>

        {/* Right: Analysis Output */}
        <section className="lg:col-span-6 glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <h3 className="text-base font-semibold text-white">ASTRA 6.3 Insights</h3>
              {analysis && (
                <button
                  type="button"
                  onClick={() => onSpeakText(analysis)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-cyan-200 hover:bg-white/10 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Speak Result
                </button>
              )}
            </div>
            <div
              data-testid="vision-analysis-output"
              className="mt-4 min-h-[260px] rounded-2xl border border-white/10 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap"
            >
              {isAnalyzing
                ? 'Inspecting visual and document frames...'
                : analysis || 'Upload an image, video, or document—or load the sample diagram—then click Analyze Media.'}
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Responses adapt automatically to your active language ({getLanguageConfig(settings.language).label}).
          </p>
        </section>
      </div>
    </div>
  );
};
