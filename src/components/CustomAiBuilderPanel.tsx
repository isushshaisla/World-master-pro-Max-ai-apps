import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FlaskConical,
  FolderArchive,
  Play,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AssistantLanguage,
  CustomAiAgent,
  FemaleStudioVoice,
  GeminiModelId,
  ThinkingLevel,
} from '../types/assistant';
import {
  buildCustomAiApkConfig,
  buildCustomAiLaunchUrl,
  buildCustomAiSystemInstruction,
  CUSTOM_AI_TEMPLATES,
  createStarterCustomAi,
  slugifyAgentName,
} from '../utils/customAiBuilder';
import { generateAndroidApkZipBlob } from '../utils/androidApkBuilder';
import { buildPortableHtmlLauncher, resolveDefaultInstallConfig } from '../../install_apps/astra63AppPackage';
import { usePWAInstall } from '../hooks/usePWAInstall';

import { AppWebsiteMakerView } from './AppWebsiteMakerView';
import { CodeProgramRunnerView } from './CodeProgramRunnerView';
import { StudioPromptBox, type StudioPromptSubmission } from './StudioPromptBox';
import {
  buildCustomAiCreatorSystemInstruction,
  parseGeneratedCustomAiJson,
} from '../utils/aiStudioPromptRouter';

interface StudioChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  intentLabel?: string;
}

interface CustomAiBuilderPanelProps {
  language: AssistantLanguage;
  defaultModel?: GeminiModelId;
  initialStudioMode?: 'maker' | 'code' | 'agent';
  externalStudioSubmission?: {
    id: number;
    submission: StudioPromptSubmission;
  } | null;
  agents: CustomAiAgent[];
  activeAgentId: string | null;
  onSaveAgents: (next: CustomAiAgent[]) => void;
  onActivateAgent: (agent: CustomAiAgent) => void;
  onSpeakVoice?: (payload: { text: string; voiceId?: FemaleStudioVoice }) => void;
}

interface PreviewMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  latencyMs?: number;
}

interface TestSuiteResult {
  id: string;
  label: string;
  prompt: string;
  reply: string;
  latencyMs: number;
  passed: boolean;
}

const STUDIO_VOICES: Array<{ id: FemaleStudioVoice; label: string }> = [
  { id: 'Kore', label: 'Kore · উজ্জ্বল ও স্পষ্ট' },
  { id: 'Gacrux', label: 'Gacrux · বুদ্ধিমতী ও শান্ত' },
  { id: 'Leda', label: 'Leda · মিষ্টি গ্রামীণ সুর' },
  { id: 'Sulafat', label: 'Sulafat · উষ্ণ ও আন্তরিক' },
  { id: 'Callirrhoe', label: 'Callirrhoe · আত্মবিশ্বাসী' },
  { id: 'Aoede', label: 'Aoede · মসৃণ গল্পকথক' },
];

const ACCENT_OPTIONS: Array<{
  id: CustomAiAgent['accentColor'];
  label: string;
  ringClass: string;
  headerBg: string;
}> = [
  {
    id: 'cyan',
    label: 'Cyber Cyan',
    ringClass: 'border-cyan-400/50',
    headerBg: 'from-cyan-500/20 to-slate-900',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    ringClass: 'border-emerald-400/50',
    headerBg: 'from-emerald-500/20 to-slate-900',
  },
  {
    id: 'rose',
    label: 'Crimson Rose',
    ringClass: 'border-rose-400/50',
    headerBg: 'from-rose-500/20 to-slate-900',
  },
  {
    id: 'amber',
    label: 'Gold Amber',
    ringClass: 'border-amber-400/50',
    headerBg: 'from-amber-500/20 to-slate-900',
  },
];

export const CustomAiBuilderPanel: React.FC<CustomAiBuilderPanelProps> = ({
  language,
  defaultModel = 'gemini-4-hydrogen',
  initialStudioMode = 'maker',
  externalStudioSubmission = null,
  agents,
  activeAgentId,
  onSaveAgents,
  onActivateAgent,
  onSpeakVoice,
}) => {
  const isBn = language === 'bn';
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [studioMode, setStudioMode] = useState<'maker' | 'code' | 'agent'>(initialStudioMode);
  const [studioChat, setStudioChat] = useState<StudioChatBubble[]>([]);
  const [studioBuildingPrompt, setStudioBuildingPrompt] = useState(false);
  const [makerExternalReq, setMakerExternalReq] = useState<{
    id: number;
    prompt: string;
    target: 'mobile-app' | 'website';
  } | null>(null);
  const [codeExternalReq, setCodeExternalReq] = useState<{
    id: number;
    prompt: string;
  } | null>(null);
  const lastExtSubIdRef = React.useRef<number>(0);

  React.useEffect(() => {
    setStudioMode(initialStudioMode);
  }, [initialStudioMode]);
  const [selectedId, setSelectedId] = useState<string>(
    activeAgentId || agents[0]?.id || ''
  );
  const [studioTab, setStudioTab] = useState<'build' | 'test' | 'apk'>('build');
  const [showBlueprint, setShowBlueprint] = useState(true);

  const selectedAgent =
    agents.find((a) => a.id === selectedId) || agents[0] || createStarterCustomAi(0);

  // Live Phone Simulator Test Chat state
  const [testInput, setTestInput] = useState('');
  const [testMessages, setTestMessages] = useState<PreviewMessage[]>([]);
  const [testingReply, setTestingReply] = useState(false);
  const [autoSpeakTest, setAutoSpeakTest] = useState(true);

  // 3-Step Automated Self-Test Suite state
  const [suiteRunning, setSuiteRunning] = useState(false);
  const [suiteResults, setSuiteResults] = useState<TestSuiteResult[]>([]);
  const [suitePassedCount, setSuitePassedCount] = useState(0);

  // APK & Portable Export state
  const [busyExport, setBusyExport] = useState<'apk' | 'html' | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const compiledInstruction = useMemo(
    () => buildCustomAiSystemInstruction(selectedAgent),
    [selectedAgent]
  );

  const apkConfig = useMemo(
    () => buildCustomAiApkConfig(selectedAgent),
    [selectedAgent]
  );

  const launchUrl = apkConfig.appUrl;
  const pwabuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(launchUrl)}`;
  const activeAccent =
    ACCENT_OPTIONS.find((a) => a.id === selectedAgent.accentColor) ?? ACCENT_OPTIONS[0];

  // Live completion tracking so user clearly sees every stage of building their AI
  const identityReady = Boolean(selectedAgent.name.trim() && selectedAgent.roleTitle.trim());
  const brainReady = Boolean(selectedAgent.systemPrompt.trim().length >= 12);
  const testedReady = testMessages.some((m) => m.role === 'assistant') || suitePassedCount > 0;
  const exportReady = Boolean(apkConfig.packageId && launchUrl);

  const updateSelectedAgent = (patch: Partial<CustomAiAgent>) => {
    const updated: CustomAiAgent = {
      ...selectedAgent,
      ...patch,
      updatedAt: Date.now(),
    };
    const exists = agents.some((a) => a.id === updated.id);
    const nextList = exists
      ? agents.map((a) => (a.id === updated.id ? updated : a))
      : [updated, ...agents];
    onSaveAgents(nextList);
  };

  const handleCreateNew = (templateIndex = 0) => {
    const created = createStarterCustomAi(templateIndex);
    onSaveAgents([created, ...agents]);
    setSelectedId(created.id);
    setTestMessages([]);
    setSuiteResults([]);
    setSuitePassedCount(0);
    setStudioTab('build');
  };

  const handleDeleteAgent = (id: string) => {
    if (agents.length <= 1) return;
    const filtered = agents.filter((a) => a.id !== id);
    onSaveAgents(filtered);
    if (selectedId === id && filtered[0]) {
      setSelectedId(filtered[0].id);
    }
  };

  const callCustomAiServer = async (prompt: string) => {
    const t0 = performance.now();
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: prompt,
        history: testMessages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        systemInstruction: compiledInstruction,
        model: selectedAgent.model,
        thinkingLevel: selectedAgent.thinkingLevel,
        useSearch: selectedAgent.webSearchEnabled,
      }),
    });
    const json = await res.json();
    const latencyMs = Math.round(performance.now() - t0);
    if (!res.ok) {
      throw new Error(json.error || 'Unable to reach AI server.');
    }
    return {
      text: String(json.text || '').trim() || 'উত্তর পাওয়া যায়নি।',
      latencyMs,
    };
  };

  const handleSendTestMessage = async (e?: React.FormEvent, customPrompt?: string) => {
    if (e) e.preventDefault();
    const q = (customPrompt ?? testInput).trim();
    if (!q || testingReply) return;

    if (!customPrompt) setTestInput('');
    const userMsg: PreviewMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    setTestMessages((prev) => [...prev, userMsg]);
    setTestingReply(true);

    try {
      const { text, latencyMs } = await callCustomAiServer(q);
      setTestMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text,
          latencyMs,
        },
      ]);
      if (autoSpeakTest && onSpeakVoice) {
        onSpeakVoice({ text, voiceId: selectedAgent.voiceId });
      }
    } catch (err) {
      setTestMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Test error occurred.',
        },
      ]);
    } finally {
      setTestingReply(false);
    }
  };

  const handleRunTestSuite = async () => {
    if (suiteRunning) return;
    setSuiteRunning(true);
    setSuiteResults([]);
    setSuitePassedCount(0);

    const probes = [
      {
        id: 'identity',
        label: isBn ? '১. নিজের পরিচয় ও ভাষা টেস্ট' : '1. Identity & Language Test',
        prompt:
          selectedAgent.language === 'bn'
            ? 'তোমার নাম কী এবং তুমি কীভাবে আমাকে সাহায্য করবে? সংক্ষেপে বলো।'
            : 'Who are you and how can you help me? Reply briefly.',
      },
      {
        id: 'knowledge',
        label: isBn ? '২. নিয়ম ও প্রশিক্ষণ টেস্ট' : '2. Custom Rules & Knowledge Test',
        prompt:
          selectedAgent.language === 'bn'
            ? 'তোমার প্রধান নিয়ম বা কাজ কী তা ২ লাইনে দেখাও।'
            : 'Summarize your core rules and knowledge in 2 lines.',
      },
      {
        id: 'reasoning',
        label: isBn ? '৩. বুদ্ধিমত্তা ও সমাধান টেস্ট' : '3. Intelligence & Reasoning Test',
        prompt:
          selectedAgent.language === 'bn'
            ? 'একটি বাস্তব সমস্যার দ্রুত ৩টি সমাধান দাও।'
            : 'Give 3 practical steps to solve a daily productivity challenge.',
      },
    ];

    const collected: TestSuiteResult[] = [];
    let passed = 0;

    for (const probe of probes) {
      try {
        const { text, latencyMs } = await callCustomAiServer(probe.prompt);
        const ok = text.length > 8;
        if (ok) passed += 1;
        collected.push({
          ...probe,
          reply: text,
          latencyMs,
          passed: ok,
        });
      } catch (err) {
        collected.push({
          ...probe,
          reply: err instanceof Error ? err.message : 'Failed',
          latencyMs: 0,
          passed: false,
        });
      }
      setSuiteResults([...collected]);
      setSuitePassedCount(passed);
    }

    setSuiteRunning(false);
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

  const handleDownloadCustomApkZip = async () => {
    setBusyExport('apk');
    setExportNotice(null);
    try {
      const slug = slugifyAgentName(selectedAgent.name);
      const { blob, fileCount } = await generateAndroidApkZipBlob(apkConfig);
      const filename = `${slug}-Android-APK-Builder.zip`;
      triggerDownload(blob, filename);
      setExportNotice(
        isBn
          ? `আপনার "${selectedAgent.name}" AI-এর জন্য ${filename} (${fileCount}টি ফাইল) ডাউনলোড হয়েছে। এতে আপনার AI-এর নাম, প্যাকেজ ID ও লাইভ ফোন লিংক সেট করা আছে।`
          : `Downloaded ${filename} (${fileCount} files) configured specifically for "${selectedAgent.name}".`
      );
    } catch (err) {
      setExportNotice(err instanceof Error ? err.message : 'Unable to generate APK package.');
    } finally {
      setBusyExport(null);
    }
  };

  const handleDownloadPortablePhoneApp = () => {
    setBusyExport('html');
    setExportNotice(null);
    try {
      const slug = slugifyAgentName(selectedAgent.name);
      const baseCfg = resolveDefaultInstallConfig();
      const html = buildPortableHtmlLauncher({
        ...baseCfg,
        appName: selectedAgent.name.trim() || 'My Custom AI',
        packageId: apkConfig.packageId,
        appUrl: launchUrl,
        sharedUrl: launchUrl,
      });
      const filename = `${slug}-Phone-App.html`;
      triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
      setExportNotice(
        isBn
          ? `মোবাইল ও ব্রাউজার অ্যাপ (${filename}) ডাউনলোড হয়েছে — ফোনে ওপেন করলেই সরাসরি আপনার তৈরি "${selectedAgent.name}" চালু হবে।`
          : `Downloaded ${filename} — open it directly on Android Chrome or any browser to run "${selectedAgent.name}".`
      );
    } finally {
      setBusyExport(null);
    }
  };

  const handleCopyLaunchUrl = async () => {
    try {
      await navigator.clipboard.writeText(buildCustomAiLaunchUrl(selectedAgent));
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setExportNotice(launchUrl);
    }
  };

  const handleUnifiedStudioPrompt = React.useCallback(
    async (submission: StudioPromptSubmission) => {
      const { prompt, resolvedIntent } = submission;
      const clean = prompt.trim();
      if (!clean) return;

      const intentLabel =
        resolvedIntent === 'custom-ai'
          ? isBn
            ? 'Custom AI তৈরি'
            : 'Custom AI Agent'
          : resolvedIntent === 'website'
            ? isBn
              ? 'ওয়েবসাইট তৈরি'
              : 'Website Builder'
            : resolvedIntent === 'code-program'
              ? isBn
                ? 'কোড ও প্রোগ্রাম রান'
                : 'Code & Run'
              : isBn
                ? 'মোবাইল অ্যাপ তৈরি'
                : 'Mobile App Builder';

      setStudioChat((prev) => [
        ...prev.slice(-10),
        {
          id: `stu-u-${Date.now()}`,
          role: 'user',
          text: clean,
          intentLabel,
        },
      ]);

      if (resolvedIntent === 'website' || resolvedIntent === 'mobile-app') {
        setStudioMode('maker');
        setMakerExternalReq({
          id: Date.now(),
          prompt: clean,
          target: resolvedIntent,
        });
        setStudioChat((prev) => [
          ...prev.slice(-10),
          {
            id: `stu-a-${Date.now() + 1}`,
            role: 'assistant',
            text: isBn
              ? `আপনার নির্দেশনা অনুযায়ী লাইভ ${resolvedIntent === 'website' ? 'ওয়েবসাইট' : 'মোবাইল অ্যাপ'} তৈরি শুরু হয়েছে — নিচে লাইভ বিল্ড স্ক্রিন ও প্রিভিউ দেখুন!`
              : `Started building your ${resolvedIntent === 'website' ? 'website' : 'mobile app'} live below!`,
          },
        ]);
        return;
      }

      if (resolvedIntent === 'code-program') {
        setStudioMode('code');
        setCodeExternalReq({ id: Date.now(), prompt: clean });
        setStudioChat((prev) => [
          ...prev.slice(-10),
          {
            id: `stu-a-${Date.now() + 1}`,
            role: 'assistant',
            text: isBn
              ? 'আপনার নির্দেশনা অনুযায়ী প্রোগ্রাম কোড লিখে, বিল্ড করে ডিভাইস স্যান্ডবক্সে চালানো হচ্ছে!'
              : 'Writing code, building, and running your program inside the device sandbox below!',
          },
        ]);
        return;
      }

      // Custom AI Agent natural-language creation
      setStudioBuildingPrompt(true);
      setStudioMode('agent');
      try {
        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `Create a Custom AI Assistant from this prompt: ${clean}`,
            history: [],
            systemInstruction: buildCustomAiCreatorSystemInstruction(language),
            model: defaultModel,
            thinkingLevel: defaultModel === 'gemini-3.5-flash-lite' ? 'medium' : 'high',
            useSearch: false,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Could not generate AI profile.');
        }

        const created = parseGeneratedCustomAiJson(
          String(json.text || ''),
          clean,
          defaultModel,
          language
        );
        onSaveAgents([created, ...agents]);
        setSelectedId(created.id);
        setTestMessages([]);
        setSuiteResults([]);
        setSuitePassedCount(0);
        setStudioTab('test');

        setStudioChat((prev) => [
          ...prev.slice(-10),
          {
            id: `stu-a-${Date.now() + 2}`,
            role: 'assistant',
            text: isBn
              ? `আপনার নিজস্ব "${created.name}" (${created.roleTitle}) তৈরি হয়েছে! ডানদিকে ফোনের স্ক্রিনে এখনই কথা বলে টেস্ট করুন এবং চাইলে APK ডাউনলোড করুন।`
              : `Built your Custom AI "${created.name}" (${created.roleTitle})! Test it live on the phone screen below or download its APK.`,
          },
        ]);
      } catch (err) {
        setStudioChat((prev) => [
          ...prev.slice(-10),
          {
            id: `stu-err-${Date.now()}`,
            role: 'assistant',
            text: err instanceof Error ? err.message : 'Unable to create custom AI.',
          },
        ]);
      } finally {
        setStudioBuildingPrompt(false);
      }
    },
    [agents, defaultModel, isBn, language, onSaveAgents]
  );

  React.useEffect(() => {
    if (!externalStudioSubmission || externalStudioSubmission.id <= lastExtSubIdRef.current) return;
    lastExtSubIdRef.current = externalStudioSubmission.id;
    void handleUnifiedStudioPrompt(externalStudioSubmission.submission);
  }, [externalStudioSubmission, handleUnifiedStudioPrompt]);

  return (
    <div
      data-testid="custom-ai-builder-panel"
      className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:py-6 space-y-5"
    >
      {/* Master Prompt Message Box + Live Build Chat Thread */}
      <div className="space-y-3">
        <StudioPromptBox
          language={language}
          busy={studioBuildingPrompt}
          onSubmitPrompt={(sub) => void handleUnifiedStudioPrompt(sub)}
        />

        {studioChat.length > 0 && (
          <div
            data-testid="studio-prompt-thread"
            className="rounded-3xl border border-white/10 bg-slate-950/85 p-3.5 space-y-2 max-h-56 overflow-y-auto"
          >
            {studioChat.map((bubble) => (
              <div
                key={bubble.id}
                className={`flex flex-col ${
                  bubble.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    bubble.role === 'user'
                      ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-50'
                      : 'border border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                  }`}
                >
                  {bubble.intentLabel && (
                    <span className="block text-[10px] font-mono text-cyan-300 mb-0.5">
                      {bubble.intentLabel}
                    </span>
                  )}
                  <p>{bubble.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Top Studio Header + Mode Switch (App/Website Maker vs Custom AI Agent) */}
      <section className="rounded-3xl border border-white/12 bg-slate-950/90 p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
              <span>AI Studio Builder</span>
              <span aria-hidden="true">·</span>
              <span>App & Website Maker</span>
              <span aria-hidden="true">·</span>
              <span>Android APK Export</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {studioMode === 'maker'
                ? isBn
                  ? 'নিজের অ্যাপ, ওয়েবসাইট ও AI তৈরি স্টুডিও'
                  : 'Build Your Own App, Website & Custom AI'
                : studioMode === 'code'
                  ? isBn
                    ? 'ডিভাইস কোডিং, প্রোগ্রাম রানার ও বিল্ড কনসোল'
                    : 'Device Code, Build & Program Runner'
                  : isBn
                    ? 'নিজের AI তৈরি করুন, ফোনে টেস্ট করুন ও APK ডাউনলোড করুন'
                    : 'Build Your Own AI, Preview Live on Phone & Download APK'}
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl">
              {studioMode === 'maker'
                ? isBn
                  ? 'আপনি যে অ্যাপ বা ওয়েবসাইট বানাতে বলবেন তাই তৈরি হবে — লাইভ বিল্ড স্ক্রিনে দেখুন, ফোন বা ওয়েবসাইট স্ক্রিনে টেস্ট করুন এবং ডাউনলোড করুন।'
                  : 'Tell the AI what app or website to build, watch the live step-by-step build process, interact with it on screen, and export HTML or Android APK.'
                : studioMode === 'code'
                  ? isBn
                    ? 'আপনি যে প্রোগ্রাম বানাতে বলবেন AI নিজেই কোড লিখে, বিল্ড করে আপনার ডিভাইসের স্যান্ডবক্সে চালিয়ে আউটপুট দেখাবে।'
                    : 'Tell the AI what program to write, compile/build, and execute safely right on your device.'
                  : isBn
                    ? 'প্রতিটি ধাপ লাইভ দেখতে দেখতে নিজের AI বানান, ফোনের স্ক্রিনে টেস্ট করুন এবং আপনার AI-এর জন্য আলাদা Android অ্যাপ ও APK প্রজেক্ট ডাউনলোড করুন।'
                    : 'Watch your custom AI take shape step-by-step, test voice & replies directly on the phone simulator, and export a ready Android APK package.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Builder Studio Mode"
            className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-slate-900 p-1 self-start lg:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'maker'}
              data-testid="studio-mode-maker"
              onClick={() => setStudioMode('maker')}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                studioMode === 'maker'
                  ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? 'অ্যাপ ও ওয়েবসাইট' : 'App & Website'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'code'}
              data-testid="studio-mode-code"
              onClick={() => setStudioMode('code')}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                studioMode === 'code'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? 'কোড ও প্রোগ্রাম রান' : 'Code & Run'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'agent'}
              data-testid="studio-mode-agent"
              onClick={() => setStudioMode('agent')}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                studioMode === 'agent'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? 'নিজের AI ও APK' : 'Custom AI & APK'}
            </button>
          </div>
        </div>

        {studioMode === 'agent' && (
          <div
            role="tablist"
            aria-label="AI Studio Workflow Steps"
            className="flex items-center gap-1 rounded-2xl border border-white/12 bg-slate-900 p-1 self-start shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'build'}
              data-testid="ai-studio-tab-build"
              onClick={() => setStudioTab('build')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                studioTab === 'build'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? '১. AI তৈরি করুন' : '1. Build AI'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'test'}
              data-testid="ai-studio-tab-test"
              onClick={() => setStudioTab('test')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                studioTab === 'test'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? '২. ফোনে দেখুন ও টেস্ট' : '2. Preview & Test'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'apk'}
              data-testid="ai-studio-tab-apk"
              onClick={() => setStudioTab('apk')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                studioTab === 'apk'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isBn ? '৩. APK ডাউনলোড' : '3. APK Download'}
            </button>
          </div>
        )}
      </section>

      {studioMode === 'maker' ? (
        <AppWebsiteMakerView
          language={language}
          defaultModel={defaultModel}
          externalBuildRequest={makerExternalReq}
        />
      ) : studioMode === 'code' ? (
        <CodeProgramRunnerView
          language={language}
          defaultModel={defaultModel}
          externalBuildRequest={codeExternalReq}
        />
      ) : (
        <>

      {/* Live Visual Build Progress Pipeline ("কিভাবে AI বানাচ্ছি") */}
      <section className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Cpu className="h-4 w-4 text-cyan-300" />
            <span>
              {isBn
                ? 'লাইভ AI বিল্ড পাইপলাইন (দেখুন আপনার AI কীভাবে তৈরি হচ্ছে)'
                : 'Live AI Build Pipeline'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowBlueprint((v) => !v)}
            className="text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            {showBlueprint
              ? isBn
                ? 'ব্লুপ্রিন্ট লুকান'
                : 'Hide Blueprint'
              : isBn
                ? 'লাইভ কোড/ব্লুপ্রিন্ট দেখুন'
                : 'Show Live Blueprint'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {[
            {
              step: '01',
              title: isBn ? 'পরিচয় ও ভয়েস' : 'Identity & Voice',
              detail: `${selectedAgent.name || 'Unnamed'} · ${selectedAgent.voiceId}`,
              done: identityReady,
            },
            {
              step: '02',
              title: isBn ? 'মস্তিষ্ক ও নিয়ম' : 'Brain & Instructions',
              detail: `${selectedAgent.model} · ${selectedAgent.thinkingLevel}`,
              done: brainReady,
            },
            {
              step: '03',
              title: isBn ? 'ফোন টেস্ট রান' : 'Live Phone Test',
              detail: testedReady
                ? isBn
                  ? `${suitePassedCount || 1} টেস্ট সম্পন্ন`
                  : 'Verified'
                : isBn
                  ? 'টেস্টের অপেক্ষায়'
                  : 'Ready to test',
              done: testedReady,
            },
            {
              step: '04',
              title: isBn ? 'APK ও অ্যাপ প্যাকেজ' : 'Android APK Ready',
              detail: apkConfig.packageId,
              done: exportReady,
            },
          ].map((stage) => (
            <div
              key={stage.step}
              className={`rounded-2xl border p-3 transition-colors ${
                stage.done
                  ? 'border-emerald-400/40 bg-emerald-500/10'
                  : 'border-white/10 bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-400">{stage.step}</span>
                {stage.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <span className="text-slate-500">...</span>
                )}
              </div>
              <p className="font-semibold text-white mt-1 truncate">{stage.title}</p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5 tabular-nums">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>

        {showBlueprint && (
          <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5 text-[11px] font-mono text-cyan-100/90 space-y-1.5 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 font-sans">
              <span>
                {isBn
                  ? 'এই মুহূর্তে আপনার AI-এর লাইভ কনফিগারেশন তৈরি হচ্ছে:'
                  : 'Live compiled AI configuration:'}
              </span>
              <span className="font-mono text-emerald-300 tabular-nums">
                Package: {apkConfig.packageId}
              </span>
            </div>
            <pre className="whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-200">
              {compiledInstruction}
            </pre>
          </div>
        )}
      </section>

      {/* Saved AI Roster + Quick Template Strip */}
      <section className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {agents.map((ag) => {
            const isSel = ag.id === selectedAgent.id;
            return (
              <div key={ag.id} className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedId(ag.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    isSel
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-white/12 bg-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  {ag.name || 'Custom AI'}
                </button>
                {agents.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete ${ag.name}`}
                    onClick={() => handleDeleteAgent(ag.id)}
                    className="h-9 w-9 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="ai-studio-create-new"
            onClick={() => handleCreateNew(0)}
            className="min-h-[40px] px-3.5 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-xs font-bold text-cyan-100 hover:bg-cyan-500/25 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{isBn ? 'নতুন AI বানান' : 'New Custom AI'}</span>
          </button>

          <button
            type="button"
            data-testid="ai-studio-activate-btn"
            onClick={() => onActivateAgent(selectedAgent)}
            className="min-h-[40px] px-3.5 rounded-xl bg-emerald-400 text-xs font-bold text-slate-950 hover:bg-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {activeAgentId === selectedAgent.id
                ? isBn
                  ? 'সক্রিয় আছে'
                  : 'Active in App'
                : isBn
                  ? 'মূল অ্যাপে চালু করুন'
                  : 'Activate in App'}
            </span>
          </button>
        </div>
      </section>

      {/* Main Split Workspace: Builder/Tests/APK on Left + Live Android Phone Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Workspace Column */}
        <div
          className={`lg:col-span-7 space-y-4 ${
            studioTab === 'test' ? 'hidden lg:block' : 'block'
          }`}
        >
          {studioTab !== 'apk' ? (
            <div className="rounded-3xl border border-white/10 bg-slate-950/90 p-5 space-y-4">
              {/* Starter Template Quick Fill */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-semibold text-slate-300">
                  {isBn ? 'টেমপ্লেট থেকে শুরু করুন:' : 'Quick Starter Templates:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_AI_TEMPLATES.map((tpl, idx) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() =>
                        updateSelectedAgent({
                          name: tpl.name,
                          roleTitle: tpl.roleTitle,
                          language: tpl.language,
                          voiceId: tpl.voiceId,
                          model: tpl.model,
                          thinkingLevel: tpl.thinkingLevel,
                          systemPrompt: tpl.systemPrompt,
                          knowledgeNotes: tpl.knowledgeNotes,
                          welcomeMessage: tpl.welcomeMessage,
                          webSearchEnabled: tpl.webSearchEnabled,
                          accentColor: tpl.accentColor,
                        })
                      }
                      className="min-h-[34px] px-2.5 rounded-xl border border-white/12 bg-white/5 text-[11px] text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      {idx + 1}. {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 1 Fields: Name, Role, Accent */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{isBn ? 'আপনার AI-এর নাম' : 'Custom AI Name'}</span>
                  <input
                    type="text"
                    data-testid="ai-builder-name-input"
                    value={selectedAgent.name}
                    onChange={(e) => updateSelectedAgent({ name: e.target.value })}
                    placeholder="যেমন: আমার বন্ধু AI"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{isBn ? 'ভূমিকা / পরিচিতি' : 'Role / Subtitle'}</span>
                  <input
                    type="text"
                    value={selectedAgent.roleTitle}
                    onChange={(e) => updateSelectedAgent({ roleTitle: e.target.value })}
                    placeholder="যেমন: বাংলা টিউটর ও সহকারী"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>
              </div>

              {/* Step 2 Fields: Language, Voice, Model, Thinking Depth */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{isBn ? 'ভাষা ও ভয়েস স্টাইল' : 'Language & Studio Voice'}</span>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedAgent.language}
                      onChange={(e) =>
                        updateSelectedAgent({
                          language: e.target.value as AssistantLanguage,
                        })
                      }
                      className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    >
                      <option value="bn">বাংলা</option>
                      <option value="en">English</option>
                      <option value="hi">हिन्दी</option>
                    </select>
                    <select
                      value={selectedAgent.voiceId}
                      onChange={(e) =>
                        updateSelectedAgent({
                          voiceId: e.target.value as FemaleStudioVoice,
                        })
                      }
                      className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    >
                      {STUDIO_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{isBn ? 'মস্তিষ্ক মডেল ও চিন্তাশক্তি' : 'AI Brain & Thinking Depth'}</span>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedAgent.model}
                      onChange={(e) =>
                        updateSelectedAgent({
                          model: e.target.value as GeminiModelId,
                        })
                      }
                      className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    >
                      <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (বুদ্ধিমান)</option>
                      <option value="chatgpt-astra-6.3">ASTRA 6.3 Flagship</option>
                      <option value="gemini-helium">Gemini 4 Flash (Helium)</option>
                      <option value="gemini-3.5-flash-lite">Gemini 3.5 Lite</option>
                    </select>
                    <select
                      value={selectedAgent.thinkingLevel}
                      onChange={(e) =>
                        updateSelectedAgent({
                          thinkingLevel: e.target.value as ThinkingLevel,
                        })
                      }
                      className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    >
                      <option value="high">High (গভীর চিন্তা)</option>
                      <option value="medium">Medium (সুষম)</option>
                      <option value="low">Low (দ্রুত)</option>
                    </select>
                  </div>
                </label>
              </div>

              {/* System Instructions & Knowledge Notes */}
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                <span>
                  {isBn
                    ? 'AI নির্দেশনা (কিভাবে কথা বলবে ও কাজ করবে)'
                    : 'AI Behavior & System Prompt'}
                </span>
                <textarea
                  rows={3}
                  data-testid="ai-builder-prompt-input"
                  value={selectedAgent.systemPrompt}
                  onChange={(e) => updateSelectedAgent({ systemPrompt: e.target.value })}
                  className="rounded-xl border border-white/15 bg-slate-900 p-3 text-xs text-white leading-relaxed focus:border-cyan-400 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs text-slate-300">
                <span>
                  {isBn
                    ? 'নিজস্ব তথ্য / ট্রেনিং নোটস (যে তথ্য মনে রাখবে)'
                    : 'Custom Knowledge & Training Notes'}
                </span>
                <textarea
                  rows={2}
                  value={selectedAgent.knowledgeNotes}
                  onChange={(e) => updateSelectedAgent({ knowledgeNotes: e.target.value })}
                  placeholder={
                    isBn
                      ? 'যেমন: আমার দোকান সকাল ৯টায় খোলে, ডেলিভারি চার্জ ৫০ টাকা...'
                      : 'Add custom facts, rules, or business info your AI should always know...'
                  }
                  className="rounded-xl border border-white/15 bg-slate-900 p-3 text-xs text-white leading-relaxed focus:border-cyan-400 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{isBn ? 'ফোনে প্রথম স্বাগতম বার্তা' : 'Phone Welcome Greeting'}</span>
                  <input
                    type="text"
                    value={selectedAgent.welcomeMessage}
                    onChange={(e) => updateSelectedAgent({ welcomeMessage: e.target.value })}
                    className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3 text-xs text-white"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 min-h-[44px] rounded-xl border border-white/12 bg-slate-900 px-3 py-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedAgent.webSearchEnabled}
                      onChange={(e) =>
                        updateSelectedAgent({ webSearchEnabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-400"
                    />
                    <span>{isBn ? 'লাইভ গুগল সার্চ' : 'Live Google Search'}</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    {ACCENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-label={opt.label}
                        onClick={() => updateSelectedAgent({ accentColor: opt.id })}
                        className={`h-6 w-6 rounded-full border cursor-pointer ${
                          selectedAgent.accentColor === opt.id
                            ? 'border-white scale-110'
                            : 'border-white/25 opacity-60'
                        } ${
                          opt.id === 'cyan'
                            ? 'bg-cyan-400'
                            : opt.id === 'emerald'
                              ? 'bg-emerald-400'
                              : opt.id === 'rose'
                                ? 'bg-rose-400'
                                : 'bg-amber-400'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Automated 3-Check Verification Runner */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-emerald-300" />
                    <span className="text-xs font-bold text-white">
                      {isBn
                        ? 'আপনার তৈরি AI-এর অটোমেটেড টেস্ট স্যুট'
                        : 'Automated Custom AI Test Suite'}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="ai-run-test-suite-btn"
                    disabled={suiteRunning}
                    onClick={() => void handleRunTestSuite()}
                    className="min-h-[40px] px-4 rounded-xl border border-emerald-400/50 bg-emerald-500/20 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>
                      {suiteRunning
                        ? isBn
                          ? 'টেস্ট চলছে...'
                          : 'Running Tests...'
                        : isBn
                          ? '৩টি টেস্ট একসাথে চালান'
                          : 'Run 3 Verification Tests'}
                    </span>
                  </button>
                </div>

                {suiteResults.length > 0 && (
                  <div className="space-y-2">
                    {suiteResults.map((res) => (
                      <div
                        key={res.id}
                        className={`rounded-2xl border p-3 text-xs space-y-1 ${
                          res.passed
                            ? 'border-emerald-400/35 bg-emerald-500/10'
                            : 'border-rose-400/35 bg-rose-500/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">{res.label}</span>
                          <span className="font-mono text-[11px] tabular-nums text-emerald-200">
                            {res.passed ? 'PASS' : 'FAIL'} · {res.latencyMs}ms
                          </span>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{res.reply}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Tab 3: Custom AI APK & Android Phone Download Screen */
            <div
              data-testid="ai-apk-download-panel"
              className="rounded-3xl border border-emerald-400/30 bg-slate-950/90 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isBn
                      ? `"${selectedAgent.name}" — ফোনে ইনস্টল ও APK ডাউনলোড`
                      : `Export & Download APK for "${selectedAgent.name}"`}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    {isBn
                      ? 'আপনার তৈরি করা AI-টি ফোনে সরাসরি চালু করতে ও ডাউনলোড করতে নিচের ৪টি অপশনের যেকোনোটি ব্যবহার করুন।'
                      : 'Choose any option below to run your custom AI directly on your Android phone or download the Android APK project.'}
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-300 shrink-0 tabular-nums">
                  {apkConfig.packageId}
                </span>
              </div>

              {/* Shareable Phone Deep-Link */}
              <div className="rounded-2xl border border-white/12 bg-slate-900/90 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-200">
                  {isBn
                    ? 'আপনার তৈরি AI-এর সরাসরি মোবাইল লিংক (ফোনে খুললেই এই AI চলবে):'
                    : 'Direct Phone Launch Link for Your Custom AI:'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={launchUrl}
                    aria-label="Custom AI Phone Launch URL"
                    className="flex-1 min-w-[200px] min-h-[40px] rounded-xl border border-white/12 bg-black/50 px-3 text-[11px] font-mono text-cyan-200"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyLaunchUrl()}
                    className="min-h-[40px] px-3.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedUrl ? 'Copied' : isBn ? 'লিংক কপি' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={launchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{isBn ? 'ফোন ট্যাবে খুলুন' : 'Open'}</span>
                  </a>
                </div>
              </div>

              {exportNotice && (
                <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
                  {exportNotice}
                </p>
              )}

              {/* 4 Concrete Action Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Custom Android APK Builder ZIP */}
                <div className="rounded-2xl border border-cyan-400/35 bg-slate-900/75 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
                      <FolderArchive className="h-4 w-4" />
                      <span>
                        {isBn ? '১. কাস্টম Android APK প্রজেক্ট (.zip)' : '1. Custom Android APK ZIP'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isBn
                        ? 'আপনার AI-এর নাম, আইকন ও ?customAi লিংক সহ সম্পূর্ণ Android Studio / Gradle + GitHub Actions APK বিল্ডার ZIP ডাউনলোড করুন।'
                        : 'Downloads Android Studio + Gradle project pre-configured with your AI name, package ID, and auto GitHub Actions .apk builder.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="download-custom-apk-zip-btn"
                    disabled={busyExport !== null}
                    onClick={() => void handleDownloadCustomApkZip()}
                    className="min-h-[44px] w-full rounded-xl bg-cyan-400 text-xs font-bold text-slate-950 hover:bg-cyan-300 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {busyExport === 'apk'
                        ? 'Generating...'
                        : isBn
                          ? 'APK বিল্ডার ZIP ডাউনলোড'
                          : 'Download APK Builder ZIP'}
                    </span>
                  </button>
                </div>

                {/* 2. Instant Standalone Phone App (.html) */}
                <div className="rounded-2xl border border-violet-400/35 bg-slate-900/75 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-violet-300 font-bold text-xs">
                      <FileCode2 className="h-4 w-4" />
                      <span>
                        {isBn ? '২. ফোনের সরাসরি অ্যাপ ফাইল (.html)' : '2. Portable Phone App (.html)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isBn
                        ? 'কোনো কম্পিউটার বা SDK ছাড়াই সাথে সাথে ফোনে ডাউনলোড করে Chrome-এ ওপেন করলে আপনার তৈরি AI চালু হবে।'
                        : 'Zero build steps needed — download straight to your phone and open in Chrome to launch your custom AI immediately.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="download-custom-html-btn"
                    disabled={busyExport !== null}
                    onClick={handleDownloadPortablePhoneApp}
                    className="min-h-[44px] w-full rounded-xl border border-violet-400/50 bg-violet-500/20 text-xs font-bold text-violet-100 hover:bg-violet-500/30 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {isBn ? 'ফোন অ্যাপ (.html) ডাউনলোড' : 'Download Phone App (.html)'}
                    </span>
                  </button>
                </div>

                {/* 3. Signed .APK Online (PWABuilder) */}
                <div className="rounded-2xl border border-emerald-400/35 bg-slate-900/75 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                      <ExternalLink className="h-4 w-4" />
                      <span>
                        {isBn ? '৩. অনলাইন Signed .APK তৈরি' : '3. Online Signed .APK'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isBn
                        ? 'PWABuilder-এর মাধ্যমে ব্রাউজার থেকেই ক্লাউডে সরাসরি সাইন করা .apk ফাইল জেনারেট ও ডাউনলোড করুন।'
                        : 'Package this app online via PWABuilder to download an installable signed Android .apk directly.'}
                    </p>
                  </div>
                  <a
                    href={pwabuilderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] w-full rounded-xl border border-emerald-400/50 bg-emerald-500/20 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>{isBn ? 'Signed .APK তৈরি করুন' : 'Build Signed .APK Online'}</span>
                  </a>
                </div>

                {/* 4. Direct Android Chrome Install App */}
                <div className="rounded-2xl border border-amber-400/35 bg-slate-900/75 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                      <Smartphone className="h-4 w-4" />
                      <span>
                        {isBn ? '৪. ফোনে ১-ট্যাপ সরাসরি ইনস্টল' : '4. Direct Phone Install (WebAPK)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isBn
                        ? 'Android Chrome-এ সরাসরি অ্যাপ হিসেবে আপনার ফোনের হোম স্ক্রিনে ইনস্টল করুন।'
                        : 'Install straight onto your Android home screen & app drawer with offline support.'}
                    </p>
                  </div>
                  {isInstalled ? (
                    <span className="min-h-[44px] w-full rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-xs font-bold text-emerald-200 inline-flex items-center justify-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{isBn ? 'ফোনে ইনস্টল করা আছে' : 'Installed on Device'}</span>
                    </span>
                  ) : isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void install()}
                      className="min-h-[44px] w-full rounded-xl bg-amber-400 text-xs font-bold text-slate-950 hover:bg-amber-300 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>{isBn ? 'ফোনে ইনস্টল করুন' : 'Install App Now'}</span>
                    </button>
                  ) : (
                    <a
                      href={launchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] w-full rounded-xl border border-amber-400/50 bg-amber-500/20 text-xs font-bold text-amber-100 hover:bg-amber-500/30 inline-flex items-center justify-center gap-2"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>{isBn ? 'Chrome-এ ইনস্টল করুন' : 'Open in Chrome to Install'}</span>
                    </a>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {isBn
                  ? 'নোট: ওয়েব ব্রাউজার থেকে সরাসরি কম্পাইল করা বাইনারি .apk তৈরি হয় না—তাই সঙ্গে সঙ্গে ফোনে চালাতে অপশন ২/৪ অথবা ক্লাউড থেকে আসল Signed .apk পেতে অপশন ১ (GitHub Actions / Android SDK) ও অপশন ৩ (PWABuilder) ব্যবহার করুন।'
                  : 'Note: Browsers cannot run Android SDK compilation locally; use Option 2/4 for immediate phone install or Option 1 (GitHub Actions / Android SDK) & Option 3 (PWABuilder) for compiled .apk binaries.'}
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Live Interactive Android Phone Frame Simulator (Always visible on desktop, selectable on mobile) */}
        <div
          className={`lg:col-span-5 ${
            studioTab === 'test' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div
            data-testid="ai-phone-simulator"
            className={`mx-auto w-full max-w-[390px] rounded-[36px] border-2 ${activeAccent.ringClass} bg-[#050712] p-3 shadow-2xl`}
          >
            {/* Phone Speaker Notch */}
            <div className="mx-auto mb-2 h-1.5 w-20 rounded-full bg-slate-800" />

            {/* Phone Screen */}
            <div className="rounded-[26px] border border-white/10 bg-slate-950 overflow-hidden flex flex-col h-[560px]">
              {/* Phone App Header */}
              <div
                className={`bg-gradient-to-r ${activeAccent.headerBg} border-b border-white/10 px-4 py-3 flex items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl border border-white/20 bg-black/40 flex items-center justify-center shrink-0">
                    <Bot className="h-5 w-5 text-cyan-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {selectedAgent.name || 'My Custom AI'}
                    </p>
                    <p className="text-[10px] text-slate-300 truncate">
                      {selectedAgent.roleTitle} · {selectedAgent.voiceId}
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-1 text-[10px] text-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoSpeakTest}
                    onChange={(e) => setAutoSpeakTest(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-400"
                  />
                  <span>{isBn ? 'ভয়েস' : 'Speak'}</span>
                </label>
              </div>

              {/* Phone Chat Viewport */}
              <div
                data-testid="ai-phone-chat-feed"
                className="flex-1 overflow-y-auto p-3.5 space-y-2.5"
              >
                {/* Live Welcome Bubble */}
                <div className="rounded-2xl border border-white/10 bg-slate-900/90 p-3 text-xs text-slate-100 leading-relaxed">
                  {selectedAgent.welcomeMessage || 'হ্যালো! আমি প্রস্তুত।'}
                </div>

                {testMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-50'
                          : 'bg-slate-900 border border-white/10 text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      {msg.role === 'assistant' && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span className="font-mono tabular-nums">
                            {msg.latencyMs ? `${msg.latencyMs}ms` : ''}
                          </span>
                          {onSpeakVoice && (
                            <button
                              type="button"
                              onClick={() =>
                                onSpeakVoice({
                                  text: msg.text,
                                  voiceId: selectedAgent.voiceId,
                                })
                              }
                              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 cursor-pointer"
                            >
                              <Volume2 className="h-3 w-3" />
                              <span>{isBn ? 'শুনুন' : 'Play'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {testingReply && (
                  <div className="text-[11px] text-cyan-300 px-1">
                    {isBn ? 'আপনার AI উত্তর তৈরি করছে...' : 'Your AI is thinking...'}
                  </div>
                )}
              </div>

              {/* Quick Probe Chips inside Phone */}
              <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto">
                {[
                  isBn ? 'তুমি কে?' : 'Who are you?',
                  isBn ? 'আমাকে সাহায্য করো' : 'Help me',
                  isBn ? 'একটা আইডিয়া দাও' : 'Give me an idea',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={testingReply}
                    onClick={() => void handleSendTestMessage(undefined, sample)}
                    className="h-7 px-2.5 rounded-lg border border-white/12 bg-white/5 text-[10px] text-slate-200 hover:bg-cyan-500/15 shrink-0 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {/* Phone Input Bar */}
              <form
                onSubmit={(e) => void handleSendTestMessage(e)}
                className="border-t border-white/10 bg-slate-900/90 p-2.5 flex items-center gap-2"
              >
                <input
                  type="text"
                  data-testid="ai-phone-test-input"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder={
                    isBn
                      ? `${selectedAgent.name}-কে টেস্ট মেসেজ দিন...`
                      : `Message ${selectedAgent.name}...`
                  }
                  className="flex-1 min-h-[40px] rounded-xl border border-white/12 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="ai-phone-test-send"
                  disabled={testingReply || !testInput.trim()}
                  aria-label="Send test prompt"
                  className="h-10 w-10 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center hover:bg-cyan-300 disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>

            {/* Phone Bottom Bar */}
            <div className="mt-2.5 flex items-center justify-between px-3 text-[10px] text-slate-400">
              <span>Android Phone Preview</span>
              <button
                type="button"
                onClick={() => setStudioTab('apk')}
                className="text-emerald-300 hover:text-emerald-200 font-semibold cursor-pointer"
              >
                {isBn ? 'APK ডাউনলোড →' : 'Get APK →'}
              </button>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
