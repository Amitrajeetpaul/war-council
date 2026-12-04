import React from 'react';
import {
  Crosshair,
  Radio,
  Hammer,
  BookOpen,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import { WarCamp3D } from '../components/WarCamp3D';
import { AgentAvatar } from '../components/AgentAvatar';
import { AGENTS, AGENT_ORDER } from '../data/agents';
import type { ScreenId } from '../types/warCouncil';
import { warAudio } from '../utils/audio';

interface WarCampScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onStartDemo: () => void;
  onStartGuided: () => void;
  onStartLiveDemo: () => void;
  lowGraphics: boolean;
  reducedMotion: boolean;
}

export const WarCampScreen: React.FC<WarCampScreenProps> = ({
  onNavigate,
  onStartDemo,
  onStartGuided,
  onStartLiveDemo,
  lowGraphics,
  reducedMotion,
}) => {
  const go = (screen: ScreenId) => {
    warAudio.playClick();
    onNavigate(screen);
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-64px)] overflow-hidden flex flex-col justify-between">
      {/* Full-bleed 3D Canyon Kingdom backdrop */}
      <div className="absolute inset-0 z-0">
        <WarCamp3D lowGraphics={lowGraphics} reducedMotion={reducedMotion} />
      </div>

      {/* Measured contrast scrim so headlines stay WCAG AA legible over sunset sky */}
      <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-[#1A1C30]/65 via-[#1A1C30]/20 to-[#1A1C30]/85" />

      {/* Top Hero Header */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-6 pt-10 pb-4">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFE5A8] tracking-wide">
            <ShieldCheck className="w-4 h-4 text-[#2BB3A9]" />
            <span>Advisory Strategy War Room · Never touches or automates the game</span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-extrabold text-[#FFFBF4] tracking-tight drop-shadow-md">
            WAR COUNCIL
          </h1>
          <p className="text-lg sm:text-xl font-medium text-[#F6EFE4] max-w-xl leading-snug drop-shadow">
            Ten AI generals argue over your attack before you risk it.
          </p>
        </div>
      </div>

      {/* Bottom: one clear path, then secondary links, then the generals */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-6 pb-8 space-y-4">
        {/* How it works */}
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold text-[#FFE5A8]">
          <li className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-[#F2B154] text-[#1A1C30] text-[11px] font-bold flex items-center justify-center">1</span>Show an enemy base</li>
          <li aria-hidden className="text-[#F2B154]">→</li>
          <li className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-[#F2B154] text-[#1A1C30] text-[11px] font-bold flex items-center justify-center">2</span>Check what we found</li>
          <li aria-hidden className="text-[#F2B154]">→</li>
          <li className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-[#F2B154] text-[#1A1C30] text-[11px] font-bold flex items-center justify-center">3</span>Get a step-by-step plan</li>
        </ol>

        {/* Primary actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              warAudio.playClick();
              onStartGuided();
            }}
            className="canyon-btn px-7 py-4 rounded-2xl bg-[#C8553D] hover:bg-[#B24731] text-[#FFFBF4] font-display font-extrabold text-lg shadow-[0_5px_0_#7F2B1B] flex items-center justify-center gap-2.5"
          >
            <Crosshair className="w-5 h-5" />
            Plan my attack
          </button>
          <button
            type="button"
            onClick={() => {
              warAudio.playApprove();
              onStartLiveDemo();
            }}
            className="canyon-btn px-7 py-4 rounded-2xl bg-[#1A8885] hover:bg-[#14706D] text-[#FFFBF4] font-display font-extrabold text-lg shadow-[0_5px_0_#0D4E4C] flex items-center justify-center gap-2.5"
          >
            <PlayCircle className="w-5 h-5" />
            Try the live demo
          </button>
        </div>

        {/* Secondary links */}
        <nav aria-label="More tools" className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
          <span className="text-[#D6CEBE] mr-1">Also:</span>
          {[
            { label: 'Live Raid', icon: <Radio className="w-3.5 h-3.5" />, onClick: () => go('liveraid') },
            { label: 'Village Planner', icon: <Hammer className="w-3.5 h-3.5" />, onClick: () => go('village') },
            { label: 'War Library', icon: <BookOpen className="w-3.5 h-3.5" />, onClick: () => go('library') },
            { label: 'Scripted tour', icon: <PlayCircle className="w-3.5 h-3.5" />, onClick: () => { warAudio.playClick(); onStartDemo(); } },
          ].map((l) => (
            <button
              key={l.label}
              type="button"
              onClick={l.onClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1A1C30]/70 hover:bg-[#1A1C30] border border-[#3C416B] text-[#FFFBF4] font-semibold"
            >
              {l.icon}
              {l.label}
            </button>
          ))}
        </nav>

        {/* The ten generals, collapsed so they don't push the actions down */}
        <details className="rounded-2xl bg-[#1A1C30]/90 border border-[#3C416B] group" open={typeof window !== 'undefined' && window.innerWidth >= 1024}>
          <summary className="cursor-pointer list-none flex items-center justify-between gap-3 p-3.5">
            <span className="font-display text-sm font-bold text-[#F2B154]">Meet the ten generals</span>
            <span className="flex -space-x-2" aria-hidden>
              {AGENT_ORDER.slice(0, 6).map((id) => (
                <span key={id} className="rounded-full ring-2 ring-[#1A1C30]"><AgentAvatar agentId={id} size={26} /></span>
              ))}
            </span>
          </summary>
          <div className="px-3.5 pb-3.5">
            <p className="text-xs text-[#D6CEBE] mb-3">Each general is a separate AI with one job. They argue, a critic rejects weak plans, and a rules-checker verifies the result.</p>
            <div className="grid grid-cols-5 lg:grid-cols-10 gap-2">
              {AGENT_ORDER.map((id) => {
                const agent = AGENTS[id];
                return (
                  <div key={id} className="flex flex-col items-center text-center p-2 rounded-xl bg-[#252845] border border-[#3A3F68]">
                    <AgentAvatar agentId={id} size={38} />
                    <span className="mt-1 text-xs font-bold text-[#FFFBF4]">{agent.name}</span>
                    <span className="hidden sm:block text-[11px] text-[#C9C1B2] leading-tight">{agent.title}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
};
