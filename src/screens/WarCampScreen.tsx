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

      {/* Bottom Action Dock & 10 Generals Roster */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-6 pb-8 space-y-5">
        {/* Primary Canyon Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              warAudio.playClick();
              onStartGuided();
            }}
            className="canyon-btn px-6 py-3.5 rounded-2xl bg-[#C8553D] hover:bg-[#B24731] text-[#FFFBF4] font-display font-bold text-base shadow-[0_4px_0_#7F2B1B] flex items-center gap-2.5 whitespace-nowrap"
          >
            <Crosshair className="w-5 h-5" />
            Plan My Attack (3 steps)
          </button>

          <button
            type="button"
            onClick={() => {
              warAudio.playApprove();
              onStartLiveDemo();
            }}
            className="canyon-btn px-6 py-3.5 rounded-2xl bg-[#1A8885] hover:bg-[#14706D] text-[#FFFBF4] font-display font-bold text-base shadow-[0_4px_0_#0D4E4C] flex items-center gap-2.5 whitespace-nowrap"
          >
            <PlayCircle className="w-5 h-5" />
            Live Demo (try a sample base)
          </button>

          <button
            type="button"
            onClick={() => {
              warAudio.playClick();
              onStartDemo();
            }}
            className="canyon-btn px-5 py-3.5 rounded-2xl bg-[#FFFBF4] hover:bg-[#F6EFE4] text-[#1A1C30] font-display font-bold text-sm border-2 border-[#D9C7AE] shadow-[0_4px_0_#A68F72] flex items-center gap-2 whitespace-nowrap"
          >
            <PlayCircle className="w-4 h-4 text-[#1A8885]" />
            Scripted Tour
          </button>

          <button
            type="button"
            onClick={() => go('liveraid')}
            className="canyon-btn px-5 py-3.5 rounded-2xl bg-[#FFFBF4] hover:bg-[#F6EFE4] text-[#1A1C30] font-display font-bold text-sm border-2 border-[#D9C7AE] shadow-[0_4px_0_#A68F72] flex items-center gap-2 whitespace-nowrap"
          >
            <Radio className="w-4 h-4 text-[#C8553D]" />
            Live Raid
          </button>

          <button
            type="button"
            onClick={() => go('village')}
            className="canyon-btn px-5 py-3.5 rounded-2xl bg-[#FFFBF4] hover:bg-[#F6EFE4] text-[#1A1C30] font-display font-bold text-sm border-2 border-[#D9C7AE] shadow-[0_4px_0_#A68F72] flex items-center gap-2 whitespace-nowrap"
          >
            <Hammer className="w-4 h-4 text-[#E87A35]" />
            Manage Village
          </button>

          <button
            type="button"
            onClick={() => go('library')}
            className="canyon-btn px-5 py-3.5 rounded-2xl bg-[#FFFBF4] hover:bg-[#F6EFE4] text-[#1A1C30] font-display font-bold text-sm border-2 border-[#D9C7AE] shadow-[0_4px_0_#A68F72] flex items-center gap-2 whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#1A8885]" />
            War Library
          </button>
        </div>

        {/* All 10 Generals Seated Roster */}
        <div className="rounded-2xl bg-[#1A1C30]/90 border border-[#3C416B] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-sm font-bold text-[#F2B154]">
              Meet the Ten Generals of the Canyon Kingdom
            </h2>
            <span className="text-xs text-[#D6CEBE]">
              Hawk · Fox · Owl · Lion · Jackal · Porcupine · Tortoise · Camel · Wolf · Falcon
            </span>
          </div>
          <div className="grid grid-cols-5 lg:grid-cols-10 gap-2">
            {AGENT_ORDER.map((id) => {
              const agent = AGENTS[id];
              return (
                <div
                  key={id}
                  className="flex flex-col items-center text-center p-2 rounded-xl bg-[#252845] border border-[#3A3F68]"
                >
                  <AgentAvatar agentId={id} size={42} />
                  <span className="mt-1.5 text-xs font-bold text-[#FFFBF4]">
                    {agent.name}
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#C9C1B2] leading-tight">
                    {agent.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
