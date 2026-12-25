import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { buildInstallAppsFolderFiles } from './astra63AppPackage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const outputDir = path.resolve(__dirname, 'generated');
const targetUrl =
  process.env.APP_URL ||
  'https://ais-pre-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app';

async function main() {
  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const files = buildInstallAppsFolderFiles({
    appUrl: targetUrl,
    sharedUrl: targetUrl,
  });

  const zip = new JSZip();

  for (const [relPath, content] of Object.entries(files)) {
    const dest = path.join(outputDir, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, 'utf8');
    zip.file(relPath, content);
  }

  // Copy real generated PWA PNG icons into output folder too
  const publicDir = path.resolve(__dirname, '..', 'public');
  const iconFiles = [
    'icon.svg',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'apple-touch-icon.png',
  ];
  for (const icon of iconFiles) {
    const srcIcon = path.join(publicDir, icon);
    if (fs.existsSync(srcIcon)) {
      const destIcon = path.join(outputDir, 'pwa-manifest', icon);
      fs.mkdirSync(path.dirname(destIcon), { recursive: true });
      fs.copyFileSync(srcIcon, destIcon);
      zip.file(`pwa-manifest/${icon}`, fs.readFileSync(srcIcon));
    }
  }

  const zipBuf = await zip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(path.join(outputDir, 'ASTRA-6.3-Install-Apps-Folder.zip'), zipBuf);

  // Also emit dedicated Android Studio / Gradle APK Builder ZIP for direct /downloads access
  const apkZip = new JSZip();
  for (const [relPath, content] of Object.entries(files)) {
    if (relPath.startsWith('android-apk/')) {
      apkZip.file(relPath.replace(/^android-apk\//, ''), content);
    }
  }
  const apkZipBuf = await apkZip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(path.join(outputDir, 'WorldMasterProMaxAI-APK-Builder.zip'), apkZipBuf);

  console.log(`Built ${Object.keys(files).length} installable app files into install_apps/generated/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
