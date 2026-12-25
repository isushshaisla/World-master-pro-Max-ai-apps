import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FolderArchive,
  Globe,
  Hammer,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { AssistantLanguage, GeminiModelId } from '../types/assistant';
import {
  buildAppGeneratorSystemInstruction,
  buildFallbackStarterHtml,
  buildGeneratedProjectApkConfig,
  buildGenerationPrompt,
  extractHtmlFromAiResponse,
  extractHtmlTitle,
  loadSavedGeneratedProjects,
  saveGeneratedProjects,
  slugifyProjectTitle,
  STARTER_APP_WEBSITE_IDEAS,
  type BuildLogEntry,
  type GeneratedProject,
  type GeneratedProjectTarget,
} from '../utils/appWebsiteBuilder';
import { generateAndroidApkZipBlob } from '../utils/androidApkBuilder';

interface AppWebsiteMakerViewProps {
  language: AssistantLanguage;
  defaultModel?: GeminiModelId;
  externalBuildRequest?: {
    id: number;
    prompt: string;
    target: GeneratedProjectTarget;
  } | null;
}

interface SpeechRecognitionMinimal {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const AppWebsiteMakerView: React.FC<AppWebsiteMakerViewProps> = ({
  language,
  defaultModel = 'gemini-4-hydrogen',
  externalBuildRequest = null,
}) => {
  const isBn = language === 'bn';
  const lastHandledReqIdRef = useRef<number>(0);

  const [projects, setProjects] = useState<GeneratedProject[]>(() => {
    const saved = loadSavedGeneratedProjects();
    if (saved.length > 0) return saved;
    const starterIdea = STARTER_APP_WEBSITE_IDEAS[0];
    const now = Date.now();
    return [
      {
        id: `proj-${now}`,
        title: starterIdea.titleBn,
        target: starterIdea.target,
        prompt: starterIdea.promptBn,
        model: defaultModel,
        htmlCode: buildFallbackStarterHtml(starterIdea),
        summary: starterIdea.titleBn,
        createdAt: now,
        updatedAt: now,
      },
    ];
  });

  const [activeId, setActiveId] = useState<string>(() => projects[0]?.id || '');
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) || projects[0],
    [activeId, projects]
  );

  const [target, setTarget] = useState<GeneratedProjectTarget>(
    activeProject?.target || 'mobile-app'
  );
  const [model, setModel] = useState<GeminiModelId>(defaultModel);
  const [promptInput, setPromptInput] = useState<string>('');
  const [modifyInput, setModifyInput] = useState<string>('');
  const [previewFrame, setPreviewFrame] = useState<'phone' | 'desktop'>(
    activeProject?.target === 'website' ? 'desktop' : 'phone'
  );
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  // Build pipeline animation state ("কিভাবে অ্যাপ/ওয়েবসাইট বানাচ্ছে দেখুন")
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildStage, setBuildStage] = useState<0 | 1 | 2 | 3 | 4>(4);
  const [buildLogs, setBuildLogs] = useState<BuildLogEntry[]>([
    {
      id: 'init-1',
      stage: 4,
      message: isBn
        ? 'স্টুডিও প্রস্তুত — আপনি যেকোনো অ্যাপ বা ওয়েবসাইটের বর্ণনা দিন বা ভয়েসে বলুন।'
        : 'Builder Studio ready — describe any app or website to generate it live.',
      timestamp: nowTimeStr(),
    },
  ]);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [busyApk, setBusyApk] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  // Voice dictation for App/Website builder
  const [isDictating, setIsDictating] = useState(false);
  const recogRef = useRef<SpeechRecognitionMinimal | null>(null);
  const stageTimersRef = useRef<number[]>([]);

  useEffect(() => {
    saveGeneratedProjects(projects);
  }, [projects]);

  useEffect(() => {
    return () => {
      stageTimersRef.current.forEach((t) => window.clearTimeout(t));
      recogRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!externalBuildRequest || externalBuildRequest.id <= lastHandledReqIdRef.current) return;
    lastHandledReqIdRef.current = externalBuildRequest.id;
    setTarget(externalBuildRequest.target);
    setPromptInput(externalBuildRequest.prompt);
    void runAiBuild(externalBuildRequest.prompt, externalBuildRequest.target, 'new');
  }, [externalBuildRequest]);

  const appendLog = (stage: 1 | 2 | 3 | 4, message: string) => {
    setBuildLogs((prev) => [
      ...prev.slice(-14),
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stage,
        message,
        timestamp: nowTimeStr(),
      },
    ]);
  };

  const clearStageTimers = () => {
    stageTimersRef.current.forEach((t) => window.clearTimeout(t));
    stageTimersRef.current = [];
  };

  const handleToggleDictation = () => {
    if (isDictating) {
      recogRef.current?.stop();
      setIsDictating(false);
      return;
    }

    const Ctor =
      (window as unknown as Record<string, new () => SpeechRecognitionMinimal>).SpeechRecognition ||
      (window as unknown as Record<string, new () => SpeechRecognitionMinimal>)
        .webkitSpeechRecognition;

    if (!Ctor) {
      setBuildError(
        isBn
          ? 'এই ব্রাউজারে মাইক ডিক্টেশন সাপোর্ট নেই — সরাসরি টাইপ করে লিখুন।'
          : 'Speech recognition is unavailable here — please type your prompt.'
      );
      return;
    }

    const rec = new Ctor();
    rec.lang = language === 'bn' ? 'bn-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0]?.transcript || '';
      }
      if (text.trim()) {
        setPromptInput(text.trim());
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);

    recogRef.current = rec;
    try {
      rec.start();
      setIsDictating(true);
      setBuildError(null);
    } catch {
      setIsDictating(false);
    }
  };

  const runAiBuild = async (
    rawPrompt: string,
    buildTarget: GeneratedProjectTarget,
    mode: 'new' | 'modify'
  ) => {
    const cleanPrompt = rawPrompt.trim();
    if (!cleanPrompt || isBuilding) return;

    clearStageTimers();
    setIsBuilding(true);
    setBuildError(null);
    setExportNote(null);
    setBuildLogs([]);
    setBuildStage(1);
    setPreviewFrame(buildTarget === 'website' ? 'desktop' : 'phone');

    appendLog(
      1,
      isBn
        ? `[পরিকল্পনা] "${cleanPrompt.slice(0, 64)}" বিশ্লেষণ ও ব্লুপ্রিন্ট তৈরি হচ্ছে...`
        : `[Architect] Planning layout & features for "${cleanPrompt.slice(0, 64)}"...`
    );

    stageTimersRef.current.push(
      window.setTimeout(() => {
        setBuildStage(2);
        appendLog(
          2,
          isBn
            ? `[UI ডিজাইন] ${buildTarget === 'website' ? 'ওয়েবসাইট হেডার, সেকশন ও রেসপন্সিভ গ্রিড' : 'মোবাইল স্ক্রিন, বাটন ও কার্ড লেআউট'} তৈরি হচ্ছে...`
            : `[UI Designer] Crafting ${buildTarget === 'website' ? 'responsive website layout' : 'mobile app interface & touch controls'}...`
        );
      }, 1100),
      window.setTimeout(() => {
        setBuildStage(3);
        appendLog(
          3,
          isBn
            ? '[কোড ইঞ্জিন] ইন্টারেক্টিভ JavaScript ফাংশন, স্টেট ও ডেটা সেভ লজিক লেখা হচ্ছে...'
            : '[Compiler] Writing interactive JavaScript logic & state persistence...'
        );
      }, 2600)
    );

    try {
      const t0 = performance.now();
      const systemInstruction = buildAppGeneratorSystemInstruction(buildTarget, language);
      const generationPrompt = buildGenerationPrompt(
        cleanPrompt,
        buildTarget,
        mode === 'modify' ? activeProject?.htmlCode : undefined
      );

      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: generationPrompt,
          history: [],
          systemInstruction,
          model,
          thinkingLevel: model === 'gemini-3.5-flash-lite' ? 'medium' : 'high',
          useSearch: false,
        }),
      });

      const json = await res.json();
      clearStageTimers();

      if (!res.ok) {
        throw new Error(json.error || 'Unable to generate app/website right now.');
      }

      const fallbackTitle = cleanPrompt.slice(0, 42);
      const htmlCode = extractHtmlFromAiResponse(String(json.text || ''), fallbackTitle);
      const title = extractHtmlTitle(htmlCode, fallbackTitle);
      const elapsedSec = ((performance.now() - t0) / 1000).toFixed(1);
      const now = Date.now();

      if (mode === 'modify' && activeProject) {
        const updated: GeneratedProject = {
          ...activeProject,
          title,
          target: buildTarget,
          prompt: `${activeProject.prompt}\n+ ${cleanPrompt}`,
          model,
          htmlCode,
          summary: cleanPrompt,
          updatedAt: now,
        };
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setModifyInput('');
      } else {
        const created: GeneratedProject = {
          id: `proj-${now}`,
          title,
          target: buildTarget,
          prompt: cleanPrompt,
          model,
          htmlCode,
          summary: cleanPrompt,
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setActiveId(created.id);
      }

      setIframeKey((k) => k + 1);
      setBuildStage(4);
      appendLog(
        4,
        isBn
          ? `[সম্পন্ন · ${elapsedSec}s] "${title}" তৈরি হয়েছে এবং লাইভ স্ক্রিনে চালু করা হয়েছে!`
          : `[Complete · ${elapsedSec}s] "${title}" built cleanly and rendered in the live screen!`
      );
    } catch (err) {
      clearStageTimers();
      const msg = err instanceof Error ? err.message : 'App/Website generation failed.';
      setBuildError(msg);
      appendLog(3, `[Error] ${msg}`);
    } finally {
      setIsBuilding(false);
    }
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadHtml = () => {
    if (!activeProject) return;
    const slug = slugifyProjectTitle(activeProject.title);
    const extLabel = activeProject.target === 'website' ? 'website' : 'mobile-app';
    const filename = `${slug}-${extLabel}.html`;
    triggerDownload(
      new Blob([activeProject.htmlCode], { type: 'text/html;charset=utf-8' }),
      filename
    );
    setExportNote(
      isBn
        ? `${filename} ডাউনলোড হয়েছে — এটি ব্রাউজারে বা ফোনে সরাসরি চালাতে এবং যেকোনো হোস্টিংয়ে আপলোড করতে পারবেন।`
        : `Downloaded ${filename} — ready to open on any device or deploy as a standalone web page.`
    );
  };

  const handleDownloadBundledApkZip = async () => {
    if (!activeProject || busyApk) return;
    setBusyApk(true);
    setExportNote(null);
    try {
      const cfg = buildGeneratedProjectApkConfig(activeProject);
      const { blob, fileCount } = await generateAndroidApkZipBlob(cfg);
      const slug = slugifyProjectTitle(activeProject.title);
      const filename = `${slug}-Android-APK-Builder.zip`;
      triggerDownload(blob, filename);
      setExportNote(
        isBn
          ? `"${activeProject.title}"-এর অফলাইন HTML কোড (assets/index.html) সহ ${filename} (${fileCount}টি ফাইল) ডাউনলোড হয়েছে। Android Studio বা GitHub Actions দিয়ে সরাসরি APK বানানো যাবে।`
          : `Downloaded ${filename} (${fileCount} files) with your generated app bundled at app/src/main/assets/index.html.`
      );
    } catch (err) {
      setBuildError(err instanceof Error ? err.message : 'Unable to package Android APK ZIP.');
    } finally {
      setBusyApk(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeProject) return;
    try {
      await navigator.clipboard.writeText(activeProject.htmlCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    const next = projects.filter((p) => p.id !== id);
    setProjects(next);
    if (activeId === id && next[0]) {
      setActiveId(next[0].id);
      setTarget(next[0].target);
      setPreviewFrame(next[0].target === 'website' ? 'desktop' : 'phone');
    }
  };

  const stages = [
    {
      num: 1 as const,
      title: isBn ? '০১. পরিকল্পনা' : '01. Blueprint',
      desc: isBn ? 'চাহিদা ও ফিচার নির্ধারণ' : 'Architecture & layout',
    },
    {
      num: 2 as const,
      title: isBn ? '০২. স্ক্রিন ডিজাইন' : '02. UI Screen',
      desc: isBn ? 'রঙ, কার্ড ও বাটন তৈরি' : 'Responsive UI & styles',
    },
    {
      num: 3 as const,
      title: isBn ? '০৩. কোড ও লজিক' : '03. App Logic',
      desc: isBn ? 'ফাংশন ও ডেটা কম্পাইল' : 'Interactive JavaScript',
    },
    {
      num: 4 as const,
      title: isBn ? '০৪. লাইভ স্ক্রিন রেডি' : '04. Live Preview',
      desc: isBn ? 'টেস্ট ও ডাউনলোড' : 'Live screen & export',
    },
  ];

  return (
    <div data-testid="app-website-maker-view" className="space-y-5">
      {/* Prompt & Target Control Card */}
      <section className="rounded-3xl border border-cyan-400/25 bg-slate-950/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Hammer className="h-5 w-5 text-cyan-300" />
              <span>
                {isBn
                  ? 'যা বলবেন তাই তৈরি হবে — AI অ্যাপ ও ওয়েবসাইট মেকার'
                  : 'Build Any App or Website From Your Prompt'}
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {isBn
                ? 'বাংলা বা ইংরেজিতে লিখে অথবা মাইকে বলে দিন কেমন অ্যাপ বা ওয়েবসাইট চান — লাইভ স্ক্রিনে দেখুন কীভাবে তৈরি হচ্ছে!'
                : 'Describe or dictate any mobile app or website — watch it build step-by-step and test it live on screen.'}
            </p>
          </div>

          {/* Target Switcher: Mobile App vs Website */}
          <div className="flex items-center gap-1 rounded-2xl border border-white/12 bg-slate-900 p-1">
            <button
              type="button"
              data-testid="maker-target-app"
              onClick={() => {
                setTarget('mobile-app');
                setPreviewFrame('phone');
              }}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                target === 'mobile-app'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>{isBn ? 'মোবাইল অ্যাপ (APK)' : 'Mobile App'}</span>
            </button>
            <button
              type="button"
              data-testid="maker-target-website"
              onClick={() => {
                setTarget('website');
                setPreviewFrame('desktop');
              }}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                target === 'website'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{isBn ? 'ওয়েবসাইট' : 'Website'}</span>
            </button>
          </div>
        </div>

        {/* Starter Quick Ideas */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400">
            {isBn ? 'দ্রুত আইডিয়া:' : 'Try Idea:'}
          </span>
          {STARTER_APP_WEBSITE_IDEAS.map((idea) => (
            <button
              key={idea.id}
              type="button"
              onClick={() => {
                setTarget(idea.target);
                setPreviewFrame(idea.target === 'website' ? 'desktop' : 'phone');
                setPromptInput(isBn ? idea.promptBn : idea.promptEn);
              }}
              className="min-h-[34px] px-3 rounded-xl border border-white/12 bg-white/5 text-xs text-slate-200 hover:border-cyan-400/50 hover:bg-cyan-500/10 cursor-pointer"
            >
              {isBn ? idea.titleBn : idea.titleEn}
            </button>
          ))}
        </div>

        {/* Main Prompt Composer */}
        <div className="space-y-2.5">
          <textarea
            rows={3}
            data-testid="maker-prompt-input"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={
              isBn
                ? 'এখানে লিখুন আপনি কী বানাতে চান — যেমন: "আমার ব্যবসার জন্য একটি ইনভয়েস ও কাস্টমার তালিকা অ্যাপ বানাও" অথবা "একটি সুন্দর ফটোগ্রাফি ওয়েবসাইট তৈরি করো"...'
                : 'Describe exactly what App or Website you want to build...'
            }
            className="w-full rounded-2xl border border-white/15 bg-slate-900 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="maker-voice-dictate-btn"
                onClick={handleToggleDictation}
                className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDictating
                    ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {isDictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-cyan-300" />}
                <span>
                  {isDictating
                    ? isBn
                      ? 'শোনা বন্ধ করুন'
                      : 'Stop Mic'
                    : isBn
                      ? 'ভয়েসে বলুন'
                      : 'Speak Idea'}
                </span>
              </button>

              <select
                aria-label="Builder Gemini Model"
                value={model}
                onChange={(e) => setModel(e.target.value as GeminiModelId)}
                className="min-h-[42px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-slate-100"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (বুদ্ধিমান কোডার)</option>
                <option value="chatgpt-astra-6.3">ASTRA 6.3 Flagship</option>
                <option value="gemini-helium">Gemini 4 Flash (দ্রুত)</option>
                <option value="gemini-3.5-flash-lite">Gemini 3.5 Lite</option>
              </select>
            </div>

            <button
              type="button"
              data-testid="maker-build-submit-btn"
              disabled={isBuilding || !promptInput.trim()}
              onClick={() => void runAiBuild(promptInput, target, 'new')}
              className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs sm:text-sm font-bold text-slate-950 hover:opacity-95 disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {isBuilding
                  ? isBn
                    ? 'তৈরি হচ্ছে...'
                    : 'Building Live...'
                  : target === 'website'
                    ? isBn
                      ? 'ওয়েবসাইট তৈরি করুন'
                      : 'Build Website Now'
                    : isBn
                      ? 'অ্যাপ তৈরি করুন'
                      : 'Build App Now'}
              </span>
            </button>
          </div>
        </div>

        {buildError && (
          <p className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200">
            {buildError}
          </p>
        )}
      </section>

      {/* Split Screen: Live Build Process Monitor (Left) + Interactive Phone/Website Screen (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: How It Is Building Screen + Build Console + Modifications + Saved Projects */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Visual Build Steps Screen */}
          <section
            data-testid="maker-live-build-screen"
            className="rounded-3xl border border-white/12 bg-slate-950/90 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Terminal className="h-4 w-4 text-cyan-300" />
                <span>
                  {isBn ? 'কিভাবে তৈরি হচ্ছে (লাইভ বিল্ড স্ক্রিন)' : 'How It Is Building (Live Screen)'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-cyan-300 tabular-nums">
                {isBuilding ? `Stage ${buildStage}/4` : buildStage === 4 ? 'Ready' : 'Idle'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {stages.map((st) => {
                const isDone = buildStage > st.num || (!isBuilding && buildStage === 4);
                const isActive = isBuilding && buildStage === st.num;
                return (
                  <div
                    key={st.num}
                    className={`rounded-2xl border p-2.5 text-xs transition-colors ${
                      isActive
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : isDone
                          ? 'border-emerald-400/35 bg-emerald-500/10'
                          : 'border-white/10 bg-white/[0.02]'
                    }`}
                  >
                    <p className="font-semibold text-white truncate">{st.title}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{st.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Streaming Step Logs */}
            <div className="rounded-2xl border border-white/10 bg-black/60 p-3 max-h-44 overflow-y-auto space-y-1.5 font-mono text-[11px]">
              {buildLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 text-slate-200 leading-relaxed">
                  <span className="text-slate-500 shrink-0 tabular-nums">{log.timestamp}</span>
                  <span className="text-cyan-200 break-words">{log.message}</span>
                </div>
              ))}
            </div>

            {/* Toggle Live HTML Source Code */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="min-h-[36px] px-3 rounded-xl border border-white/12 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Code2 className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  {showCode
                    ? isBn
                      ? 'কোড লুকান'
                      : 'Hide HTML Code'
                    : isBn
                      ? 'লাইভ কোড দেখুন'
                      : 'Inspect HTML/JS Code'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="min-h-[36px] px-3 rounded-xl border border-white/12 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? 'Copied' : isBn ? 'কোড কপি' : 'Copy Code'}</span>
              </button>
            </div>

            {showCode && activeProject && (
              <pre className="max-h-56 overflow-auto rounded-2xl border border-white/10 bg-black/80 p-3 text-[11px] font-mono text-emerald-200 whitespace-pre-wrap break-all">
                {activeProject.htmlCode}
              </pre>
            )}
          </section>

          {/* Upgrade / Modify Current App or Website */}
          {activeProject && (
            <section className="rounded-3xl border border-white/12 bg-slate-950/90 p-4 space-y-2.5">
              <p className="text-xs font-bold text-white">
                {isBn
                  ? `"${activeProject.title}" আপডেট বা পরিবর্তন করুন:`
                  : `Modify or Upgrade "${activeProject.title}":`}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="maker-modify-input"
                  value={modifyInput}
                  onChange={(e) => setModifyInput(e.target.value)}
                  placeholder={
                    isBn
                      ? 'যেমন: ডার্ক মোড ও সার্চ বক্স যোগ করো...'
                      : 'e.g. Add dark mode toggle & search filter...'
                  }
                  className="flex-1 min-h-[42px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isBuilding || !modifyInput.trim()}
                  onClick={() => void runAiBuild(modifyInput, target, 'modify')}
                  className="min-h-[42px] px-4 rounded-xl bg-cyan-400 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45 shrink-0 cursor-pointer"
                >
                  {isBn ? 'আপডেট' : 'Apply'}
                </button>
              </div>
            </section>
          )}

          {/* Export / Download Bar */}
          {activeProject && (
            <section className="rounded-3xl border border-emerald-400/25 bg-slate-950/90 p-4 space-y-3">
              <p className="text-xs font-bold text-white">
                {isBn ? 'তৈরি করা অ্যাপ / ওয়েবসাইট ডাউনলোড করুন' : 'Download Generated App / Website'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="maker-download-html-btn"
                  onClick={handleDownloadHtml}
                  className="min-h-[44px] rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {activeProject.target === 'website'
                      ? isBn
                        ? 'ওয়েবসাইট (.html) ডাউনলোড'
                        : 'Download Website (.html)'
                      : isBn
                        ? 'ফোন অ্যাপ (.html) ডাউনলোড'
                        : 'Download App (.html)'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="maker-download-apk-btn"
                  disabled={busyApk}
                  onClick={() => void handleDownloadBundledApkZip()}
                  className="min-h-[44px] rounded-xl bg-emerald-400 px-3 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FolderArchive className="h-4 w-4" />
                  <span>
                    {busyApk
                      ? 'Packaging...'
                      : isBn
                        ? 'APK বিল্ডার (.zip) ডাউনলোড'
                        : 'Download APK Builder (.zip)'}
                  </span>
                </button>
              </div>
              {exportNote && (
                <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-100 leading-relaxed">
                  {exportNote}
                </p>
              )}
            </section>
          )}

          {/* Saved Generated Apps & Websites Roster */}
          <section className="rounded-3xl border border-white/10 bg-slate-950/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                {isBn ? 'আপনার তৈরি করা অ্যাপ ও ওয়েবসাইট:' : 'Your Built Apps & Websites:'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPromptInput('');
                  setModifyInput('');
                }}
                className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>{isBn ? 'নতুন তৈরি' : 'New Prompt'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {projects.map((proj) => {
                const isSel = proj.id === activeProject?.id;
                return (
                  <div key={proj.id} className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(proj.id);
                        setTarget(proj.target);
                        setPreviewFrame(proj.target === 'website' ? 'desktop' : 'phone');
                      }}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        isSel
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-white/12 bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      {proj.target === 'website' ? '🌐 ' : '📱 '}
                      {proj.title}
                    </button>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Delete ${proj.title}`}
                        onClick={() => handleDeleteProject(proj.id)}
                        className="h-8 w-8 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Live Interactive Screen (Phone Screen OR Full Website Screen) */}
        <div
          className={`${
            isFullscreenPreview
              ? 'fixed inset-0 z-50 bg-[#050712]/95 p-4 flex flex-col'
              : 'lg:col-span-7'
          }`}
        >
          <div className="rounded-3xl border border-white/12 bg-slate-950/95 p-3.5 sm:p-4 flex flex-col gap-3 h-full">
            {/* Preview Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {activeProject?.title || (isBn ? 'লাইভ প্রিভিউ স্ক্রিন' : 'Live Preview Screen')}
                </p>
                <p className="text-[11px] text-slate-400">
                  {previewFrame === 'phone'
                    ? isBn
                      ? 'ফোন স্ক্রিন প্রিভিউ (ইন্টার‍্যাক্টিভ)'
                      : 'Interactive Android Phone Screen'
                    : isBn
                      ? 'ওয়েবসাইট ব্রাউজার স্ক্রিন (ইন্টার‍্যাক্টিভ)'
                      : 'Interactive Website Browser Screen'}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewFrame('phone')}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewFrame === 'phone'
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{isBn ? 'ফোন' : 'Phone'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFrame('desktop')}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    previewFrame === 'desktop'
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>{isBn ? 'ওয়েবসাইট' : 'Website'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Reload preview"
                  onClick={() => setIframeKey((k) => k + 1)}
                  className="h-9 w-9 rounded-xl border border-white/12 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={isFullscreenPreview ? 'Exit fullscreen preview' : 'Fullscreen preview'}
                  onClick={() => setIsFullscreenPreview((v) => !v)}
                  className="h-9 w-9 rounded-xl border border-white/12 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  {isFullscreenPreview ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Interactive Sandboxed Frame */}
            <div className="flex-1 flex items-center justify-center overflow-hidden">
              {previewFrame === 'phone' ? (
                <div
                  data-testid="maker-phone-screen"
                  className="mx-auto w-full max-w-[390px] rounded-[34px] border-2 border-cyan-400/45 bg-[#040610] p-2.5 shadow-2xl"
                >
                  <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-slate-800" />
                  <div className="rounded-[24px] overflow-hidden border border-white/10 bg-slate-950 h-[560px]">
                    {activeProject && (
                      <iframe
                        key={`phone-${activeProject.id}-${iframeKey}`}
                        title={activeProject.title}
                        srcDoc={activeProject.htmlCode}
                        sandbox="allow-scripts allow-forms allow-modals"
                        className="w-full h-full border-0 bg-slate-950"
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="maker-website-screen"
                  className="w-full rounded-2xl border border-white/15 bg-slate-950 overflow-hidden shadow-2xl flex flex-col h-[600px]"
                >
                  <div className="flex items-center gap-2 border-b border-white/10 bg-slate-900 px-3 py-2 text-[11px] font-mono text-slate-400">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                    <span className="ml-2 truncate">
                      https://{slugifyProjectTitle(activeProject?.title || 'site')}.app
                    </span>
                  </div>
                  {activeProject && (
                    <iframe
                      key={`web-${activeProject.id}-${iframeKey}`}
                      title={activeProject.title}
                      srcDoc={activeProject.htmlCode}
                      sandbox="allow-scripts allow-forms allow-modals"
                      className="w-full flex-1 border-0 bg-slate-950"
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
