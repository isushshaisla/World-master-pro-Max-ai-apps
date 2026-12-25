import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstallAppsFolderFiles,
  buildPortableHtmlLauncher,
  generateFullInstallAppsSuiteZip,
} from './astra63AppPackage';

test('buildInstallAppsFolderFiles creates Android APK, Portable HTML, Desktop launchers, and PWA manifest', () => {
  const files = buildInstallAppsFolderFiles({
    appName: 'ASTRA 6.3 Test',
    packageId: 'com.worldmaster.astra63.ai',
    appUrl: 'https://example.com',
    sharedUrl: 'https://example.com',
  });

  assert.ok(files['android-apk/app/build.gradle.kts']);
  assert.ok(files['android-apk/app/src/main/java/com/worldmaster/astra63/ai/MainActivity.kt']);
  assert.ok(files['portable-app/ASTRA-6.3-App.html']);
  assert.ok(files['desktop-install/Install-ASTRA-6.3-Windows.bat']);
  assert.ok(files['desktop-install/install-astra-63-linux.sh']);
  assert.ok(files['desktop-install/install-astra-63-macos.command']);
  assert.ok(files['pwa-manifest/manifest.webmanifest']);
  assert.ok(files['README_INSTALL_APPS.txt']);

  const html = buildPortableHtmlLauncher({
    appName: 'ASTRA 6.3',
    shortName: 'ASTRA 6.3',
    packageId: 'com.worldmaster.astra63.ai',
    version: '6.3',
    appUrl: 'https://example.com',
    sharedUrl: 'https://example.com',
  });
  assert.match(html, /iframe/);
  assert.match(html, /https:\/\/example\.com/);
});

test('generateFullInstallAppsSuiteZip packages all installable apps into a zip blob', async () => {
  const pkg = await generateFullInstallAppsSuiteZip({
    appUrl: 'https://example.com',
    sharedUrl: 'https://example.com',
  });
  assert.equal(pkg.filename, 'ASTRA-6.3-Install-Apps-Folder.zip');
  assert.ok(pkg.fileCount >= 14);
  assert.ok(pkg.blob.size > 3000);
});
