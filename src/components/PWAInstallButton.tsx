import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenApkCenter?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onOpenApkCenter,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowGuideModal(true);
      return;
    }
    if (onOpenApkCenter) {
      onOpenApkCenter();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={() => void handleClick()}
        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-2.5 sm:px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Install Android App / Build APK"
      >
        <Download className="h-3.5 w-3.5 text-emerald-300" />
        <span className="inline">
          {isInstallable ? 'Install App' : isIOS ? 'Install' : 'Install App'}
        </span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install World Master Pro Max AI"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="glass-panel w-full max-w-sm rounded-3xl p-5 space-y-3 border border-cyan-400/35">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-emerald-300" />
                <h3 className="text-sm font-bold text-white">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install on Android'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuideModal(false)}
                className="h-8 w-8 rounded-lg border border-white/15 bg-white/5 flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                Open the app URL in Chrome on Android and tap <strong>Install app</strong> to
                install it directly, or open <strong>Device &amp; Android APK</strong> to download
                the single-file APK builder bundle.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[40px] rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
