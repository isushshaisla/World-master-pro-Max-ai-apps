import React, { useState } from 'react';
import {
  Flashlight,
  Sun,
  Volume2,
  BatteryCharging,
  HardDrive,
  Bell,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Download,
  CheckCircle2,
  Terminal,
  Copy,
  Check,
} from 'lucide-react';
import type { DeviceStatus } from '../types/assistant';
import { PLATFORM_CAPABILITY_MATRIX } from '../data/catalog';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_ANDROID_APK_CONFIG,
  generateAndroidApkZipBlob,
} from '../utils/androidApkBuilder';

interface DeviceControlPanelProps {
  device: DeviceStatus;
  onToggleFlashlight: () => void;
  onChangeBrightness: (val: number) => void;
  onChangeVolume: (val: number) => void;
  onRefreshTelemetry: () => void;
  onRequestNotifications: () => void;
  onSendTestNotification: () => void;
}

export const DeviceControlPanel: React.FC<DeviceControlPanelProps> = ({
  device,
  onToggleFlashlight,
  onChangeBrightness,
  onChangeVolume,
  onRefreshTelemetry,
  onRequestNotifications,
  onSendTestNotification,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [apkAppName, setApkAppName] = useState(DEFAULT_ANDROID_APK_CONFIG.appName);
  const [apkPackageId, setApkPackageId] = useState(DEFAULT_ANDROID_APK_CONFIG.packageId);
  const [apkUrl, setApkUrl] = useState(() =>
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_ANDROID_APK_CONFIG.appUrl
  );
  const [permMic, setPermMic] = useState(true);
  const [permCam, setPermCam] = useState(true);
  const [permGps, setPermGps] = useState(true);
  const [permTorch, setPermTorch] = useState(true);
  const [apkBuilding, setApkBuilding] = useState(false);
  const [apkStatusMsg, setApkStatusMsg] = useState<string | null>(null);
  const [copiedSdkCmd, setCopiedSdkCmd] = useState(false);

  const sdkBuildCommand = 'chmod +x install_sdk_and_build_apk.sh build_direct_apk.sh && ./install_sdk_and_build_apk.sh';

  const handleCopySdkCmd = async () => {
    try {
      await navigator.clipboard.writeText(sdkBuildCommand);
      setCopiedSdkCmd(true);
      window.setTimeout(() => setCopiedSdkCmd(false), 2000);
    } catch {
      setApkStatusMsg(sdkBuildCommand);
    }
  };

  const quickApps = [
    { name: 'YouTube', url: 'https://www.youtube.com' },
    { name: 'Google Maps', url: 'https://maps.google.com' },
    { name: 'Google Calendar', url: 'https://calendar.google.com' },
    { name: 'Gmail', url: 'https://mail.google.com' },
  ];

  const handleDownloadApkProject = async () => {
    try {
      setApkBuilding(true);
      setApkStatusMsg(null);
      const { blob, filename, fileCount } = await generateAndroidApkZipBlob({
        appName: apkAppName,
        packageId: apkPackageId,
        versionName: '6.3',
        versionCode: 63,
        appUrl: apkUrl,
        enableMicrophone: permMic,
        enableCamera: permCam,
        enableLocation: permGps,
        enableFlashlight: permTorch,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setApkStatusMsg(
        `Downloaded single-file Android APK builder bundle (${filename}, ${fileCount} source/Gradle files ready to compile into .apk).`
      );
    } catch (err) {
      setApkStatusMsg(
        err instanceof Error ? err.message : 'Could not build Android APK project bundle.'
      );
    } finally {
      setApkBuilding(false);
    }
  };

  const pwabuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(apkUrl)}`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:py-6 space-y-6">
      {/* Direct Android App Install & Single-File APK Project Studio */}
      <section
        data-testid="android-apk-builder-section"
        className="glass-panel rounded-3xl p-5 space-y-4 border border-emerald-400/30"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Android Direct Install &amp; Single-File APK Builder (v6.3)
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
                Install World Master Pro Max AI directly onto Android Chrome as a standalone app,
                generate a signed APK online via PWABuilder, or download the complete Android Studio
                Kotlin/Gradle APK project in one ZIP file.
              </p>
            </div>
          </div>

          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              Installed Standalone App
            </span>
          ) : isInstallable ? (
            <button
              type="button"
              data-testid="device-direct-pwa-install"
              onClick={() => void install()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Install App to Android
            </button>
          ) : (
            <a
              href={
                apkUrl.includes('ais-dev-') ? apkUrl.replace('ais-dev-', 'ais-pre-') : apkUrl
              }
              target="_blank"
              rel="noopener noreferrer"
              data-testid="device-direct-pwa-install"
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              Open in Chrome to Install App
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>Android App Name</span>
            <input
              type="text"
              value={apkAppName}
              onChange={(e) => setApkAppName(e.target.value)}
              className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs text-white"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>Application Package ID</span>
            <input
              type="text"
              value={apkPackageId}
              onChange={(e) => setApkPackageId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs font-mono text-white"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-slate-300">
            <span>Live App Origin URL</span>
            <input
              type="url"
              value={apkUrl}
              onChange={(e) => setApkUrl(e.target.value)}
              className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3 text-xs font-mono text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs cursor-pointer">
            <span className="text-slate-200">Mic Permission</span>
            <input
              type="checkbox"
              checked={permMic}
              onChange={(e) => setPermMic(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs cursor-pointer">
            <span className="text-slate-200">Camera Vision</span>
            <input
              type="checkbox"
              checked={permCam}
              onChange={(e) => setPermCam(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs cursor-pointer">
            <span className="text-slate-200">GPS Location</span>
            <input
              type="checkbox"
              checked={permGps}
              onChange={(e) => setPermGps(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-xs cursor-pointer">
            <span className="text-slate-200">Hardware Torch</span>
            <input
              type="checkbox"
              checked={permTorch}
              onChange={(e) => setPermTorch(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="download-android-apk-bundle"
            disabled={apkBuilding}
            onClick={() => void handleDownloadApkProject()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="h-4 w-4 text-cyan-300" />
            <span>
              {apkBuilding
                ? 'Packaging Single-File Bundle...'
                : 'Download Single-File Android APK Project (.zip)'}
            </span>
          </button>

          <a
            href={pwabuilderUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="pwabuilder-apk-link"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-colors"
          >
            <ExternalLink className="h-4 w-4 text-emerald-300" />
            <span>Package Signed .APK Online (PWABuilder)</span>
          </a>

          {isIOS && (
            <span className="text-xs text-slate-300">
              iOS Safari: tap Share &rarr; Add to Home Screen to install.
            </span>
          )}
        </div>

        {apkStatusMsg && (
          <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {apkStatusMsg}
          </p>
        )}

        <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
            <Terminal className="h-4 w-4" />
            <span>Android Studio or Gradle + Android SDK Build Guide</span>
          </div>
          <ul className="space-y-1 text-xs text-slate-300">
            <li>
              <strong className="text-white">Android Studio:</strong> Unzip the bundle and open the folder &rarr; Build &rarr; Build APK(s).
            </li>
            <li>
              <strong className="text-white">Auto Gradle 8.7 + Android SDK 34 Script:</strong> Run{' '}
              <code className="rounded bg-black/50 px-1.5 py-0.5 text-[11px] text-cyan-200">
                ./install_sdk_and_build_apk.sh
              </code>{' '}
              (Linux/macOS) or{' '}
              <code className="rounded bg-black/50 px-1.5 py-0.5 text-[11px] text-cyan-200">
                build_apk_windows.bat
              </code>{' '}
              (Windows).
            </li>
            <li>
              <strong className="text-white">Zero-Setup Cloud APK:</strong> Push the unzipped folder to GitHub — included{' '}
              <code className="rounded bg-black/50 px-1.5 py-0.5 text-[11px] text-emerald-200">
                .github/workflows/build-apk.yml
              </code>{' '}
              compiles <code className="text-slate-100">app-debug.apk</code> automatically.
            </li>
          </ul>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <code className="flex-1 min-w-[220px] truncate rounded-lg bg-black/60 px-2.5 py-1.5 text-[11px] font-mono text-cyan-200">
              {sdkBuildCommand}
            </code>
            <button
              type="button"
              onClick={() => void handleCopySdkCmd()}
              className="min-h-[34px] rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSdkCmd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSdkCmd ? 'Copied Command' : 'Copy Terminal Command'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Top Hardware / Web Controls */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* Flashlight & Brightness */}
        <section className="glass-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Illumination &amp; Display</h2>
            <span className="text-xs text-slate-400">
              {device.flashlightMode === 'hardware'
                ? 'Hardware Torch'
                : device.flashlightMode === 'screen-torch'
                  ? 'Screen Torch'
                  : 'Off'}
            </span>
          </div>

          <button
            type="button"
            data-testid="flashlight-toggle"
            onClick={onToggleFlashlight}
            className={`min-h-[52px] w-full flex items-center justify-between rounded-2xl border px-4 transition-colors cursor-pointer ${
              device.flashlightOn
                ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                : 'border-white/15 bg-slate-950/60 text-slate-200 hover:bg-slate-900'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
              <Flashlight className="h-5 w-5" />
              Flashlight
            </span>
            <span className="text-xs font-mono">
              {device.flashlightOn ? 'ON' : 'OFF'}
            </span>
          </button>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Sun className="h-4 w-4 text-cyan-300" />
                Viewport Brightness
              </span>
              <span className="font-mono tabular-nums">{device.brightness}%</span>
            </div>
            <label htmlFor="device-brightness-slider" className="sr-only">
              Viewport Brightness
            </label>
            <input
              id="device-brightness-slider"
              type="range"
              min={35}
              max={100}
              value={device.brightness}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </section>

        {/* Master Audio & Notifications */}
        <section className="glass-panel rounded-3xl p-5 flex flex-col gap-4">
          <h2 className="text-base font-bold text-white">Audio &amp; Alerts</h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="h-4 w-4 text-purple-300" />
                Assistant Master Volume
              </span>
              <span className="font-mono tabular-nums">{device.systemVolume}%</span>
            </div>
            <label htmlFor="device-volume-slider" className="sr-only">
              Assistant Master Volume
            </label>
            <input
              id="device-volume-slider"
              type="range"
              min={0}
              max={100}
              value={device.systemVolume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-full accent-purple-400 cursor-pointer"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Notifications</p>
              <p className="text-xs text-slate-400">
                Permission: {device.notificationPermission}
              </p>
            </div>
            {device.notificationPermission === 'granted' ? (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 text-xs font-semibold text-cyan-200 cursor-pointer whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5" />
                Test Alert
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5" />
                Enable
              </button>
            )}
          </div>
        </section>

        {/* Battery & Storage Telemetry + App Launcher */}
        <section className="glass-panel rounded-3xl p-5 flex flex-col gap-4 md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Device Telemetry</h2>
            <button
              type="button"
              onClick={onRefreshTelemetry}
              aria-label="Refresh battery and storage telemetry"
              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <BatteryCharging className="h-4 w-4 text-cyan-300" />
                Battery
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-white">
                {device.batteryLevel !== null ? `${device.batteryLevel}%` : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-400">
                {device.batterySupported
                  ? device.batteryCharging
                    ? 'Charging'
                    : 'On battery'
                  : 'Web API restricted'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <HardDrive className="h-4 w-4 text-purple-300" />
                Browser Storage
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-white">
                {device.storageUsedMb !== null ? `${device.storageUsedMb} MB` : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {device.storageQuotaMb !== null
                  ? `of ${Math.round(device.storageQuotaMb / 1024)} GB quota`
                  : 'Storage API unavailable'}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-300">Quick Web App Launchers</p>
            <div className="grid grid-cols-2 gap-2">
              {quickApps.map((app) => (
                <a
                  key={app.name}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center justify-between rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
                >
                  <span>{app.name}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Explicit Separation: Implemented Web Features vs Native Android APIs */}
      <section className="glass-panel rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-cyan-300 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-white">
                Browser Live vs. Android Native Permissions Matrix
              </h3>
              <p className="text-xs text-slate-400">
                Clear separation between features running live in this web app and hardware APIs requiring a compiled Android APK
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="pb-2.5 pr-4 font-semibold">Capability</th>
                <th className="pb-2.5 pr-4 font-semibold">Web Status</th>
                <th className="pb-2.5 pr-4 font-semibold">Implementation Detail</th>
                <th className="pb-2.5 font-semibold">Native Android API</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-slate-200">
              {PLATFORM_CAPABILITY_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td className="py-3 pr-4 font-semibold text-white whitespace-nowrap">
                    {row.feature}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span
                      className={
                        row.browserStatus === 'Live Now'
                          ? 'text-cyan-300 font-medium'
                          : row.browserStatus === 'Partial / Hardware-Dependent'
                            ? 'text-amber-300 font-medium'
                            : 'text-purple-300 font-medium'
                      }
                    >
                      {row.browserStatus}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-slate-300 min-w-[240px]">{row.detail}</td>
                  <td className="py-3 font-mono text-slate-300 whitespace-nowrap">
                    {row.androidApi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
