import React from 'react';
import {
  MessageSquare,
  Orbit,
  Eye,
  PlayCircle,
  Wrench,
  Smartphone,
  ArrowUpRight,
} from 'lucide-react';
import type { AppScreen, AssistantLanguage } from '../types/assistant';
import {
  QUICK_VOICE_PROMPTS_85,
  STUDIO_ROUTES_85,
  type StudioRouteItem,
} from './releaseConfig';

interface QuickActionsBar85Props {
  language: AssistantLanguage;
  onNavigate: (screen: AppScreen) => void;
  onQuickPrompt?: (prompt: string) => void;
}

function getRouteIcon(id: AppScreen) {
  switch (id) {
    case 'chat':
      return <MessageSquare className="h-4 w-4 text-cyan-300 shrink-0" />;
    case 'orb':
      return <Orbit className="h-4 w-4 text-indigo-300 shrink-0" />;
    case 'vision':
      return <Eye className="h-4 w-4 text-purple-300 shrink-0" />;
    case 'youtube':
      return <PlayCircle className="h-4 w-4 text-rose-300 shrink-0" />;
    case 'tools':
      return <Wrench className="h-4 w-4 text-amber-300 shrink-0" />;
    case 'device':
    default:
      return <Smartphone className="h-4 w-4 text-emerald-300 shrink-0" />;
  }
}

export const QuickActionsBar85: React.FC<QuickActionsBar85Props> = ({
  language,
  onNavigate,
  onQuickPrompt,
}) => {
  const isBn = language === 'bn';

  return (
    <section
      aria-label="Workspace Suite"
      className="glass-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white leading-tight">
            {isBn ? 'প্রো ম্যাক্স ৮.৫ ওয়ার্কস্পেস' : 'Pro Max 8.5 Workspace'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {isBn
              ? 'চ্যাট, ভিশন, ইউটিউব, টুলস ও ডিভাইস কন্ট্রোল এক ক্লিকে'
              : 'Direct access to Chat, 3D Orb, Vision, YouTube, Tools & Device'}
          </p>
        </div>
        {onQuickPrompt && (
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_VOICE_PROMPTS_85.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`quick-prompt-${item.id}`}
                onClick={() => onQuickPrompt(isBn ? item.promptBn : item.promptEn)}
                className="min-h-[34px] rounded-xl border border-white/12 bg-slate-950/60 px-3 text-xs font-medium text-cyan-100 hover:border-cyan-400/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBn ? item.labelBn : item.labelEn}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STUDIO_ROUTES_85.map((route: StudioRouteItem) => (
          <button
            key={route.id}
            type="button"
            data-testid={`nav-suite-${route.id}`}
            onClick={() => onNavigate(route.id)}
            className="group min-h-[54px] flex flex-col items-start justify-between gap-1.5 rounded-2xl border border-white/10 bg-slate-950/55 p-3 text-left transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/10 cursor-pointer"
          >
            <div className="flex w-full items-center justify-between">
              {getRouteIcon(route.id)}
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-cyan-200 transition-colors shrink-0" />
            </div>
            <span className="text-xs font-semibold text-white whitespace-nowrap truncate w-full">
              {isBn ? route.banglaLabel : route.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
