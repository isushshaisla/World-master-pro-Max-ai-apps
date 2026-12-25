World Master Pro Max AI v6.3 — Android APK Project Bundle
===================================================================
App Name: World Master Pro Max AI · ASTRA 6.3
Package ID: com.worldmaster.astra63.ai
Target App URL: https://ais-dev-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app

OPTION A — Instant Direct Install on Android (Zero Build Needed):
1. Open https://ais-dev-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app in Google Chrome on Android.
2. Tap "Install App" in the header bar (or Chrome menu -> Install app).
3. Chrome installs World Master Pro Max AI directly onto your Android home screen & app drawer as a standalone WebAPK.

OPTION B — Cloud Signed .APK Online (PWABuilder or GitHub Actions):
1. PWABuilder: https://www.pwabuilder.com/reportcard?site=https%3A%2F%2Fais-dev-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app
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
