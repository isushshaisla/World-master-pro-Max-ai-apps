import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FolderArchive,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { AssistantLanguage, GeminiModelId } from '../types/assistant';
import {
  buildCodeFixPrompt,
  buildCodeProgramSystemInstruction,
  buildSandboxedRunnerHtml,
  extractProgramCodeFromResponse,
  loadSavedPrograms,
  savePrograms,
  STARTER_PROGRAMS,
  type ConsoleOutputLine,
  type ProgramCodeMode,
  type SavedCodeProgram,
} from '../utils/deviceCodeRunner';
import { generateAndroidApkZipBlob } from '../utils/androidApkBuilder';
import { extractHtmlFromAiResponse, slugifyProjectTitle } from '../utils/appWebsiteBuilder';

interface CodeProgramRunnerViewProps {
  language: AssistantLanguage;
  defaultModel?: GeminiModelId;
  externalBuildRequest?: {
    id: number;
    prompt: string;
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

function timeStampNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const CodeProgramRunnerView: React.FC<CodeProgramRunnerViewProps> = ({
  language,
  defaultModel = 'gemini-4-hydrogen',
  externalBuildRequest = null,
}) => {
  const isBn = language === 'bn';
  const lastHandledReqIdRef = useRef<number>(0);

  const [programs, setPrograms] = useState<SavedCodeProgram[]>(() => {
    const saved = loadSavedPrograms();
    if (saved.length > 0) return saved;
    const starter = STARTER_PROGRAMS[0];
    return [
      {
        id: `prog-${Date.now()}`,
        title: starter.titleBn,
        mode: starter.mode,
        prompt: starter.promptBn,
        code: starter.starterCode,
        model: defaultModel,
        updatedAt: Date.now(),
      },
    ];
  });

  const [activeId, setActiveId] = useState<string>(() => programs[0]?.id || '');
  const activeProgram = useMemo(
    () => programs.find((p) => p.id === activeId) || programs[0],
    [activeId, programs]
  );

  const [mode, setMode] = useState<ProgramCodeMode>(activeProgram?.mode || 'js');
  const [model, setModel] = useState<GeminiModelId>(defaultModel);
  const [promptInput, setPromptInput] = useState<string>('');
  const [codeDraft, setCodeDraft] = useState<string>(activeProgram?.code || STARTER_PROGRAMS[0].starterCode);

  // Build & Execution state
  const [isGenerating, setIsGenerating] = useState(false);
  const [buildPhase, setBuildPhase] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [isRunning, setIsRunning] = useState(false);
  const [runId, setRunId] = useState<string>('');
  const [runnerHtml, setRunnerHtml] = useState<string>('');
  const [runDurationMs, setRunDurationMs] = useState<number | null>(null);
  const [consoleLines, setConsoleLines] = useState<ConsoleOutputLine[]>([]);
  const [lastRuntimeError, setLastRuntimeError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);
  const [busyApk, setBusyApk] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [isDictating, setIsDictating] = useState(false);
  const recogRef = useRef<SpeechRecognitionMinimal | null>(null);
  const activeRunIdRef = useRef<string>('');

  useEffect(() => {
    savePrograms(programs);
  }, [programs]);

  // Listen to real sandbox iframe console/error/completion postMessage events
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as {
        source?: string;
        runId?: string;
        level?: 'log' | 'warn' | 'error' | 'info' | 'done';
        text?: string;
        durationMs?: number;
      };
      if (!data || data.source !== 'wm_code_runner') return;
      if (!data.runId || data.runId !== activeRunIdRef.current) return;

      if (data.level === 'done') {
        setRunDurationMs(typeof data.durationMs === 'number' ? data.durationMs : 0);
        setBuildPhase(4);
        setConsoleLines((prev) => [
          ...prev,
          {
            id: `done-${Date.now()}`,
            level: 'system',
            text: isBn
              ? `প্রোগ্রাম এক্সিকিউশন সম্পন্ন (${data.durationMs ?? 0}ms)`
              : `Program execution finished (${data.durationMs ?? 0}ms)`,
            timestamp: timeStampNow(),
          },
        ]);
        return;
      }

      const lineLevel = data.level || 'log';
      const msgText = String(data.text ?? '');
      if (lineLevel === 'error') {
        setLastRuntimeError(msgText);
      }
      setConsoleLines((prev) => [
        ...prev.slice(-120),
        {
          id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          level: lineLevel,
          text: msgText,
          timestamp: timeStampNow(),
        },
      ]);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isBn]);

  useEffect(() => {
    return () => {
      recogRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!externalBuildRequest || externalBuildRequest.id <= lastHandledReqIdRef.current) return;
    lastHandledReqIdRef.current = externalBuildRequest.id;
    setPromptInput(externalBuildRequest.prompt);
    void handleAiGenerateBuildAndRun(externalBuildRequest.prompt, false);
  }, [externalBuildRequest]);

  const executeCodeOnDevice = (targetCode: string, targetMode: ProgramCodeMode) => {
    const nextRunId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    activeRunIdRef.current = nextRunId;
    setRunId(nextRunId);
    setLastRuntimeError(null);
    setRunDurationMs(null);
    setBuildPhase(3);
    setConsoleLines([
      {
        id: `sys-start-${Date.now()}`,
        level: 'system',
        text: isBn
          ? `ডিভাইস স্যান্ডবক্সে প্রোগ্রাম চালু হচ্ছে (${targetMode.toUpperCase()})...`
          : `Executing ${targetMode.toUpperCase()} program inside device sandbox...`,
        timestamp: timeStampNow(),
      },
    ]);
    const wrapped = buildSandboxedRunnerHtml(targetCode, targetMode, nextRunId);
    setRunnerHtml(wrapped);
    setIsRunning(true);
  };

  const handleStopProgram = () => {
    activeRunIdRef.current = '';
    setIsRunning(false);
    setRunnerHtml('');
    setConsoleLines((prev) => [
      ...prev,
      {
        id: `stop-${Date.now()}`,
        level: 'system',
        text: isBn ? 'প্রোগ্রাম বন্ধ করা হয়েছে।' : 'Program execution stopped.',
        timestamp: timeStampNow(),
      },
    ]);
  };

  const handleSelectProgram = (prog: SavedCodeProgram) => {
    setActiveId(prog.id);
    setMode(prog.mode);
    setCodeDraft(prog.code);
    setStatusNote(null);
    setLastRuntimeError(null);
  };

  const handleCodeEdit = (nextCode: string) => {
    setCodeDraft(nextCode);
    if (!activeProgram) return;
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === activeProgram.id ? { ...p, code: nextCode, mode, updatedAt: Date.now() } : p
      )
    );
  };

  const handleAiGenerateBuildAndRun = async (customPrompt?: string, fixMode = false) => {
    const query = (customPrompt ?? promptInput).trim();
    if ((!query && !fixMode) || isGenerating) return;

    setIsGenerating(true);
    setStatusNote(null);
    setLastRuntimeError(null);
    setBuildPhase(1);
    setConsoleLines([
      {
        id: `ai-1-${Date.now()}`,
        level: 'system',
        text: fixMode
          ? isBn
            ? 'AI ত্রুটি বিশ্লেষণ করে কোড ঠিক করছে...'
            : 'Analyzing error and patching code...'
          : isBn
            ? `[১/৪] "${query.slice(0, 60)}"-এর জন্য প্রোগ্রাম ডিজাইন করা হচ্ছে...`
            : `[1/4] Designing program for "${query.slice(0, 60)}"...`,
        timestamp: timeStampNow(),
      },
    ]);

    try {
      setBuildPhase(2);
      const sysInstr = buildCodeProgramSystemInstruction(mode, language);
      const userPrompt = fixMode
        ? buildCodeFixPrompt(codeDraft, lastRuntimeError || 'Syntax or runtime issue', mode)
        : query;

      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userPrompt,
          history: [],
          systemInstruction: sysInstr,
          model,
          thinkingLevel: model === 'gemini-3.5-flash-lite' ? 'medium' : 'high',
          useSearch: false,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to generate code from AI.');
      }

      const extractedCode = extractProgramCodeFromResponse(String(json.text || ''), mode);
      if (!extractedCode) {
        throw new Error('AI returned empty code output.');
      }

      const title = fixMode
        ? activeProgram?.title || 'Patched Program'
        : query.slice(0, 44);
      const now = Date.now();

      if (fixMode && activeProgram) {
        const updated: SavedCodeProgram = {
          ...activeProgram,
          code: extractedCode,
          mode,
          model,
          updatedAt: now,
        };
        setPrograms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      } else {
        const created: SavedCodeProgram = {
          id: `prog-${now}`,
          title,
          mode,
          prompt: query,
          code: extractedCode,
          model,
          updatedAt: now,
        };
        setPrograms((prev) => [created, ...prev]);
        setActiveId(created.id);
      }

      setCodeDraft(extractedCode);
      // Immediately build & execute the newly coded program on the user's device!
      executeCodeOnDevice(extractedCode, mode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to code/build program.';
      setLastRuntimeError(msg);
      setConsoleLines((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          level: 'error',
          text: msg,
          timestamp: timeStampNow(),
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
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
      setStatusNote(
        isBn
          ? 'এই ব্রাউজারে মাইক ডিক্টেশন সাপোর্ট নেই — সরাসরি লিখে দিন।'
          : 'Microphone dictation is unavailable here — please type your prompt.'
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
    } catch {
      setIsDictating(false);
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

  const handleDownloadCodeFile = () => {
    const slug = slugifyProjectTitle(activeProgram?.title || 'my-program');
    const ext = mode === 'js' ? 'js' : 'html';
    const filename = `${slug}.${ext}`;
    triggerDownload(
      new Blob([codeDraft], { type: 'text/plain;charset=utf-8' }),
      filename
    );
    setStatusNote(
      isBn ? `${filename} ডাউনলোড হয়েছে।` : `Downloaded ${filename}.`
    );
  };

  const handleDownloadProgramApkZip = async () => {
    if (busyApk) return;
    setBusyApk(true);
    setStatusNote(null);
    try {
      const title = activeProgram?.title || 'My Device Program';
      const slug = slugifyProjectTitle(title);
      const htmlContent =
        mode === 'html'
          ? extractHtmlFromAiResponse(codeDraft, title)
          : buildSandboxedRunnerHtml(codeDraft, 'js', 'apk-static');

      const { blob, fileCount } = await generateAndroidApkZipBlob({
        appName: title,
        packageId: `com.coderunner.${slug.replace(/-/g, '.')}`,
        versionName: '1.0',
        versionCode: 10,
        appUrl: window.location.origin,
        embeddedHtml: htmlContent,
        enableMicrophone: true,
        enableLocation: true,
      });

      const filename = `${slug}-Android-APK-Builder.zip`;
      triggerDownload(blob, filename);
      setStatusNote(
        isBn
          ? `আপনার প্রোগ্রাম (${fileCount} ফাইল + অফলাইন assets/index.html) সহ ${filename} ডাউনলোড হয়েছে!`
          : `Downloaded ${filename} (${fileCount} files) ready to compile into an APK!`
      );
    } finally {
      setBusyApk(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeDraft);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDeleteProgram = (id: string) => {
    if (programs.length <= 1) return;
    const next = programs.filter((p) => p.id !== id);
    setPrograms(next);
    if (activeId === id && next[0]) {
      handleSelectProgram(next[0]);
    }
  };

  return (
    <div data-testid="code-program-runner-view" className="space-y-5">
      {/* AI Coding & Build Prompt Header */}
      <section className="rounded-3xl border border-cyan-400/30 bg-slate-950/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Terminal className="h-5 w-5 text-cyan-300" />
              <span>
                {isBn
                  ? 'ডিভাইস প্রোগ্রাম রানার, কোডার ও বিল্ড ইঞ্জিন'
                  : 'Device Program Runner, Coder & Build Engine'}
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {isBn
                ? 'আপনি যে প্রোগ্রাম, হিসাব, গেম বা অটোমেশন বানাতে বলবেন—AI নিজেই কোড লিখে, বিল্ড করে আপনার ডিভাইসে সরাসরি চালাবে!'
                : 'Describe any algorithm, automation script, or visual interactive app — AI writes the code, builds it, and executes it right on your device.'}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-2xl border border-white/12 bg-slate-900 p-1">
            <button
              type="button"
              data-testid="code-mode-js"
              onClick={() => setMode('js')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                mode === 'js'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              JavaScript (JS)
            </button>
            <button
              type="button"
              data-testid="code-mode-html"
              onClick={() => setMode('html')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                mode === 'html'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              HTML / Canvas App
            </button>
          </div>
        </div>

        {/* Starter Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400">
            {isBn ? 'দ্রুত প্রোগ্রাম:' : 'Starter Scripts:'}
          </span>
          {STARTER_PROGRAMS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setMode(preset.mode);
                setPromptInput(isBn ? preset.promptBn : preset.promptEn);
                setCodeDraft(preset.starterCode);
                executeCodeOnDevice(preset.starterCode, preset.mode);
              }}
              className="min-h-[34px] px-3 rounded-xl border border-white/12 bg-white/5 text-xs text-slate-200 hover:border-cyan-400/50 hover:bg-cyan-500/10 cursor-pointer"
            >
              {isBn ? preset.titleBn : preset.titleEn}
            </button>
          ))}
        </div>

        {/* Prompt Input & Voice */}
        <div className="space-y-2.5">
          <textarea
            rows={2}
            data-testid="code-runner-prompt-input"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={
              isBn
                ? 'বলুন কী কোড বা প্রোগ্রাম বানিয়ে চালাতে চান (যেমন: "১-৫০ পর্যন্ত নামতা প্রিন্ট করার প্রোগ্রাম চালাও" অথবা "একটা স্নেক গেম কোড করে চালাও")...'
                : 'Tell the AI what program to write, build & execute...'
            }
            className="w-full rounded-2xl border border-white/15 bg-slate-900 p-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleDictation}
                className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDictating
                    ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                    : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {isDictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-cyan-300" />}
                <span>{isDictating ? (isBn ? 'থামান' : 'Stop') : isBn ? 'ভয়েসে বলুন' : 'Dictate'}</span>
              </button>

              <select
                aria-label="Coding AI Model"
                value={model}
                onChange={(e) => setModel(e.target.value as GeminiModelId)}
                className="min-h-[42px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-slate-100"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (বুদ্ধিমান কোডার)</option>
                <option value="chatgpt-astra-6.3">ASTRA 6.3 Coder</option>
                <option value="gemini-helium">Gemini 4 Flash</option>
                <option value="gemini-3.5-flash-lite">Gemini 3.5 Lite</option>
              </select>
            </div>

            <button
              type="button"
              data-testid="code-ai-build-run-btn"
              disabled={isGenerating || !promptInput.trim()}
              onClick={() => void handleAiGenerateBuildAndRun()}
              className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs sm:text-sm font-bold text-slate-950 hover:opacity-95 disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {isGenerating
                  ? isBn
                    ? 'কোড লিখছে ও বিল্ড হচ্ছে...'
                    : 'Coding & Building...'
                  : isBn
                    ? 'AI দিয়ে কোড লিখুন, বিল্ড ও রান করুন'
                    : 'AI Code, Build & Run'}
              </span>
            </button>
          </div>
        </div>

        {/* 4-Stage Build & Execution Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {[
            { num: 1, title: isBn ? '১. নির্দেশনা বিশ্লেষণ' : '1. Analyze Request' },
            { num: 2, title: isBn ? '২. কোড লেখা' : '2. Write Code' },
            { num: 3, title: isBn ? '৩. বিল্ড ও স্যান্ডবক্স' : '3. Build Sandbox' },
            { num: 4, title: isBn ? '৪. ডিভাইসে রান সম্পন্ন' : '4. Executed on Device' },
          ].map((st) => (
            <div
              key={st.num}
              className={`rounded-xl border px-3 py-2 font-semibold ${
                buildPhase >= st.num
                  ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-100'
                  : 'border-white/10 bg-white/[0.02] text-slate-400'
              }`}
            >
              {st.title}
            </div>
          ))}
        </div>
      </section>

      {/* Split IDE: Editable Code Workbench (Left) + Live Console & Visual Execution Screen (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Code Editor & Actions */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-3xl border border-white/12 bg-slate-950/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Code2 className="h-4 w-4 text-cyan-300" />
                <span>{isBn ? 'লাইভ কোড এডিটর' : 'Live Code Editor'}</span>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {codeDraft.split('\n').length} lines
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="min-h-[34px] px-2.5 rounded-xl border border-white/12 bg-white/5 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? 'Copied' : isBn ? 'কপি' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  data-testid="code-run-manual-btn"
                  onClick={() => executeCodeOnDevice(codeDraft, mode)}
                  className="min-h-[36px] px-3.5 rounded-xl bg-emerald-400 text-xs font-bold text-slate-950 hover:bg-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isBn ? 'ডিভাইসে চালান' : 'Run Program'}</span>
                </button>
                {isRunning && (
                  <button
                    type="button"
                    onClick={handleStopProgram}
                    aria-label="Stop running program"
                    className="min-h-[36px] px-2.5 rounded-xl border border-rose-400/50 bg-rose-500/20 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="h-3 w-3" />
                    <span>{isBn ? 'থামান' : 'Stop'}</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={15}
              spellCheck={false}
              data-testid="code-editor-textarea"
              value={codeDraft}
              onChange={(e) => handleCodeEdit(e.target.value)}
              className="w-full rounded-2xl border border-white/12 bg-[#040610] p-3.5 font-mono text-xs text-cyan-100 leading-relaxed focus:border-cyan-400 focus:outline-none"
            />

            {/* Download & Export Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCodeFile}
                  className="min-h-[40px] px-3 rounded-xl border border-cyan-400/45 bg-cyan-500/15 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{mode === 'js' ? 'Download .js' : 'Download .html'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyApk}
                  onClick={() => void handleDownloadProgramApkZip()}
                  className="min-h-[40px] px-3 rounded-xl border border-emerald-400/45 bg-emerald-500/15 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderArchive className="h-3.5 w-3.5" />
                  <span>
                    {busyApk
                      ? 'Building ZIP...'
                      : isBn
                        ? 'APK প্রজেক্ট (.zip)'
                        : 'APK Builder (.zip)'}
                  </span>
                </button>
              </div>

              {lastRuntimeError && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleAiGenerateBuildAndRun(undefined, true)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-amber-400/50 bg-amber-500/20 text-xs font-bold text-amber-100 hover:bg-amber-500/30 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>{isBn ? 'AI দিয়ে এরর ঠিক করুন' : 'Auto-Fix Bug with AI'}</span>
                </button>
              )}
            </div>

            {statusNote && (
              <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                {statusNote}
              </p>
            )}
          </div>

          {/* Saved Program History */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/80 p-3 flex items-center gap-2 overflow-x-auto">
            {programs.map((p) => {
              const sel = p.id === activeProgram?.id;
              return (
                <div key={p.id} className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectProgram(p)}
                    className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      sel
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-white/12 bg-white/5 text-slate-300'
                    }`}
                  >
                    {p.mode.toUpperCase()} · {p.title}
                  </button>
                  {programs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => handleDeleteProgram(p.id)}
                      className="h-8 w-8 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Device Execution Sandbox Output + Console Terminal */}
        <div className="lg:col-span-6 space-y-4">
          {/* Console Terminal Feed */}
          <section
            data-testid="device-console-output"
            className="rounded-3xl border border-white/12 bg-slate-950/95 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Terminal className="h-4 w-4 text-emerald-300" />
                <span>
                  {isBn ? 'ডিভাইস টার্মিনাল ও প্রোগ্রাম আউটপুট' : 'Device Terminal & Console Output'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {runDurationMs !== null && (
                  <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                    {runDurationMs}ms
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setConsoleLines([])}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  {isBn ? 'ক্লিয়ার' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/75 p-3 h-52 overflow-y-auto font-mono text-xs space-y-1">
              {consoleLines.length === 0 ? (
                <p className="text-slate-500">
                  {isBn
                    ? 'আউটপুট দেখতে "ডিভাইসে চালান" অথবা "AI দিয়ে কোড লিখুন, বিল্ড ও রান করুন" চাপুন।'
                    : 'Click "Run Program" or ask AI to build & execute a program.'}
                </p>
              ) : (
                consoleLines.map((line) => (
                  <div
                    key={line.id}
                    className={`flex items-start gap-2 leading-relaxed ${
                      line.level === 'error'
                        ? 'text-rose-300'
                        : line.level === 'warn'
                          ? 'text-amber-300'
                          : line.level === 'system'
                            ? 'text-cyan-300'
                            : 'text-emerald-200'
                    }`}
                  >
                    <span className="text-slate-500 shrink-0 tabular-nums">{line.timestamp}</span>
                    <span className="whitespace-pre-wrap break-words">{line.text}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Visual Sandbox Execution Screen */}
          <section
            data-testid="device-sandbox-screen"
            className="rounded-3xl border border-white/12 bg-slate-950/95 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-white">
                {isBn ? 'লাইভ প্রোগ্রাম স্ক্রিন (স্যান্ডবক্স)' : 'Live Program Screen (Sandbox)'}
              </p>
              <button
                type="button"
                aria-label="Re-run program"
                onClick={() => executeCodeOnDevice(codeDraft, mode)}
                className="min-h-[32px] px-2.5 rounded-xl border border-white/12 bg-white/5 text-[11px] text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{isBn ? 'পুনরায় চালান' : 'Re-run'}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#050814] overflow-hidden h-[320px]">
              {isRunning && runnerHtml ? (
                <iframe
                  key={runId}
                  title="Device Program Sandbox"
                  srcDoc={runnerHtml}
                  sandbox="allow-scripts"
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400 gap-3">
                  <p>
                    {isBn
                      ? 'প্রোগ্রামটি এখন চালানো হয়নি। লাইভ আউটপুট ও ভিজ্যুয়াল স্ক্রিন দেখতে নিচের বাটনে চাপুন।'
                      : 'Ready to execute safely on your device.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => executeCodeOnDevice(codeDraft, mode)}
                    className="min-h-[40px] px-4 rounded-xl bg-cyan-400 text-xs font-bold text-slate-950 hover:bg-cyan-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{isBn ? 'এখনই প্রোগ্রাম চালান' : 'Run on Device Now'}</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
