import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair, Radio, Hammer, BookOpen, PlayCircle, ShieldCheck, Upload, Music, VolumeX, Users,
} from 'lucide-react';
import { AgentAvatar } from '../components/AgentAvatar';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AGENTS, AGENT_ORDER } from '../data/agents';
import type { ScreenId } from '../types/warCouncil';
import { warAudio } from '../utils/audio';

const HomeEmbers = lazy(() => import('../components/HomeEmbers'));

interface WarCampScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onStartDemo: () => void;
  onStartGuided: () => void;
  onStartLiveDemo: () => void;
  /** A screenshot dropped on the home page: opens the guided flow with it loaded. */
  onPickImage: (file: File) => void;
  musicOn: boolean;
  onToggleMusic: () => void;
  lowGraphics?: boolean;
  reducedMotion?: boolean;
}

export const WarCampScreen: React.FC<WarCampScreenProps> = ({
  onNavigate,
  onStartDemo,
  onStartGuided,
  onStartLiveDemo,
  onPickImage,
  musicOn,
  onToggleMusic,
  lowGraphics,
  reducedMotion,
}) => {
  // Ambient embers: only where WebGL works and motion/graphics settings allow.
  const showEmbers = useMemo(() => {
    if (lowGraphics || reducedMotion) return false;
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  }, [lowGraphics, reducedMotion]);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const go = (screen: ScreenId) => {
    warAudio.playClick();
    onNavigate(screen);
  };

  const accept = (f?: File | null) => {
    if (f && /^image\/(png|jpeg|webp)$/.test(f.type)) {
      warAudio.playApprove();
      onPickImage(f);
    }
  };

  // Paste a screenshot straight onto the home page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'));
      if (f) accept(f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative w-full min-h-[calc(100vh-64px)] overflow-hidden flex flex-col">
      {/* Painted kingdom + readable shade */}
      <div
        aria-hidden
        className="absolute inset-0 z-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/assets/environments/kingdom-home.webp')" }}
      />
      <div
        aria-hidden
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(18,22,40,0.82) 0%, rgba(18,22,40,0.55) 48%, rgba(18,22,40,0.12) 100%), linear-gradient(180deg, rgba(18,22,40,0.25) 0%, rgba(18,22,40,0) 40%, rgba(18,22,40,0.7) 100%)',
        }}
      />

      {showEmbers && (
        <ErrorBoundary fallback={() => null}>
          <Suspense fallback={null}>
            <HomeEmbers />
          </Suspense>
        </ErrorBoundary>
      )}

      <button
        type="button"
        onClick={onToggleMusic}
        aria-pressed={musicOn}
        className="glass-soft absolute z-30 top-3 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold"
      >
        {musicOn ? <Music className="w-3.5 h-3.5 text-[#F2B154]" /> : <VolumeX className="w-3.5 h-3.5" />}
        Music {musicOn ? 'on' : 'off'}
      </button>

      <div className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-6 pt-10 pb-10 grid lg:grid-cols-12 gap-8 items-center flex-1">
        {/* Hero copy */}
        <div className="lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#FFE5A8]">
            <ShieldCheck className="w-4 h-4 text-[#9BE0A0]" />
            Advisory war room · never touches or automates the game
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#FFFBF4] leading-[1.05] drop-shadow-lg">
            Your kingdom awaits its next victory.
          </h1>
          <p className="text-lg sm:text-xl text-[#F6EFE4] max-w-xl leading-snug drop-shadow">
            Ten AI generals argue over your attack before you risk it.
          </p>

          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold text-[#FFE5A8] pt-1">
            {['Show an enemy base', 'Check what we found', 'Get a step-by-step plan'].map((t, i) => (
              <React.Fragment key={t}>
                {i > 0 && <li aria-hidden className="text-[#F2B154]">→</li>}
                <li className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#F2B154] text-[#1A1C30] text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  {t}
                </li>
              </React.Fragment>
            ))}
          </ol>
        </div>

        {/* Mission card: drop a screenshot to begin */}
        <div className="lg:col-span-6">
          <div className="glass rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-center gap-3 text-white/90" aria-hidden>
              <span>✦</span>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFFBF4] tracking-wide">Begin Reconnaissance</h2>
              <span>✦</span>
            </div>
            <p className="text-center text-sm text-white/85 -mt-2">Bring an enemy village into the war room.</p>

            <div
              onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files?.[0]); }}
              onClick={() => fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
              aria-label="Upload an enemy base screenshot"
              className={`cursor-pointer rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                dragging ? 'border-[#9BE0A0] bg-[#9BE0A0]/20' : 'border-white/50 bg-white/[0.06] hover:bg-white/15'
              }`}
            >
              <Upload className="w-7 h-7 mx-auto text-white" />
              <p className="mt-2 font-semibold text-[#FFFBF4]">Drop a screenshot, click to browse, or paste</p>
              <p className="text-xs text-white/75 mt-1">PNG · JPG · WebP</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }}
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => { warAudio.playClick(); onStartGuided(); }}
                className="canyon-btn gloss flex-1 px-5 py-3.5 rounded-2xl bg-[#B4452E]/90 hover:bg-[#B4452E] border border-white/30 text-white font-display font-bold text-base shadow-[0_8px_22px_rgba(200,85,61,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] flex items-center justify-center gap-2"
              >
                <Crosshair className="w-5 h-5" /> Plan my attack
              </button>
              <button
                type="button"
                onClick={() => { warAudio.playApprove(); onStartLiveDemo(); }}
                className="canyon-btn gloss flex-1 px-5 py-3.5 rounded-2xl bg-[#157370]/90 hover:bg-[#157370] border border-white/30 text-white font-display font-bold text-base shadow-[0_8px_22px_rgba(26,136,133,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] flex items-center justify-center gap-2"
              >
                <PlayCircle className="w-5 h-5" /> Try the live demo
              </button>
            </div>
          </div>

          {/* Secondary tools */}
          <nav aria-label="More tools" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[#D6CEBE]">Also:</span>
            {[
              { label: 'Live Raid', icon: <Radio className="w-3.5 h-3.5" />, onClick: () => go('liveraid') },
              { label: 'Village Planner', icon: <Hammer className="w-3.5 h-3.5" />, onClick: () => go('village') },
              { label: 'War Library', icon: <BookOpen className="w-3.5 h-3.5" />, onClick: () => go('library') },
              { label: 'Scripted tour', icon: <PlayCircle className="w-3.5 h-3.5" />, onClick: () => { warAudio.playClick(); onStartDemo(); } },
            ].map((l) => (
              <button key={l.label} type="button" onClick={l.onClick} className="glass-soft inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold">
                {l.icon}{l.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* The council */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-6 pb-8">
        <details className="glass rounded-2xl" open={typeof window !== 'undefined' && window.innerWidth >= 1024}>
          <summary className="cursor-pointer list-none flex items-center justify-between gap-3 p-3.5">
            <span className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Users className="w-4 h-4" /> Full war council · 10 specialists
            </span>
            <span className="flex -space-x-2" aria-hidden>
              {AGENT_ORDER.slice(0, 6).map((id) => (
                <span key={id} className="rounded-full ring-2 ring-[#1A1C30]"><AgentAvatar agentId={id} size={26} /></span>
              ))}
            </span>
          </summary>
          <div className="px-3.5 pb-3.5">
            <p className="text-xs text-white/85 mb-3">Each general is a separate AI with one job. They argue, a critic rejects weak plans, and a rules-checker verifies the result.</p>
            <div className="grid grid-cols-5 lg:grid-cols-10 gap-2">
              {AGENT_ORDER.map((id) => {
                const agent = AGENTS[id];
                return (
                  <div key={id} className="flex flex-col items-center text-center p-2 rounded-xl bg-white/10 border border-white/25">
                    <AgentAvatar agentId={id} size={38} />
                    <span className="mt-1 text-xs font-bold text-white">{agent.name}</span>
                    <span className="hidden sm:block text-xs text-white/80 leading-tight">{agent.title}</span>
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
