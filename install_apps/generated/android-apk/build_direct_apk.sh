#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo " World Master Pro Max AI v6.3 — Direct APK Builder"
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
