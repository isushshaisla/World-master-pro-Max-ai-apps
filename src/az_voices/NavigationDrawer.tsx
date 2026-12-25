import React from 'react';
import {
  X,
  Home,
  Settings,
  ArrowLeft,
  Youtube,
  Crown,
  Smartphone,
  FolderArchive,
  Cpu,
} from 'lucide-react';
import type { AppScreen } from '../types/assistant';

interface NavigationDrawerProps {
  isOpen: boolean;
  activeScreen: AppScreen;
  canGoBack: boolean;
  onClose: () => void;
  onNavigate: (screen: AppScreen) => void;
  onGoBack: () => void;
}

const MENU_ITEMS: Array<{
  id: AppScreen;
  label: string;
  banglaLabel: string;
  icon: React.ReactNode;
}> = [
  { id: 'home', label: 'Home', banglaLabel: 'হোম', icon: <Home className="h-4 w-4 text-cyan-300" /> },
  { id: 'ai-studio', label: 'Code, App & AI Studio', banglaLabel: 'কোড, অ্যাপ ও AI', icon: <Cpu className="h-4 w-4 text-emerald-300" /> },
  { id: 'premium', label: 'Premium 6.3 Upgrade', banglaLabel: 'প্রিমিয়াম ৬.৩ আপগ্রেড', icon: <Crown className="h-4 w-4 text-amber-300" /> },
  { id: 'youtube', label: 'YouTube Automation', banglaLabel: 'মেইন ইউটিউব কন্ট্রোল', icon: <Youtube className="h-4 w-4 text-rose-400" /> },
  { id: 'install-apps', label: 'Build & Install Apps', banglaLabel: 'ইনস্টল অ্যাপস ফোল্ডার', icon: <FolderArchive className="h-4 w-4 text-emerald-300" /> },
  { id: 'device', label: 'Android APK & Device', banglaLabel: 'অ্যান্ড্রয়েড APK ও ডিভাইস', icon: <Smartphone className="h-4 w-4 text-cyan-200" /> },
  { id: 'settings', label: 'Settings & Additional', banglaLabel: 'সেটিংস ও অতিরিক্ত', icon: <Settings className="h-4 w-4 text-slate-200" /> },
];

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  activeScreen,
  canGoBack,
  onClose,
  onNavigate,
  onGoBack,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="App Navigation Menu"
      data-testid="app-nav-drawer"
      className="fixed inset-0 z-50 flex"
    >
      <button
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
      />

      <nav className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-white/12 bg-[#080a1c]/95 backdrop-blur-xl p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div>
            <p className="font-display text-sm font-bold text-white leading-tight">
              World Master Pro AI 6.3
            </p>
            <p className="text-[11px] text-slate-400">Premium Navigation Menu</p>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            data-testid="close-nav-drawer"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-white/12 bg-white/5 flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-1 overflow-y-auto flex-1">
          {canGoBack && (
            <button
              type="button"
              data-testid="drawer-back-button"
              onClick={() => {
                onGoBack();
                onClose();
              }}
              className="mb-1 flex min-h-[44px] items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-semibold text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-cyan-300" />
              <span>Back · পিছনে যান</span>
            </button>
          )}

          {MENU_ITEMS.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`drawer-nav-${item.id}`}
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'border border-cyan-400/50 bg-cyan-500/18 text-white'
                    : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <span className="text-[11px] text-slate-400">{item.banglaLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
