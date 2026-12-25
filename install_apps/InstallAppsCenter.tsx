import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderArchive,
  Laptop,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { usePWAInstall } from '../src/hooks/usePWAInstall';
import type { AssistantLanguage } from '../src/types/assistant';
import {
  buildPortableHtmlLauncher,
  generateFullInstallAppsSuiteZip,
  resolveDefaultInstallConfig,
} from './astra63AppPackage';

interface InstallAppsCenterProps {
  language: AssistantLanguage;
}

export const InstallAppsCenter: React.FC<InstallAppsCenterProps> = ({ language }) => {
  const isBn = language === 'bn';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const initialCfg = resolveDefaultInstallConfig();

  const [appName, setAppName] = useState(initialCfg.appName);
  const [packageId, setPackageId] = useState(initialCfg.packageId);
  const [sharedUrl, setSharedUrl] = useState(initialCfg.sharedUrl);
  const [busyMode, setBusyMode] = useState<'suite' | 'html' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedSdkCmd, setCopiedSdkCmd] = useState(false);

  const sdkBuildCommand = 'chmod +x install_sdk_and_build_apk.sh build_direct_apk.sh && ./install_sdk_and_build_apk.sh';

  const handleCopySdkCommand = async () => {
    try {
      await navigator.clipboard.writeText(sdkBuildCommand);
      setCopiedSdkCmd(true);
      window.setTimeout(() => setCopiedSdkCmd(false), 2000);
    } catch {
      setStatusMessage(sdkBuildCommand);
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadFullSuite = async () => {
    try {
      setBusyMode('suite');
      setStatusMessage(null);
      const { blob, filename, fileCount } = await generateFullInstallAppsSuiteZip({
        appName,
        packageId,
        appUrl: initialCfg.appUrl,
        sharedUrl,
      });
      triggerBlobDownload(blob, filename);
      setStatusMessage(
        isBn
          ? `নতুন বিল্ড ফোল্ডার (${filename}) তৈরি ও ডাউনলোড হয়েছে — মোট ${fileCount}টি ফাইল (Android APK, Portable App ও Desktop Installers)।`
          : `Generated & downloaded ${filename} containing ${fileCount} files (Android APK project, Portable HTML app & Desktop installers).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to generate install apps.');
    } finally {
      setBusyMode(null);
    }
  };

  const handleDownloadPortableHtml = () => {
    try {
      setBusyMode('html');
      setStatusMessage(null);
      const html = buildPortableHtmlLauncher({
        ...initialCfg,
        appName,
        packageId,
        sharedUrl,
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      triggerBlobDownload(blob, 'ASTRA-6.3-App.html');
      setStatusMessage(
        isBn
          ? 'সিঙ্গেল-ফাইল পোর্টেবল অ্যাপ (ASTRA-6.3-App.html) তৈরি ও ডাউনলোড হয়েছে।'
          : 'Generated & downloaded single-file portable launcher (ASTRA-6.3-App.html).'
      );
    } finally {
      setBusyMode(null);
    }
  };

  const pwabuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(sharedUrl)}`;

  return (
    <div
      data-testid="install-apps-center"
      className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:py-6 space-y-5"
    >
      {/* Hero Banner */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 border border-emerald-400/35">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-12 w-12 rounded-2xl border border-emerald-400/45 bg-emerald-500/15 flex items-center justify-center shrink-0">
            <FolderArchive className="h-6 w-6 text-emerald-300" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-300">
              /install_apps/ · ASTRA 6.3 Multi-Platform App Builder
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              {isBn
                ? 'বিল্ড ও জেনারেট ইনস্টল অ্যাপস (ASTRA 6.3)'
                : 'Build & Generate Installable Apps'}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {isBn
                ? 'নতুন install_apps ফোল্ডার থেকে Android APK প্রজেক্ট, ডেস্কটপ অ্যাপ শর্টকাট, পোর্টেবল HTML অ্যাপ এবং সরাসরি মোবাইল PWA ইনস্টল করুন।'
                : 'Generate complete installable packages from the dedicated install_apps folder: Android APK Studio ZIP, Portable HTML launcher, Desktop launchers, and direct Android WebAPK install.'}
            </p>
          </div>
        </div>

        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-4 py-2.5 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            {isBn ? 'অ্যাপ ইনস্টল করা আছে' : 'App Installed'}
          </span>
        ) : isInstallable ? (
          <button
            type="button"
            data-testid="install-apps-pwa-btn"
            onClick={() => void install()}
            className="min-h-[44px] rounded-xl bg-emerald-400 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-300 inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isBn ? 'সরাসরি অ্যাপ ইনস্টল করুন' : 'Install App Directly'}</span>
          </button>
        ) : (
          <a
            href={sharedUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="install-apps-pwa-btn"
            className="min-h-[44px] rounded-xl bg-emerald-400 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-300 inline-flex items-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isBn ? 'Android Chrome-এ সরাসরি ইনস্টল করুন' : 'Open in Chrome to Install App'}</span>
          </a>
        )}
      </section>

      {/* Configuration Fields */}
      <section className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>{isBn ? 'অ্যাপের নাম' : 'App Display Name'}</span>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>{isBn ? 'প্যাকেজ আইডি' : 'Android Package ID'}</span>
            <input
              type="text"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs font-mono text-white"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>{isBn ? 'লাইভ অ্যাপ URL' : 'Target App URL'}</span>
            <input
              type="url"
              value={sharedUrl}
              onChange={(e) => setSharedUrl(e.target.value)}
              className="min-h-[42px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs font-mono text-white"
            />
          </label>
        </div>

        {statusMessage && (
          <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
            {statusMessage}
          </p>
        )}
      </section>

      {/* Installable Artifact Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Full Generated Folder Zip */}
        <article className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 border border-cyan-400/30">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-cyan-300">
              <FolderArchive className="h-5 w-5" />
              <h3 className="text-sm font-bold text-white">
                {isBn ? 'সম্পূর্ণ বিল্ড ফোল্ডার (ZIP)' : 'Complete Install Apps Folder'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isBn
                ? 'android-apk/ (Kotlin + Gradle), portable-app/, desktop-install/ (Windows, Linux, macOS) এবং pwa-manifest/ একসাথে তৈরি করুন।'
                : 'Generates android-apk/, portable-app/, desktop-install/ (.bat, .sh, .command), and pwa-manifest/ inside one build archive.'}
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              data-testid="generate-full-install-folder-btn"
              disabled={busyMode !== null}
              onClick={() => void handleDownloadFullSuite()}
              className="w-full min-h-[42px] rounded-xl bg-cyan-500/20 border border-cyan-400/50 px-3 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>
                {busyMode === 'suite'
                  ? 'Building Folder...'
                  : isBn
                    ? 'জেনারেট ও ডাউনলোড (.zip)'
                    : 'Build & Download Folder (.zip)'}
              </span>
            </button>
            <a
              href="/downloads/ASTRA-6.3-Install-Apps-Folder.zip"
              download="ASTRA-6.3-Install-Apps-Folder.zip"
              className="w-full min-h-[36px] rounded-xl border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-slate-200 hover:bg-white/10 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-slate-300" />
              <span>{isBn ? 'প্রি-বিল্ট ফোল্ডার ডাউনলোড' : 'Download Pre-Built Folder'}</span>
            </a>
          </div>
        </article>

        {/* Card 2: Single-File Portable App Launcher */}
        <article className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 border border-violet-400/30">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-violet-300">
              <FileCode2 className="h-5 w-5" />
              <h3 className="text-sm font-bold text-white">
                {isBn ? 'সিঙ্গেল-ফাইল পোর্টেবল অ্যাপ' : 'Portable Single-File App'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isBn
                ? 'একটিমাত্র ASTRA-6.3-App.html ফাইল — মোবাইল বা কম্পিউটারের যেকোনো ব্রাউজারে ওপেন করলেই ফুল অ্যাপ চলবে।'
                : 'Builds a standalone ASTRA-6.3-App.html launcher pre-configured with microphone, camera, and geolocation permissions.'}
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              data-testid="generate-portable-html-btn"
              disabled={busyMode !== null}
              onClick={handleDownloadPortableHtml}
              className="w-full min-h-[42px] rounded-xl bg-violet-500/20 border border-violet-400/50 px-3 text-xs font-bold text-violet-100 hover:bg-violet-500/30 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Laptop className="h-4 w-4" />
              <span>{isBn ? 'পোর্টেবল অ্যাপ (.html) তৈরি' : 'Generate Portable App (.html)'}</span>
            </button>
            <a
              href="/downloads/portable-app/ASTRA-6.3-App.html"
              download="ASTRA-6.3-App.html"
              className="w-full min-h-[36px] rounded-xl border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-slate-200 hover:bg-white/10 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-slate-300" />
              <span>{isBn ? 'প্রি-বিল্ট HTML ডাউনলোড' : 'Download Pre-Built HTML'}</span>
            </a>
          </div>
        </article>

        {/* Card 3: Direct Android Signed APK & Chrome Install */}
        <article className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 border border-emerald-400/30">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-300">
              <Smartphone className="h-5 w-5" />
              <h3 className="text-sm font-bold text-white">
                {isBn ? 'অ্যান্ড্রয়েড সরাসরি APK / PWA' : 'Android Signed APK & PWA'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isBn
                ? 'অনলাইনে Signed .APK প্যাকেজ তৈরি করুন অথবা Android Chrome মেনু থেকে Install App ক্লিক করে সরাসরি ফোনে ইনস্টল করুন।'
                : 'Generate a signed Android .APK online via PWABuilder or install straight onto Android Chrome using standalone PWA mode.'}
            </p>
            {isIOS && (
              <p className="text-[11px] text-amber-200">
                iOS Safari: Share &rarr; Add to Home Screen
              </p>
            )}
          </div>
          <div className="space-y-2">
            <a
              href={pwabuilderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3 text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              <span>{isBn ? 'Signed .APK তৈরি (PWABuilder)' : 'Build Signed .APK (PWABuilder)'}</span>
            </a>
            <a
              href="/downloads/WorldMasterProMaxAI-APK-Builder.zip"
              download="WorldMasterProMaxAI-APK-Builder.zip"
              className="w-full min-h-[36px] rounded-xl border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-slate-200 hover:bg-white/10 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-slate-300" />
              <span>{isBn ? 'Android Studio / Gradle ZIP ডাউনলোড' : 'Download Android Studio / Gradle ZIP'}</span>
            </a>
          </div>
        </article>
      </div>

      {/* Android Studio / Gradle + Android SDK Build Guide */}
      <section className="glass-panel rounded-3xl p-5 border border-cyan-400/25 space-y-3">
        <div className="flex items-center gap-2 text-cyan-300">
          <Terminal className="h-5 w-5" />
          <h3 className="text-sm font-bold text-white">
            {isBn
              ? 'Android Studio অথবা Gradle + Android SDK দিয়ে সরাসরি .APK বিল্ড'
              : 'Compile Native .APK with Android Studio or Gradle + Android SDK'}
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 space-y-1">
            <p className="font-semibold text-white">1. Android Studio (GUI)</p>
            <p>
              {isBn
                ? 'ZIP আনজিপ করে android-apk/ ফোল্ডারটি Android Studio-তে খুলুন, তারপর Build → Build APK(s) চাপুন।'
                : 'Unzip and open android-apk/ in Android Studio, wait for Gradle Sync, then click Build → Build APK(s).'}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 space-y-1.5">
            <p className="font-semibold text-white">2. Auto Gradle + Android SDK Script</p>
            <p>
              {isBn
                ? 'Android SDK না থাকলে নিচের কমান্ডটি চালালে অটো JDK 17, Android SDK 34 ও Gradle 8.7 সেটআপ হয়ে app-debug.apk তৈরি হবে:'
                : 'No SDK installed? Run the bundled auto-installer to setup Android SDK 34 + Gradle 8.7 and compile app-debug.apk:'}
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-black/50 px-2.5 py-1.5 text-[11px] font-mono text-cyan-200">
                {sdkBuildCommand}
              </code>
              <button
                type="button"
                onClick={() => void handleCopySdkCommand()}
                className="min-h-[30px] rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 text-[11px] font-semibold text-cyan-100 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedSdkCmd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedSdkCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 space-y-1">
            <p className="font-semibold text-white">3. GitHub Actions Cloud APK (Zero Setup)</p>
            <p>
              {isBn
                ? 'প্রজেক্টের ভিতরে থাকা .github/workflows/build-apk.yml GitHub-এ পুশ করলেই ক্লাউডে অটো app-debug.apk বিল্ড হয়ে ডাউনলোডের জন্য রেডি হবে।'
                : 'Push the android-apk/ folder to GitHub — included .github/workflows/build-apk.yml compiles app-debug.apk in the cloud automatically.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
