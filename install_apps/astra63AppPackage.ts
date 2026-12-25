import JSZip from 'jszip';
import {
  buildAndroidStudioProjectFiles,
  DEFAULT_ANDROID_APK_CONFIG,
} from '../src/utils/androidApkBuilder';

export interface InstallAppsBuildConfig {
  appName: string;
  shortName: string;
  packageId: string;
  version: string;
  appUrl: string;
  sharedUrl: string;
}

export function resolveDefaultInstallConfig(originOverride?: string): InstallAppsBuildConfig {
  const origin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_ANDROID_APK_CONFIG.appUrl);
  const sharedUrl = origin.includes('ais-dev-')
    ? origin.replace('ais-dev-', 'ais-pre-')
    : origin;

  return {
    appName: 'World Master Pro Max AI · ASTRA 6.3',
    shortName: 'ASTRA 6.3',
    packageId: 'com.worldmaster.astra63.ai',
    version: '6.3',
    appUrl: origin,
    sharedUrl,
  };
}

export function buildPortableHtmlLauncher(cfg: InstallAppsBuildConfig): string {
  const safeUrl = cfg.sharedUrl || cfg.appUrl;
  const escapedName = cfg.appName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#060714" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>${escapedName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; background: #060714; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
    .shell { display: flex; flex-direction: column; height: 100%; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; background: #0b1029; border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    .brand { font-weight: 700; font-size: 14px; color: #22d3ee; }
    .btn {
      text-decoration: none; font-size: 12px; font-weight: 600; color: #060714;
      background: #22d3ee; padding: 7px 12px; border-radius: 10px;
    }
    iframe { flex: 1; width: 100%; border: 0; background: #060714; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <span class="brand">${escapedName}</span>
      <a class="btn" href="${safeUrl}" target="_blank" rel="noopener noreferrer">Open Full App</a>
    </header>
    <iframe
      src="${safeUrl}"
      allow="microphone; camera; geolocation; autoplay; clipboard-write; encrypted-media"
      allowfullscreen
      title="${escapedName}"
    ></iframe>
  </div>
</body>
</html>
`;
}

export function buildInstallAppsFolderFiles(
  rawConfig: Partial<InstallAppsBuildConfig> = {}
): Record<string, string> {
  const cfg: InstallAppsBuildConfig = {
    ...resolveDefaultInstallConfig(rawConfig.appUrl),
    ...rawConfig,
  };

  const files: Record<string, string> = {};

  // 1. Android Studio / Gradle APK project subfolder
  const androidFiles = buildAndroidStudioProjectFiles({
    appName: cfg.appName,
    packageId: cfg.packageId,
    versionName: cfg.version,
    versionCode: 63,
    appUrl: cfg.sharedUrl || cfg.appUrl,
    enableMicrophone: true,
    enableCamera: true,
    enableLocation: true,
    enableFlashlight: true,
  });

  for (const [relPath, content] of Object.entries(androidFiles)) {
    files[`android-apk/${relPath}`] = content;
  }

  // 2. Single-file HTML Portable Standalone Launcher
  files['portable-app/ASTRA-6.3-App.html'] = buildPortableHtmlLauncher(cfg);

  // 3. Desktop App Mode Launchers (Windows Chrome/Edge, Linux, macOS)
  files['desktop-install/Install-ASTRA-6.3-Windows.bat'] = `@echo off
echo Launching ${cfg.appName} in Standalone App Window...
start "" chrome --app="${cfg.sharedUrl}" --new-window || start "" msedge --app="${cfg.sharedUrl}" --new-window
`;

  files['desktop-install/install-astra-63-linux.sh'] = `#!/usr/bin/env bash
set -euo pipefail
APP_URL="${cfg.sharedUrl}"
DESKTOP_FILE="$HOME/.local/share/applications/astra-63-ai.desktop"
mkdir -p "$(dirname "$DESKTOP_FILE")"
cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Name=${cfg.shortName}
Comment=${cfg.appName}
Exec=google-chrome --app=$APP_URL
Terminal=false
Type=Application
Categories=Utility;Network;
EOF
chmod +x "$DESKTOP_FILE"
echo "Created Linux desktop app launcher at $DESKTOP_FILE"
`;

  files['desktop-install/install-astra-63-macos.command'] = `#!/usr/bin/env bash
open -na "Google Chrome" --args --app="${cfg.sharedUrl}"
`;

  // 4. Web App Manifest copy for manual hosting
  files['pwa-manifest/manifest.webmanifest'] = JSON.stringify(
    {
      id: '/',
      name: cfg.appName,
      short_name: cfg.shortName,
      start_url: cfg.sharedUrl,
      scope: '/',
      display: 'standalone',
      theme_color: '#060714',
      background_color: '#060714',
      description: 'ASTRA 6.3 — Multimodal Bengali & English AI Assistant with Live Voice & YouTube Automation.',
    },
    null,
    2
  );

  // 5. Clear step-by-step README in Bengali & English
  files['README_INSTALL_APPS.txt'] = `${cfg.appName} — Generated Install Apps Folder (v${cfg.version})
==========================================================================
Shared Live App URL: ${cfg.sharedUrl}
Dev Build UI URL:    ${cfg.appUrl}

Included Packages Inside This Folder:
1. portable-app/ASTRA-6.3-App.html
   -> Single-file portable app wrapper. Open in Android Chrome, Edge, or Desktop browser.

2. android-apk/
   -> Complete Android Studio Kotlin/Gradle APK project pre-configured with ${cfg.packageId}.
   -> Run ./build_direct_apk.sh (with Android SDK + Gradle) to compile app-debug.apk & adb install.
   -> Or generate a signed .apk online at:
      https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(cfg.sharedUrl)}

3. desktop-install/
   -> One-click standalone desktop Chrome/Edge app launchers for Windows (.bat), Linux (.sh), and macOS (.command).

4. pwa-manifest/manifest.webmanifest
   -> Standalone PWA configuration.
`;

  return files;
}

export async function generateFullInstallAppsSuiteZip(
  rawConfig: Partial<InstallAppsBuildConfig> = {}
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const files = buildInstallAppsFolderFiles(rawConfig);
  const zip = new JSZip();

  for (const [relativePath, content] of Object.entries(files)) {
    zip.file(relativePath, content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    filename: 'ASTRA-6.3-Install-Apps-Folder.zip',
    fileCount: Object.keys(files).length,
  };
}
