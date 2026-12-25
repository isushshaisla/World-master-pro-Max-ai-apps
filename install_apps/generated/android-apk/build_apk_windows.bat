@echo off
setlocal
echo ==================================================
echo  World Master Pro Max AI v6.3 - Windows APK Builder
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

set APK_PATH=app\build\outputs\apk\debug\app-debug.apk
echo Built APK: %APK_PATH%
where adb >nul 2>&1
if not errorlevel 1 (
  adb install -r "%APK_PATH%"
)
pause
