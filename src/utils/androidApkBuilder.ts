import JSZip from 'jszip';

export interface AndroidApkBuildConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  appUrl: string;
  embeddedHtml?: string;
  enableMicrophone?: boolean;
  enableCamera?: boolean;
  enableLocation?: boolean;
  enableFlashlight?: boolean;
}

export const DEFAULT_ANDROID_APK_CONFIG: AndroidApkBuildConfig = {
  appName: 'World Master Pro Max AI',
  packageId: 'com.worldmaster.promax.ai',
  versionName: '6.3',
  versionCode: 63,
  appUrl:
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app',
  enableMicrophone: true,
  enableCamera: true,
  enableLocation: true,
  enableFlashlight: true,
};

function sanitizeXmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizePackageId(pkg: string): string {
  const cleaned = pkg
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned.includes('.') ? cleaned : 'com.worldmaster.promax.ai';
}

export function buildAndroidStudioProjectFiles(
  rawConfig: Partial<AndroidApkBuildConfig> = {}
): Record<string, string> {
  const cfg: AndroidApkBuildConfig = {
    ...DEFAULT_ANDROID_APK_CONFIG,
    ...rawConfig,
    packageId: sanitizePackageId(rawConfig.packageId || DEFAULT_ANDROID_APK_CONFIG.packageId),
  };

  const pkgPath = cfg.packageId.replace(/\./g, '/');
  const safeAppName = sanitizeXmlText(cfg.appName.trim() || 'World Master Pro Max AI');
  const safeUrl = (cfg.appUrl || DEFAULT_ANDROID_APK_CONFIG.appUrl).trim();

  const permissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.WAKE_LOCK" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
  ];

  if (cfg.enableMicrophone !== false) {
    permissions.push('<uses-permission android:name="android.permission.RECORD_AUDIO" />');
  }
  if (cfg.enableCamera !== false) {
    permissions.push('<uses-permission android:name="android.permission.CAMERA" />');
  }
  if (cfg.enableLocation !== false) {
    permissions.push('<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />');
    permissions.push('<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />');
  }
  if (cfg.enableFlashlight !== false) {
    permissions.push('<uses-permission android:name="android.permission.FLASHLIGHT" />');
  }

  const files: Record<string, string> = {};

  files['settings.gradle.kts'] = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "WorldMasterProMaxAI"
include(":app")
`;

  files['build.gradle.kts'] = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

  files['gradle.properties'] = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  files['app/build.gradle.kts'] = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${cfg.packageId}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${cfg.packageId}"
        minSdk = 24
        targetSdk = 34
        versionCode = ${Math.max(1, Math.round(cfg.versionCode))}
        versionName = "${cfg.versionName}"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
`;

  files['app/proguard-rules.pro'] = `# Keep WebView JS bridge methods
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
`;

  files['app/src/main/AndroidManifest.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

${permissions.map((p) => `    ${p}`).join('\n')}

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.WorldMasterProMax">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  files['app/src/main/res/values/strings.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${safeAppName}</string>
</resources>
`;

  files['app/src/main/res/values/themes.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.WorldMasterProMax" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:statusBarColor">#060714</item>
        <item name="android:navigationBarColor">#060714</item>
        <item name="android:windowBackground">#060714</item>
    </style>
</resources>
`;

  files[`app/src/main/java/${pkgPath}/MainActivity.kt`] = `package ${cfg.packageId}

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraManager
import android.net.Uri
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingPermissionRequest: PermissionRequest? = null

    private val appPermissions = arrayOf(
        Manifest.permission.RECORD_AUDIO,
        Manifest.permission.CAMERA,
        Manifest.permission.ACCESS_FINE_LOCATION,
        Manifest.permission.ACCESS_COARSE_LOCATION
    )

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
            pendingPermissionRequest?.let { req ->
                req.grant(req.resources)
                pendingPermissionRequest = null
            }
        }

    inner class NativeAndroidBridge(private val ctx: Context) {
        @JavascriptInterface
        fun setTorch(enabled: Boolean): Boolean {
            return try {
                val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
                val camId = cm.cameraIdList.firstOrNull() ?: return false
                cm.setTorchMode(camId, enabled)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val missing = appPermissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            permissionLauncher.launch(missing.toTypedArray())
        }

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = true
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            userAgentString = "$userAgentString WorldMasterProMaxAPK/${cfg.versionName}"
        }

        webView.addJavascriptInterface(NativeAndroidBridge(this), "WorldMasterAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val host = uri.host ?: ""
                if (host.contains("youtube.com") || host.contains("youtu.be")) {
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        false
                    }
                }
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val hasAudio = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    if (hasAudio) {
                        request.grant(request.resources)
                    } else {
                        pendingPermissionRequest = request
                        permissionLauncher.launch(appPermissions)
                    }
                }
            }

            override fun onGeolocationPermissionsShowPrompt(
                origin: String,
                callback: GeolocationPermissions.Callback
            ) {
                callback.invoke(origin, true, false)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        ${
          cfg.embeddedHtml && cfg.embeddedHtml.trim()
            ? 'webView.loadUrl("file:///android_asset/index.html")'
            : `webView.loadUrl("${safeUrl}")`
        }
    }
}
`;

  if (cfg.embeddedHtml && cfg.embeddedHtml.trim()) {
    files['app/src/main/assets/index.html'] = cfg.embeddedHtml;
  }

  files['gradle/wrapper/gradle-wrapper.properties'] = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  files['.github/workflows/build-apk.yml'] = `name: Build Android APK

on:
  push:
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17
      - uses: android-actions/setup-android@v3
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.7
      - name: Build Debug & Release APK
        run: gradle assembleDebug assembleRelease
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${cfg.appName.replace(/[^a-zA-Z0-9_-]+/g, '-')}-APK
          path: app/build/outputs/apk/**/*.apk
`;

  files['install_sdk_and_build_apk.sh'] = `#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " World Master Pro Max AI v${cfg.versionName} — Gradle + Android SDK Setup"
echo "============================================================"

SDK_ROOT="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_HOME="$SDK_ROOT"
export ANDROID_SDK_ROOT="$SDK_ROOT"
mkdir -p "$SDK_ROOT/cmdline-tools"

if ! command -v java >/dev/null 2>&1; then
  echo "Installing OpenJDK 17..."
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update && sudo apt-get install -y openjdk-17-jdk unzip curl
  elif command -v brew >/dev/null 2>&1; then
    brew install openjdk@17
  else
    echo "Please install JDK 17 first, then re-run this script."
    exit 1
  fi
fi

if [ ! -x "$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "Downloading Android SDK Command-Line Tools..."
  TMP_ZIP="/tmp/android-cmdline-tools.zip"
  OS_TAG="linux"
  if [ "$(uname -s)" = "Darwin" ]; then OS_TAG="mac"; fi
  curl -fsSL "https://dl.google.com/android/repository/commandlinetools-\${OS_TAG}-11076708_latest.zip" -o "$TMP_ZIP"
  unzip -q -o "$TMP_ZIP" -d "$SDK_ROOT/cmdline-tools"
  rm -rf "$SDK_ROOT/cmdline-tools/latest"
  mv "$SDK_ROOT/cmdline-tools/cmdline-tools" "$SDK_ROOT/cmdline-tools/latest"
  rm -f "$TMP_ZIP"
fi

export PATH="$SDK_ROOT/cmdline-tools/latest/bin:$SDK_ROOT/platform-tools:$PATH"
yes | sdkmanager --licenses >/dev/null || true
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"

echo "sdk.dir=$SDK_ROOT" > local.properties

if ! command -v gradle >/dev/null 2>&1; then
  GRADLE_HOME_DIR="$HOME/.local/gradle-8.7"
  if [ ! -x "$GRADLE_HOME_DIR/bin/gradle" ]; then
    echo "Downloading Gradle 8.7..."
    curl -fsSL "https://services.gradle.org/distributions/gradle-8.7-bin.zip" -o /tmp/gradle-8.7-bin.zip
    mkdir -p "$HOME/.local"
    unzip -q -o /tmp/gradle-8.7-bin.zip -d "$HOME/.local"
    rm -f /tmp/gradle-8.7-bin.zip
  fi
  export PATH="$GRADLE_HOME_DIR/bin:$PATH"
fi

echo "Compiling app-debug.apk..."
gradle wrapper --gradle-version 8.7 || true
gradle assembleDebug

APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
echo "Built APK successfully: $APK_PATH"

if command -v adb >/dev/null 2>&1 && adb get-state >/dev/null 2>&1; then
  echo "Installing onto connected Android device..."
  adb install -r "$APK_PATH"
fi
`;

  files['build_apk_windows.bat'] = `@echo off
setlocal
echo ==================================================
echo  World Master Pro Max AI v${cfg.versionName} - Windows APK Builder
echo ==================================================

if exist gradlew.bat (
  call gradlew.bat assembleDebug
) else (
  where gradle >nul 2>&1
  if errorlevel 1 (
    echo Gradle not found in PATH. Open this folder in Android Studio OR install Gradle 8.7 + Android SDK Platform 34.
    pause
    exit /b 1
  )
  call gradle assembleDebug
)

set APK_PATH=app\\build\\outputs\\apk\\debug\\app-debug.apk
echo Built APK: %APK_PATH%
where adb >nul 2>&1
if not errorlevel 1 (
  adb install -r "%APK_PATH%"
)
pause
`;

  files['build_direct_apk.sh'] = `#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo " World Master Pro Max AI v${cfg.versionName} — Direct APK Builder"
echo "=================================================="

if [ -x "./gradlew" ]; then
  ./gradlew assembleDebug
elif command -v gradle >/dev/null 2>&1; then
  gradle assembleDebug
else
  echo "Gradle not found locally — launching auto SDK + Gradle installer..."
  bash ./install_sdk_and_build_apk.sh
  exit 0
fi

APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
echo "Built APK: $APK_PATH"

if command -v adb >/dev/null 2>&1 && adb get-state >/dev/null 2>&1; then
  echo "Installing directly onto connected Android device..."
  adb install -r "$APK_PATH"
fi
`;

  files['README_ANDROID_APK.txt'] = `World Master Pro Max AI v${cfg.versionName} — Android APK Project Bundle
===================================================================
App Name: ${cfg.appName}
Package ID: ${cfg.packageId}
Target App URL: ${safeUrl}

OPTION A — Instant Direct Install on Android (Zero Build Needed):
1. Open ${safeUrl} in Google Chrome on Android.
2. Tap "Install App" in the header bar (or Chrome menu -> Install app).
3. Chrome installs World Master Pro Max AI directly onto your Android home screen & app drawer as a standalone WebAPK.

OPTION B — Cloud Signed .APK Online (PWABuilder or GitHub Actions):
1. PWABuilder: https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(safeUrl)}
   -> Package For Stores -> Android -> Download .APK directly to your phone.
2. GitHub Actions: Push this unzipped folder to a GitHub repo.
   -> Included .github/workflows/build-apk.yml automatically installs JDK 17, Android SDK 34 & Gradle 8.7 and outputs app-debug.apk + app-release-unsigned.apk in Actions Artifacts.

OPTION C — Android Studio (GUI):
1. Unzip this folder and open it in Android Studio (Open -> select this folder).
2. Let Gradle Sync finish, then click Build -> Build Bundle(s) / APK(s) -> Build APK(s).

OPTION D — Terminal Auto-Install Gradle + Android SDK 34 & Build APK:
1. Run: chmod +x install_sdk_and_build_apk.sh build_direct_apk.sh && ./install_sdk_and_build_apk.sh
   (On Windows run build_apk_windows.bat)
2. Output APK location: app/build/outputs/apk/debug/app-debug.apk
3. Install onto phone: adb install -r app/build/outputs/apk/debug/app-debug.apk
`;

  return files;
}

export async function generateAndroidApkZipBlob(
  rawConfig: Partial<AndroidApkBuildConfig> = {}
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const files = buildAndroidStudioProjectFiles(rawConfig);
  const zip = new JSZip();

  for (const [relativePath, content] of Object.entries(files)) {
    zip.file(relativePath, content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    filename: 'WorldMasterProMaxAI-APK-Builder.zip',
    fileCount: Object.keys(files).length,
  };
}
