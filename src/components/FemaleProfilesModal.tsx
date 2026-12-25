import React, { useState } from 'react';
import { Sparkles, Check, Search, X } from 'lucide-react';
import type { AppSettings } from '../types/assistant';
import { BENGALI_FEMALE_PROFILES, FemaleProfile } from '../data/femaleProfiles';
import {
  buildProfileSelectionPatch,
  type UnifiedVoiceSpeakPayload,
} from '../utils/unifiedVoices';

interface FemaleProfilesModalProps {
  settings: AppSettings;
  isOpen: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSpeakVoice?: (payload: UnifiedVoiceSpeakPayload) => void;
}

export const FemaleProfilesModal: React.FC<FemaleProfilesModalProps> = ({
  settings,
  isOpen,
  onClose,
  onUpdateSettings,
  onSpeakVoice,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('সব');

  if (!isOpen) return null;

  const categories = ['সব', 'বুদ্ধিমত্তা', 'রাগী', 'হট মেজাজি', 'গ্রামীণ', 'প্রফেশনাল', 'রোমান্টিক', 'কবিসুলভ', 'টেক-সেভি'];

  const filteredProfiles = BENGALI_FEMALE_PROFILES.filter((p) => {
    const matchesCategory = selectedCategory === 'সব' || p.category === selectedCategory;
    const matchesQuery =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const activeProfile =
    BENGALI_FEMALE_PROFILES.find((p) => p.id === settings.activeFemaleProfileId) ||
    BENGALI_FEMALE_PROFILES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="glass-panel w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border border-white/15 bg-[#090b1a]/95 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-lg font-bold text-white">৪০টি বাঙালি মেয়ে ভয়েস অ্যাসিস্ট্যান্ট প্রোফাইল (40 Female Profiles)</h2>
              <p className="text-xs text-slate-400">
                সক্রিয় প্রোফাইল: <span className="text-cyan-300 font-semibold">{activeProfile.emoji} {activeProfile.name}</span> ({activeProfile.category})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col gap-3 border-b border-white/10 px-6 py-4 bg-slate-950/40">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="নাম বা ধরন দিয়ে খুঁজুন (যেমন: রাগী, বুদ্ধিমানী, গ্রামীণ, প্রিয়াঙ্কা...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[42px] rounded-2xl border border-white/15 bg-slate-900/90 pl-10 pr-4 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer transition-colors ${
                  selectedCategory === cat
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_15px_rgba(34,211,238,0.4)]'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Profiles Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {filteredProfiles.map((p: FemaleProfile) => {
            const isSelected = settings.activeFemaleProfileId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => {
                  onUpdateSettings(buildProfileSelectionPatch(p));
                }}
                className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/20 via-blue-600/15 to-purple-600/20 shadow-[0_0_25px_rgba(34,211,238,0.25)]'
                    : 'border-white/10 bg-slate-900/60 hover:border-white/25 hover:bg-slate-900/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{p.emoji}</span>
                    <div>
                      <h3 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                        {p.name}
                      </h3>
                      <span className="inline-block mt-0.5 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                        {p.category}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-400 text-slate-950 font-bold shadow">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-300 mt-3 line-clamp-2">
                  {p.description}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-slate-400 font-mono">
                  <span>ভয়েস: {p.voiceId}</span>
                  <span className={isSelected ? 'text-cyan-300 font-bold' : 'text-slate-400'}>
                    {isSelected ? 'সক্রিয় (Active)' : 'সিলেক্ট করুন'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-6 py-4 bg-slate-950/60">
          <p className="text-xs text-slate-400">
            মোট ৪০টি প্রোফাইল থেকে যেকোনো একটি বেছে নিন। মাইক্রোফোন পারমিশন সক্রিয় রেখে কথা বলুন।
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-cyan-500 px-5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer shadow-[0_0_20px_rgba(34,211,238,0.3)]"
          >
            সম্পন্ন করুন (Done)
          </button>
        </div>
      </div>
    </div>
  );
};
