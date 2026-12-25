import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAndroidStudioProjectFiles,
  generateAndroidApkZipBlob,
} from './androidApkBuilder';

test('buildAndroidStudioProjectFiles generates complete Gradle + Kotlin Android WebView project', () => {
  const files = buildAndroidStudioProjectFiles({
    appName: 'World Master Pro Max AI',
    packageId: 'com.worldmaster.promax.ai',
    versionName: '6.3',
    versionCode: 63,
    appUrl: 'https://example.com',
  });

  assert.ok(files['app/build.gradle.kts']);
  assert.ok(files['app/src/main/AndroidManifest.xml']);
  assert.ok(files['app/src/main/java/com/worldmaster/promax/ai/MainActivity.kt']);
  assert.ok(files['gradle/wrapper/gradle-wrapper.properties']);
  assert.ok(files['.github/workflows/build-apk.yml']);
  assert.ok(files['install_sdk_and_build_apk.sh']);
  assert.ok(files['build_apk_windows.bat']);
  assert.ok(files['build_direct_apk.sh']);

  const manifest = files['app/src/main/AndroidManifest.xml'];
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(manifest, /android\.permission\.CAMERA/);
  assert.match(manifest, /android\.permission\.ACCESS_FINE_LOCATION/);

  const kt = files['app/src/main/java/com/worldmaster/promax/ai/MainActivity.kt'];
  assert.match(kt, /webView\.loadUrl\("https:\/\/example\.com"\)/);
  assert.match(kt, /WorldMasterAndroid/);
});

test('generateAndroidApkZipBlob packages all files into a downloadable zip archive', async () => {
  const pkg = await generateAndroidApkZipBlob({
    appUrl: 'https://example.com',
  });
  assert.equal(pkg.filename, 'WorldMasterProMaxAI-APK-Builder.zip');
  assert.ok(pkg.fileCount >= 13);
  assert.ok(pkg.blob.size > 2500);
});
