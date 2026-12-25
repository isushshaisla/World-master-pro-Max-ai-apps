#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " World Master Pro Max AI v6.3 — Gradle + Android SDK Setup"
echo "============================================================"

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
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
  curl -fsSL "https://dl.google.com/android/repository/commandlinetools-${OS_TAG}-11076708_latest.zip" -o "$TMP_ZIP"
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
