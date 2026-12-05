import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Upload, ScanSearch, Check, ChevronRight, Trash2, Loader2, AlertTriangle, Swords,
  Radio, ShieldCheck, ShieldAlert, RefreshCw, ChevronDown, Info,
} from 'lucide-react';
import type {
  AttackGoal,
  AttackPlan, CouncilMessage, KnowledgeEntry, PlayerData, ScoutReport, TortoiseCheckResult,
} from '../types/warCouncil';
import { AgentAvatar } from '../components/AgentAvatar';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ManualPlacer } from '../components/ManualPlacer';
import { AGENTS } from '../data/agents';
import { getDemo, shouldReplayDemo, type DemoBase } from '../data/demoPlayer';
import { CONFIDENCE_PLAIN, MARKER_GLOSSARY } from '../data/markerGlossary';
import { fileToCompressedDataUrl } from '../utils/image';
import { runHawkScout } from '../utils/scout';
import { warAudio } from '../utils/audio';
import { INVISIBLE_RISKS, analyzeBase, findWeakPoints } from '../rules/analysis';
import type { Outcome } from '../utils/playbook';

const Plan3D = lazy(() => import('../components/Plan3D'));
const AttackReplay = lazy(() => import('../components/AttackReplay'));

type View = 'map' | 'base' | 'replay';

const canUseWebGL = (): boolean => {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};

/** Switch between the flat map, the 3D enemy base, and the animated attack replay. */
const ViewToggle: React.FC<{ view: View; options: Array<{ id: View; label: string }>; onChange: (v: View) => void }> = ({ view, options, onChange }) => (
  <div role="group" aria-label="View mode" className="inline-flex flex-wrap rounded-lg border-2 border-[#8B5E34] overflow-hidden text-xs font-bold">
    {options.map((o) => (
      <button key={o.id} type="button" aria-pressed={view === o.id} onClick={() => onChange(o.id)} className={`px-3 py-1.5 ${view === o.id ? 'bg-[#2A1B0E] text-[#F6E7BE]' : 'bg-[#F5E8CB] text-[#59473A]'}`}>
        {o.label}
      </button>
    ))}
  </div>
);

interface Props {
  /** Sample bases the visitor can choose from in demo mode. */
  demos?: DemoBase[];
  demoId?: string;
  onChangeDemo?: (id: string) => void;
  /** A screenshot dropped on the Home page (data URL). */
  initialImage?: string | null;
  onConsumeInitialImage?: () => void;
  reducedMotion?: boolean;
  lowGraphics?: boolean;
  mode: 'my' | 'demo';
  playerData: PlayerData;
  onUpdateTownHall?: (th: number | null) => void;
  onUpdatePlayer?: (patch: Partial<PlayerData>) => void;
  /** Fills the player's data from the official API by player tag; returns a short summary. */
  onImportPlayer?: (tag: string) => Promise<string>;
  debateMode?: 'rules' | 'quick' | 'deep';
  onChangeDebateMode?: (m: 'rules' | 'quick' | 'deep') => void;
  /** False when the server has no Gemini key: scanning and debates are unavailable. */
  aiAvailable?: boolean;
  goal?: AttackGoal;
  onChangeGoal?: (g: AttackGoal) => void;
  outcome?: Outcome;
  outcomesCount?: number;
  onRate?: (rating: 'up' | 'down', stars: number | null) => void;
  onExportOutcomes?: () => void;
  /** Opens the older manual tools (Scout, War Room). */
  onOpenAdvanced?: (screen: 'scout' | 'warroom') => void;
  knowledgeBase: KnowledgeEntry[];
  report: ScoutReport | null;
  onReport: (r: ScoutReport | null) => void;
  onRunCouncil: (opts: { player: PlayerData; report: ScoutReport }) => Promise<void>;
  isRunning: boolean;
  progress: string;
  error: string | null;
  plan: AttackPlan | null;
  tortoise: TortoiseCheckResult | null;
  messages: CouncilMessage[];
  visibleMessageCount: number;
  onOpenWarRoom: () => void;
  onOpenLiveRaid: () => void;
  onStartTour: () => void;
  onSwitchMode: (m: 'my' | 'demo') => void;
}

const glossary = (t: string) =>
  MARKER_GLOSSARY[t] ?? { code: t.slice(0, 2).toUpperCase(), full: t, meaning: 'A building the scout found.' };

/** On phones the main action sticks above the tab bar so it is never lost below a big image. */
const ActionBar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="fixed bottom-16 inset-x-0 z-20 px-3 py-2.5 bg-[#F6EFE4]/95 backdrop-blur border-t-2 border-[#D9C7AE] pb-[calc(0.625rem+env(safe-area-inset-bottom))] md:static md:z-auto md:p-0 md:bg-transparent md:backdrop-blur-none md:border-0 md:pb-0">
    {children}
  </div>
);

/** What the deterministic rule engine checked on this plan, and anything it corrected. */
const RulesPanel: React.FC<{ plan: AttackPlan }> = ({ plan }) => {
  const [open, setOpen] = useState(false);
  const r = plan.rules;
  if (!r) return null;
  const all = r.passed === r.total;
  return (
    <div className={`border-2 rounded-xl p-3 text-sm ${all ? 'bg-[#157370]/10 border-[#1A8885]/40' : 'bg-[#F2B154]/20 border-[#F2B154]'}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full flex items-center justify-between gap-2 text-left font-semibold">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          Rule engine: {r.passed} of {r.total} checks passed
          {r.fixes.length > 0 && <span className="text-xs font-bold text-[#7A4A06]">· {r.fixes.length} auto-corrected</span>}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {r.fixes.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[#7A4A06]">Corrected for you</div>
              <ul className="list-disc ml-5 text-[#59473A]">{r.fixes.map((f, i) => <li key={i}>{f}</li>)}</ul>
            </div>
          )}
          <ul className="space-y-0.5">
            {r.checks.map((c) => (
              <li key={c.id} className="flex gap-2">
                <span className={c.passed ? 'text-[#1A8885]' : 'text-[#B93829]'} aria-hidden>{c.passed ? '✓' : '✗'}</span>
                <span><b>{c.label}.</b> <span className="text-[#59473A]">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** "Council vote: 2 for, 1 against" when the generals voted on Jackal's plan. */
const voteTally = (msgs: CouncilMessage[]) => {
  const votes = msgs.filter((m) => m.round === 'Vote on the plan');
  if (!votes.length) return '';
  const against = votes.filter((m) => m.statusAfter === 'Objects').length;
  return ` · vote ${votes.length - against} for, ${against} against`;
};

/** Feedback on a plan. Plans that worked become examples for the agents next time. */
const OutcomeWidget: React.FC<{ outcome?: Outcome; count: number; onRate: (r: 'up' | 'down', stars: number | null) => void; onExport?: () => void }> = ({ outcome, count, onRate, onExport }) => {
  const rating = outcome?.rating;
  const stars = outcome?.stars ?? null;
  return (
    <div className="ceramic-panel rounded-2xl p-4 space-y-2.5">
      <div className="font-display font-bold">How did this plan do?</div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={rating === 'up'} onClick={() => onRate('up', stars)} className={`px-3 py-1.5 rounded-xl border-2 text-sm font-bold ${rating === 'up' ? 'bg-[#157370] text-white border-[#1A8885]' : 'bg-white border-[#D9C7AE]'}`}>👍 Worked</button>
        <button type="button" aria-pressed={rating === 'down'} onClick={() => onRate('down', stars)} className={`px-3 py-1.5 rounded-xl border-2 text-sm font-bold ${rating === 'down' ? 'bg-[#B93829] text-white border-[#B93829]' : 'bg-white border-[#D9C7AE]'}`}>👎 Didn't work</button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-semibold text-[#59473A]">Stars you got (optional):</span>
        {[0, 1, 2, 3].map((n) => (
          <button key={n} type="button" disabled={!rating} aria-pressed={stars === n} onClick={() => rating && onRate(rating, n)} className={`w-8 h-8 rounded-lg border-2 font-bold disabled:opacity-40 ${stars === n ? 'bg-[#2A1B0E] text-[#F6E7BE] border-[#2A1B0E]' : 'bg-white border-[#D9C7AE]'}`}>{n}</button>
        ))}
      </div>
      <p className="text-xs text-[#59473A]">
        {rating ? 'Saved. ' : ''}Plans that worked are shown to the generals as examples next time you attack a similar base ({count} saved).
        {onExport && count > 0 && <button type="button" onClick={onExport} className="ml-1 underline font-semibold">Export my plan data</button>}
      </p>
    </div>
  );
};

/** Where the scouted base is weak, ranked, plus what no screenshot can show. */
const WeakPointsCard: React.FC<{ report: ScoutReport; th: number | null }> = ({ report, th }) => {
  const points = findWeakPoints(report.markers, analyzeBase(report.markers), th);
  const tone = { high: 'bg-[#B4452E] text-white', medium: 'bg-[#F2B154] text-[#3A2614]', low: 'bg-[#D9C7AE] text-[#3A2614]' } as const;
  return (
    <div className="ceramic-panel rounded-2xl p-5 space-y-3">
      <h3 className="font-display font-bold">Where this base is weak</h3>
      {points.length === 0 ? (
        <p className="text-sm text-[#59473A]">No clear weak spot found. The defenses look evenly spread, so use the easiest side shown in the plan.</p>
      ) : (
        <ul className="space-y-2.5">
          {points.map((w) => (
            <li key={w.id} className="text-sm">
              <div className="flex items-start gap-2">
                <span className={`mt-0.5 shrink-0 text-xs font-bold uppercase px-1.5 py-0.5 rounded ${tone[w.severity]}`}>{w.severity}</span>
                <div>
                  <div className="font-bold">{w.title}</div>
                  <div className="text-xs text-[#59473A]">{w.detail}</div>
                  <div className="text-xs font-semibold text-[#157370]">→ {w.exploit}</div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <details className="text-xs text-[#59473A]">
        <summary className="cursor-pointer font-bold text-[#3A2614]">What a screenshot cannot show</summary>
        <ul className="list-disc ml-5 mt-1 space-y-0.5">{INVISIBLE_RISKS.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
    </div>
  );
};

const STEP_LABELS = ['Show the base', 'Check what we found', 'Get your plan'];

const Stepper: React.FC<{ step: 1 | 2 | 3 }> = ({ step }) => {
  const items = ['Show the base', 'Check what we found', 'Get your plan'];
  return (
    <ol className="flex items-center gap-2 text-xs font-bold" aria-label="Progress">
      {items.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center border-2 ${
                done ? 'bg-[#157370] border-[#1A8885] text-white' : active ? 'bg-[#B4452E] border-[#C8553D] text-white' : 'bg-white border-[#D9C7AE] text-[#59473A]'
              }`}
            >
              {done ? <Check className="w-4 h-4" /> : n}
            </span>
            <span className={`hidden sm:inline ${active ? 'text-[#1A1C30]' : 'text-[#59473A]'}`}>{label}</span>
            {n < 3 && <span className="w-6 sm:w-10 h-0.5 bg-[#D9C7AE]" />}
          </li>
        );
      })}
    </ol>
  );
};

export const GuidedScreen: React.FC<Props> = (p) => {
  const [image, setImage] = useState<{ url: string; w: number; h: number } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const [view, setView] = useState<View>('map');
  const [placing, setPlacing] = useState(false);
  const [tag, setTag] = useState('');
  const [tagBusy, setTagBusy] = useState(false);
  const [tagMsg, setTagMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const webgl = React.useMemo(() => canUseWebGL() && !p.lowGraphics, [p.lowGraphics]);
  const [planRequested, setPlanRequested] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const demo = getDemo(p.demoId);
  const player = p.playerData;
  const planKey = p.plan?.id;
  useEffect(() => {
    if (planKey && !p.isRunning && webgl) setView('replay');
    if (!planKey) setView('map');
  }, [planKey, p.isRunning]); // eslint-disable-line react-hooks/exhaustive-deps
  const step: 1 | 2 | 3 = !p.report ? 1 : planRequested || p.plan ? 3 : 2;

  const loadFile = useCallback(async (file: File | Blob) => {
    try {
      setLocalError(null);
      const url = await fileToCompressedDataUrl(file as File);
      const img = new Image();
      img.onload = () => setImage({ url, w: img.naturalWidth || 1200, h: img.naturalHeight || 900 });
      img.src = url;
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Could not read that image.');
    }
  }, []);

  // An image dropped on the Home page arrives ready to scan.
  useEffect(() => {
    if (!p.initialImage || p.mode !== 'my' || p.report) return;
    const url = p.initialImage;
    const img = new Image();
    img.onload = () => {
      setImage({ url, w: img.naturalWidth || 1200, h: img.naturalHeight || 900 });
      p.onConsumeInitialImage?.();
    };
    img.src = url;
  }, [p.initialImage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo mode: the sample base is already "uploaded".
  useEffect(() => {
    if (p.mode !== 'demo' || p.report) return;
    let cancelled = false;
    setImage(null);
    fetch(demo.imageUrl)
      .then((r) => r.blob())
      .then(async (b) => {
        if (!cancelled) await loadFile(new File([b], 'demo-base.jpg', { type: b.type || 'image/jpeg' }));
      })
      .catch(() => !cancelled && setLocalError('Could not load the demo base image.'));
    return () => {
      cancelled = true;
    };
  }, [p.mode, p.report, loadFile, demo.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // When a report is restored (e.g. coming back from War Room), show its image.
  useEffect(() => {
    if (p.report && !image) setImage({ url: p.report.imageDataUrl, w: p.report.imageWidth, h: p.report.imageHeight });
  }, [p.report, image]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (p.mode !== 'my' || p.report) return;
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'));
      if (f) loadFile(f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [p.mode, p.report, loadFile]);

  const scan = async () => {
    if (!image) return;
    warAudio.playClick();
    setScanning(true);
    setLocalError(null);
    try {
      if (p.mode === 'demo' && shouldReplayDemo(demo)) {
        // Demo base: same steps and pacing, always available (no network needed).
        await new Promise((res) => setTimeout(res, 2600));
        warAudio.playApprove();
        p.onReport({ ...demo.recording.report, imageDataUrl: image.url, imageWidth: image.w, imageHeight: image.h, confirmedByUser: false });
        return;
      }
      const r = await runHawkScout({
        imageDataUrl: image.url,
        imageWidth: image.w,
        imageHeight: image.h,
        playerData: player,
        knowledgeBase: p.knowledgeBase,
      });
      warAudio.playApprove();
      p.onReport(r);
    } catch (e) {
      warAudio.playReject();
      setLocalError(e instanceof Error ? e.message : 'The scan failed. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const makePlan = async () => {
    if (!p.report) return;
    warAudio.playClick();
    setPlanRequested(true);
    await p.onRunCouncil({ player, report: { ...p.report, confirmedByUser: true } });
  };

  const restart = () => {
    setPlanRequested(false);
    setImage(null);
    p.onReport(null);
  };

  const err = localError || p.error;
  const visibleMsgs = p.messages.slice(0, Math.max(p.visibleMessageCount, p.isRunning ? p.messages.length : 0));

  const verdictUi = p.tortoise
    ? p.tortoise.verdict === 'APPROVED'
      ? { icon: <ShieldCheck className="w-5 h-5" />, text: 'Checked: this plan passes the rules check', cls: 'bg-[#157370]/10 text-[#0D4E4C] border-[#1A8885]/40' }
      : p.tortoise.verdict === 'NOT APPROVED'
      ? { icon: <ShieldAlert className="w-5 h-5" />, text: 'Problems found: read the warnings before you attack', cls: 'bg-[#B4452E]/10 text-[#7F2B1B] border-[#C8553D]/40' }
      : { icon: <ShieldAlert className="w-5 h-5" />, text: 'Checked with warnings: a few things could not be verified', cls: 'bg-[#F2B154]/20 text-[#7A4A06] border-[#F2B154]' }
    : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-8 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            {p.mode === 'demo' ? 'Live demo: a real attack plan in 3 steps' : 'Plan your attack in 3 steps'}
          </h1>
          <p className="text-sm text-[#59473A] mt-1 max-w-2xl">
            {p.mode === 'demo'
              ? 'A sample enemy base is already loaded. Click through each step to watch how the council builds the plan.'
              : 'Show us the enemy base, check what we found, and get a simple plan you can follow.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => p.onSwitchMode(p.mode === 'demo' ? 'my' : 'demo')} className="canyon-btn px-3 py-2 rounded-xl bg-[#FFFBF4] border-2 border-[#D9C7AE] text-xs font-bold">
            {p.mode === 'demo' ? 'Use my own base instead' : 'Try the demo base'}
          </button>
          <button type="button" onClick={p.onStartTour} className="canyon-btn px-3 py-2 rounded-xl bg-[#FFFBF4] border-2 border-[#D9C7AE] text-xs font-bold">
            Watch the scripted tour
          </button>
        </div>
      </div>

      <Stepper step={step} />
      <p className="sm:hidden -mt-2 text-sm font-bold text-[#1A1C30]">
        Step {step} of 3: {STEP_LABELS[step - 1]}
      </p>

      {err && (
        <div role="alert" className="p-3 rounded-xl bg-[#FEE2E2] text-[#B93829] text-sm font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <div>{err}</div>
            <div className="text-xs font-medium">Nothing was faked. {step === 1 ? 'Press the scan button again.' : 'Press the button again to retry.'}</div>
            {step === 1 && image && p.mode === 'my' && !placing && (
              <button type="button" onClick={() => setPlacing(true)} className="underline font-bold text-xs">Place the buildings by hand instead</button>
            )}
          </div>
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <section className="grid lg:grid-cols-5 gap-5">
          {placing && image ? (
            <div className="lg:col-span-5 ceramic-panel rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-lg font-bold">1. Place the buildings by hand</h2>
              <ManualPlacer
                imageUrl={image.url}
                imageWidth={image.w}
                imageHeight={image.h}
                onCancel={() => setPlacing(false)}
                onDone={(markers) => {
                  setPlacing(false);
                  p.onReport({ imageDataUrl: image.url, imageWidth: image.w, imageHeight: image.h, markers, weakSides: [], unclearAreas: ['Buildings were placed by hand, so check the positions.'], citations: [], confirmedByUser: false });
                }}
              />
            </div>
          ) : (<>
          {p.mode === 'demo' && (p.demos?.length ?? 0) > 1 && (
            <div className="lg:col-span-5 ceramic-panel rounded-2xl p-4">
              <div className="font-display font-bold mb-2">Choose a sample base</div>
              <div role="group" aria-label="Sample base" className="grid grid-cols-2 gap-3">
                {p.demos!.map((d) => (
                  <button key={d.id} type="button" aria-pressed={d.id === demo.id} onClick={() => p.onChangeDemo?.(d.id)} className={`flex items-center gap-3 rounded-xl border-2 p-2 text-left ${d.id === demo.id ? 'bg-[#2A1B0E] text-[#F6E7BE] border-[#2A1B0E]' : 'bg-white border-[#D9C7AE]'}`}>
                    <img src={d.imageUrl} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />
                    <span>
                      <span className="block text-sm font-bold">{d.label}</span>
                      <span className={`block text-xs ${d.id === demo.id ? 'text-[#F6E7BE]/80' : 'text-[#59473A]'}`}>{d.blurb}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="lg:col-span-3 ceramic-panel rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">1. Show the enemy base</h2>
            <div
              onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); if (p.mode === 'my') loadFile(e.dataTransfer.files[0]); }}
              onClick={() => !image && p.mode === 'my' && fileRef.current?.click()}
              className={`relative rounded-xl border-2 border-dashed min-h-[260px] flex items-center justify-center bg-[#232642] overflow-hidden ${dragging ? 'border-[#2BB3A9] ring-4 ring-[#2BB3A9]/30' : 'border-[#CEB898]'} ${!image && p.mode === 'my' ? 'cursor-pointer' : ''}`}
            >
              {image ? (
                <img src={image.url} alt="Enemy base to analyse" className="max-h-[380px] w-full object-contain" />
              ) : (
                <div className="text-center p-8 space-y-2 text-[#F6EFE4]">
                  <Upload className="w-9 h-9 mx-auto text-[#F2B154]" />
                  <p className="font-semibold">Drop a screenshot here, click to choose, or paste it</p>
                  <p className="text-xs text-[#C9C1B2]">PNG, JPG or WebP</p>
                </div>
              )}
              {scanning && (
                <div className="absolute inset-0 bg-[#1A1C30]/60 flex items-center justify-center">
                  <div className="px-4 py-2 rounded-xl bg-[#1A1C30] text-[#2BB3A9] font-bold flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> The scout is looking at the base...
                  </div>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { if (e.target.files?.[0]) loadFile(e.target.files[0]); e.target.value = ''; }} />
            {image && p.mode === 'my' && (
              <button type="button" onClick={() => fileRef.current?.click()} className="text-xs font-bold underline text-[#59473A]">Choose a different screenshot</button>
            )}
          </div>

          <div className="lg:col-span-2 ceramic-panel rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold">Your Town Hall level</h2>
            {p.mode === 'demo' ? (
              <p className="text-sm text-[#59473A]">
                The demo uses a sample <b>Town Hall {demo.player.townHall}</b> army. Your real data is not touched.
              </p>
            ) : (
              <label className="block text-sm font-semibold">
                Town Hall level
                <input
                  type="number" min={1} max={18}
                  value={typeof player.townHall === 'number' ? player.townHall : ''}
                  onChange={(e) => p.onUpdateTownHall?.(e.target.value ? Number(e.target.value) : null)}
                  className="mt-1 w-28 rounded-xl border-2 border-[#D9C7AE] bg-white px-3 py-2"
                />
                <span className="block text-xs font-normal text-[#59473A] mt-1">
                  Add your troop levels later in the advanced Scout screen for a more exact plan.
                </span>
              </label>
            )}
            {p.mode === 'my' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-semibold">
                  Army capacity
                  <input
                    type="number" min={1} max={500} placeholder="e.g. 150"
                    value={typeof player.armyCapacity === 'number' ? player.armyCapacity : ''}
                    onChange={(e) => p.onUpdatePlayer?.({ armyCapacity: e.target.value ? Number(e.target.value) : null })}
                    className="mt-1 w-full rounded-xl border-2 border-[#D9C7AE] bg-white px-3 py-2"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Spell capacity
                  <input
                    type="number" min={1} max={20} placeholder="e.g. 4"
                    value={typeof player.spellCapacity === 'number' ? player.spellCapacity : ''}
                    onChange={(e) => p.onUpdatePlayer?.({ spellCapacity: e.target.value ? Number(e.target.value) : null })}
                    className="mt-1 w-full rounded-xl border-2 border-[#D9C7AE] bg-white px-3 py-2"
                  />
                </label>
                <p className="col-span-2 text-xs font-normal text-[#59473A] -mt-1">
                  Optional. Read them from your Army Camps and Spell Factory so the rules can check the plan fits.
                </p>
                {p.onImportPlayer && (
                  <div className="col-span-2">
                    <label htmlFor="player-tag" className="text-sm font-semibold block mb-1">Fill from my village (player tag)</label>
                    <div className="flex gap-2">
                      <input id="player-tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="#2PP" autoCapitalize="characters" className="flex-1 min-w-0 rounded-xl border-2 border-[#D9C7AE] bg-white px-3 py-2" />
                      <button
                        type="button"
                        disabled={!tag.trim() || tagBusy}
                        onClick={async () => {
                          setTagBusy(true);
                          setTagMsg(null);
                          try {
                            setTagMsg({ ok: true, text: await p.onImportPlayer!(tag) });
                          } catch (e) {
                            setTagMsg({ ok: false, text: e instanceof Error ? e.message : 'Import failed.' });
                          } finally {
                            setTagBusy(false);
                          }
                        }}
                        className="px-4 py-2 rounded-xl border-2 border-[#8B5E34] bg-[#F5E8CB] font-bold text-sm disabled:opacity-50"
                      >
                        {tagBusy ? 'Loading...' : 'Import'}
                      </button>
                    </div>
                    {tagMsg && <p role="status" className={`text-xs mt-1 font-semibold ${tagMsg.ok ? 'text-[#157370]' : 'text-[#B93829]'}`}>{tagMsg.text}</p>}
                    <p className="text-xs text-[#59473A] mt-1">Your tag is in the game under your profile. This fills your Town Hall, troop, spell and hero levels so you do not type them.</p>
                  </div>
                )}
                <div className="col-span-2">
                  <div className="text-sm font-semibold mb-1">What is your goal?</div>
                  <div role="group" aria-label="Attack goal" className="grid grid-cols-3 gap-2">
                    {([
                      { v: 'loot', title: 'Loot', hint: 'Steal gold and elixir' },
                      { v: 'trophies', title: 'Trophies', hint: 'Quick Town Hall win' },
                      { v: 'war', title: 'War 3-star', hint: 'Destroy everything' },
                    ] as Array<{ v: AttackGoal; title: string; hint: string }>).map((o) => (
                      <button key={o.v} type="button" aria-pressed={(p.goal ?? 'trophies') === o.v} onClick={() => p.onChangeGoal?.(o.v)} className={`rounded-xl border-2 px-2 py-2 text-left ${(p.goal ?? 'trophies') === o.v ? 'bg-[#2A1B0E] text-[#F6E7BE] border-[#2A1B0E]' : 'bg-white border-[#D9C7AE]'}`}>
                        <div className="text-sm font-bold">{o.title}</div>
                        <div className={`text-xs ${(p.goal ?? 'trophies') === o.v ? 'text-[#F6E7BE]/80' : 'text-[#59473A]'}`}>{o.hint}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-sm font-semibold mb-1">How should the plan be made?</div>
                  <div role="group" aria-label="Debate depth" className="inline-flex flex-wrap rounded-lg border-2 border-[#8B5E34] overflow-hidden text-xs font-bold">
                    {([
                      { v: 'rules', label: 'Rules only' },
                      { v: 'quick', label: 'Quick debate' },
                      { v: 'deep', label: 'Deep debate' },
                    ] as Array<{ v: 'rules' | 'quick' | 'deep'; label: string }>).map((o) => {
                      const on = (p.debateMode ?? 'deep') === o.v;
                      return (
                        <button key={o.v} type="button" aria-pressed={on} onClick={() => p.onChangeDebateMode?.(o.v)} className={`px-3 py-1.5 ${on ? 'bg-[#2A1B0E] text-[#F6E7BE]' : 'bg-[#F5E8CB] text-[#59473A]'}`}>{o.label}</button>
                      );
                    })}
                  </div>
                  <p className="text-xs font-normal text-[#59473A] mt-1">
                    {(p.debateMode ?? 'deep') === 'rules'
                      ? 'Rules only: the scan is the only AI call. The rule engine builds and checks the plan. Best when your AI quota is low.'
                      : (p.debateMode ?? 'deep') === 'quick'
                      ? 'Quick: the generals debate once. About 10 to 14 AI calls.'
                      : 'Deep: the generals answer each other and vote. About 16 to 20 AI calls.'}
                  </p>
                </div>
              </div>
            )}
            <ActionBar>
            <button
              type="button" onClick={scan} disabled={!image || scanning}
              className="canyon-btn w-full px-5 py-3.5 rounded-2xl bg-[#B4452E] hover:bg-[#9A3A25] disabled:opacity-50 text-white font-display font-bold flex items-center justify-center gap-2 shadow-[0_4px_0_#7F2B1B]"
            >
              {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <ScanSearch className="w-5 h-5" />}
              {scanning ? 'Scanning...' : 'Scan this base'}
            </button>
            </ActionBar>
            {p.aiAvailable === false && p.mode === 'my' && (
              <p role="status" className="text-xs font-semibold text-[#7A4A06] bg-[#F2B154]/25 border border-[#F2B154] rounded-lg p-2">
                No AI key is set on this server, so scanning is off. Place the buildings by hand below. The plan, weak points and replay still work.
              </p>
            )}
            {image && p.mode === 'my' && (
              <button type="button" onClick={() => setPlacing(true)} className={`w-full px-4 py-2.5 rounded-xl border-2 border-[#8B5E34] font-bold text-sm ${p.aiAvailable === false ? 'bg-[#2A1B0E] text-[#F6E7BE]' : 'bg-[#F5E8CB]'}`}>
                {p.aiAvailable === false ? 'Place the buildings by hand' : 'Or place the buildings by hand (no AI needed)'}
              </button>
            )}
            <p className="text-xs text-[#59473A] flex gap-1.5"><Info className="w-4 h-4 shrink-0" /> This is advice only. The app never touches or automates the game.</p>
          </div>
          </>)}
        </section>
      )}

      {/* STEP 2 */}
      {step === 2 && p.report && (
        <section className="grid lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 ceramic-panel rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">2. Check what we found</h2>
            <p className="text-sm text-[#59473A]">Each numbered circle is a building the scout spotted. If one is wrong, remove it in the list.</p>
            {webgl && <ViewToggle view={view === 'replay' ? 'map' : view} options={[{ id: 'map', label: '2D map' }, { id: 'base', label: 'Enemy base in 3D' }]} onChange={setView} />}
            {view === 'base' && webgl ? (
              <ErrorBoundary resetKey={view} fallback={(reset) => (
                  <div role="status" className="rounded-xl bg-[#2A1B0E] text-[#F6E7BE] p-6 text-center text-sm">
                    The 3D view could not start on this device.
                    <button type="button" onClick={() => { reset(); setView('map'); }} className="ml-2 underline font-bold">Use the 2D map</button>
                  </div>
                )}><Suspense fallback={<div className="h-[420px] rounded-xl bg-[#2A1B0E] flex items-center justify-center text-[#F6E7BE] text-sm">Loading 3D view...</div>}>
                <Plan3D report={p.report} reducedMotion={p.reducedMotion} />
              </Suspense></ErrorBoundary>
            ) : (
              <div className="relative rounded-xl overflow-hidden bg-[#232642]">
                <img src={p.report.imageDataUrl} alt="Enemy base with detected buildings" className="w-full max-h-[460px] object-contain" />
                <Overlay report={p.report} />
              </div>
            )}
          </div>
          <div className="lg:col-span-2 space-y-4">
            <div className="ceramic-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold">What the scout found ({p.report.markers.length})</h3>
              <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {p.report.markers.map((m, i) => {
                  const g = glossary(String(m.type));
                  return (
                    <li key={m.id} className="flex gap-2 text-sm">
                      <span className="w-6 h-6 shrink-0 rounded-full bg-[#1A1C30] text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      <div className="flex-1">
                        <div className="font-bold">{g.full} <span className="font-mono text-xs text-[#59473A]">({g.code})</span></div>
                        <div className="text-xs text-[#59473A]">{g.meaning}</div>
                        <div className="text-xs font-semibold text-[#9D3B27]">{CONFIDENCE_PLAIN[m.confidence] ?? m.confidence}</div>
                      </div>
                      <button type="button" aria-label={`Remove ${g.full}`} onClick={() => p.onReport({ ...p.report!, markers: p.report!.markers.filter((x) => x.id !== m.id) })} className="p-1 h-fit rounded hover:bg-[#EFE3D0]">
                        <Trash2 className="w-4 h-4 text-[#B93829]" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {p.report.weakSides.length > 0 && (
                <div className="text-sm"><b>Where it looks weakest:</b>
                  <ul className="list-disc ml-5 text-[#59473A]">{p.report.weakSides.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              )}
              {p.report.unclearAreas.length > 0 && (
                <div className="text-xs text-[#59473A]"><b>Hard to see:</b> {p.report.unclearAreas.join('; ')}</div>
              )}
            </div>
            {p.mode === 'my' && <WeakPointsCard report={p.report} th={typeof player.townHall === 'number' ? player.townHall : null} />}
            <ActionBar>
            <div className="flex gap-2">
              <button type="button" onClick={restart} className="px-4 py-3 rounded-2xl bg-[#FFFBF4] border-2 border-[#D9C7AE] font-bold text-sm">Start over</button>
              <button type="button" onClick={makePlan} disabled={p.report.markers.length === 0} className="canyon-btn flex-1 px-5 py-3.5 rounded-2xl bg-[#157370] hover:bg-[#0F5F5C] disabled:opacity-50 text-white font-display font-bold flex items-center justify-center gap-2 shadow-[0_4px_0_#0D4E4C]">
                Looks right, make my plan <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            </ActionBar>
          </div>
        </section>
      )}

      {/* STEP 3 */}
      {step === 3 && p.report && (
        <section className="space-y-5">
          {p.isRunning && (
            <div className="ceramic-panel rounded-2xl p-5">
              <div className="flex items-center gap-2 font-display font-bold text-lg">
                <Loader2 className="w-5 h-5 animate-spin text-[#1A8885]" /> The generals are working on it...
              </div>
              <p className="text-sm text-[#59473A] mt-1" role="status">{p.progress || 'Starting the council...'}</p>
            </div>
          )}

          {p.plan && !p.isRunning && (
            <div className="grid lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 order-2 lg:order-1 ceramic-panel rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-lg font-bold">3. Your attack plan</h2>
                {webgl && (
                  <ViewToggle
                    view={view}
                    options={[{ id: 'replay', label: 'Attack replay' }, { id: 'base', label: 'Enemy base in 3D' }, { id: 'map', label: '2D plan' }]}
                    onChange={setView}
                  />
                )}
                {view === 'replay' && webgl ? (
                  <ErrorBoundary resetKey={view} fallback={(reset) => (
                  <div role="status" className="rounded-xl bg-[#2A1B0E] text-[#F6E7BE] p-6 text-center text-sm">
                    The 3D view could not start on this device.
                    <button type="button" onClick={() => { reset(); setView('map'); }} className="ml-2 underline font-bold">Use the 2D map</button>
                  </div>
                )}><Suspense fallback={<div className="h-[420px] rounded-xl bg-[#2A1B0E] flex items-center justify-center text-[#F6E7BE] text-sm">Loading replay...</div>}>
                    <AttackReplay report={p.report} plan={p.plan} reducedMotion={p.reducedMotion} />
                  </Suspense></ErrorBoundary>
                ) : view === 'base' && webgl ? (
                  <ErrorBoundary resetKey={view} fallback={(reset) => (
                  <div role="status" className="rounded-xl bg-[#2A1B0E] text-[#F6E7BE] p-6 text-center text-sm">
                    The 3D view could not start on this device.
                    <button type="button" onClick={() => { reset(); setView('map'); }} className="ml-2 underline font-bold">Use the 2D map</button>
                  </div>
                )}><Suspense fallback={<div className="h-[420px] rounded-xl bg-[#2A1B0E] flex items-center justify-center text-[#F6E7BE] text-sm">Loading 3D view...</div>}>
                    <Plan3D report={p.report} plan={p.plan} reducedMotion={p.reducedMotion} />
                  </Suspense></ErrorBoundary>
                ) : (
                  <div className="relative rounded-xl overflow-hidden bg-[#232642]">
                    <img src={p.report.imageDataUrl} alt="Enemy base with attack plan drawn on it" className="w-full max-h-[460px] object-contain" />
                    <Overlay report={p.report} plan={p.plan} />
                  </div>
                )}
                <PlanLegend />
              </div>
              <div className="lg:col-span-2 order-1 lg:order-2 space-y-4">
                {p.plan.label === 'Rule-based plan' && (
                  <div role="status" className="border-2 border-[#8B5E34] bg-[#157370]/10 rounded-xl p-3 text-sm font-semibold flex gap-2">
                    <Info className="w-5 h-5 shrink-0" />
                    <span>Rules-only plan: built and checked by the rule engine, with no AI debate. Choose Quick or Deep debate for the full council.</span>
                  </div>
                )}
                {p.plan.label.startsWith('Rule-based plan (AI') && (
                  <div role="status" className="border-2 border-[#8B5E34] bg-[#F2B154]/25 rounded-xl p-3 text-sm font-semibold flex gap-2">
                    <Info className="w-5 h-5 shrink-0" />
                    <span>The AI generals could not be reached, so this plan comes from the rule engine only. It is valid and rule-checked, but not debated. Try again later for the full council.</span>
                  </div>
                )}
                {verdictUi && (
                  <div className={`border-2 rounded-xl p-3 text-sm font-semibold flex gap-2 ${verdictUi.cls}`}>{verdictUi.icon}<span>{verdictUi.text}</span></div>
                )}
                <RulesPanel plan={p.plan} />
                <div className="ceramic-panel rounded-2xl p-5 space-y-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide text-[#9D3B27]">Attack from</div>
                    <div className="font-display text-xl font-extrabold">{(p.plan.entry || 'See the map').replace(/\s*\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\)/g, '')}</div>
                  </div>
                  <p className="text-sm text-[#1A1C30]">{p.plan.summary}</p>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide text-[#9D3B27]">Bring</div>
                    <ul className="text-sm">
                      {[...p.plan.army, ...p.plan.spells].map((u) => (
                        <li key={`${u.name}-${u.unit}`}>{u.count} × {u.name}{u.level ? ` (level ${u.level})` : ''}</li>
                      ))}
                    </ul>
                    {p.plan.siegeMachine && <div className="text-sm">Siege: {p.plan.siegeMachine}</div>}
                    {p.plan.clanCastleTroops && <div className="text-sm">Clan Castle: {p.plan.clanCastleTroops}</div>}
                  </div>
                  {p.plan.callouts.length > 0 && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-[#9D3B27]">Do this, in order</div>
                      <ol className="list-decimal ml-5 text-sm space-y-0.5">
                        {[...p.plan.callouts].sort((a, b) => a.t - b.t).map((c, i) => <li key={i}><span className="font-mono text-xs text-[#59473A]">{Math.round(c.t)}s</span> {c.say}</li>)}
                      </ol>
                    </div>
                  )}
                  {(p.plan.backupPlan || (p.plan.riskZones?.length ?? 0) > 0) && (
                    <div className="text-sm bg-[#F2B154]/15 border border-[#F2B154] rounded-lg p-2.5">
                      <b>Watch out:</b> {p.plan.riskZones?.map((r) => r.label).join('; ')} {p.plan.backupPlan ? `Backup: ${p.plan.backupPlan}` : ''}
                    </div>
                  )}
                </div>
                {p.onRate && <OutcomeWidget outcome={p.outcome} count={p.outcomesCount ?? 0} onRate={p.onRate} onExport={p.onExportOutcomes} />}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={p.onOpenLiveRaid} className="canyon-btn px-4 py-3 rounded-2xl bg-[#B4452E] text-white font-display font-bold text-sm flex items-center gap-2"><Radio className="w-4 h-4" /> Practice in Live Raid</button>
                  <button type="button" onClick={p.onOpenWarRoom} className="canyon-btn px-4 py-3 rounded-2xl bg-[#FFFBF4] border-2 border-[#D9C7AE] font-bold text-sm flex items-center gap-2"><Swords className="w-4 h-4" /> Full war room</button>
                  <button type="button" onClick={restart} className="px-4 py-3 rounded-2xl bg-[#FFFBF4] border-2 border-[#D9C7AE] font-bold text-sm flex items-center gap-2"><RefreshCw className="w-4 h-4" /> New base</button>
                </div>
              </div>
            </div>
          )}

          {!p.isRunning && !p.plan && (
            <div className="ceramic-panel rounded-2xl p-5 flex items-center justify-between gap-3">
              <span className="text-sm">No plan yet.</span>
              <button type="button" onClick={makePlan} className="canyon-btn px-4 py-2.5 rounded-xl bg-[#157370] text-white font-bold text-sm">Try again</button>
            </div>
          )}

          {/* The debate, in plain view */}
          {visibleMsgs.length > 0 && (
            <div className="ceramic-panel rounded-2xl p-5">
              <button type="button" onClick={() => setShowReasoning((s) => !s)} className="w-full flex items-center justify-between font-display font-bold text-left" aria-expanded={showReasoning || p.isRunning}>
                How the generals argued ({visibleMsgs.length} messages){voteTally(visibleMsgs)}
                <ChevronDown className={`w-5 h-5 transition-transform ${showReasoning || p.isRunning ? 'rotate-180' : ''}`} />
              </button>
              {(showReasoning || p.isRunning) && (
                <ul className="mt-3 space-y-2.5">
                  {visibleMsgs.map((m) => (
                    <li key={m.id} className="flex gap-2.5 items-start">
                      <AgentAvatar agentId={m.agentId} size={34} />
                      <div className="text-sm">
                        <div className="font-bold flex flex-wrap items-center gap-x-2">
                          <span>{AGENTS[m.agentId].name} <span className="font-normal text-xs text-[#59473A]">· {AGENTS[m.agentId].title}</span></span>
                          {m.round && <span className="text-xs font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#8B5E34]/15 text-[#6B4423]">{m.round}</span>}
                          {m.statusAfter === 'Objects' && <span className="text-xs font-bold text-[#B93829]">disagrees</span>}
                        </div>
                        <div>{m.text}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
      {p.onOpenAdvanced && (
        <p className="text-xs text-[#59473A] pt-2">
          Advanced tools:{' '}
          <button type="button" onClick={() => p.onOpenAdvanced?.('scout')} className="underline font-semibold">manual scouting</button>
          {' · '}
          <button type="button" onClick={() => p.onOpenAdvanced?.('warroom')} className="underline font-semibold">full War Room</button>
        </p>
      )}
    </div>
  );
};

/** Draws markers (and optionally the plan) over an image rendered with object-contain. */
const Overlay: React.FC<{ report: ScoutReport; plan?: AttackPlan }> = ({ report, plan }) => {
  const toPts = (arr?: Array<[number, number]>) => (arr ?? []).map(([x, y]) => `${x * 100},${y * 100}`).join(' ');
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div className="relative max-h-full max-w-full h-full" style={{ aspectRatio: `${report.imageWidth} / ${report.imageHeight}` }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
          {plan && (
            <>
              <polyline points={toPts(plan.paths.westFunnel)} fill="none" stroke="#F2B154" strokeWidth="0.9" strokeDasharray="2 1.5" />
              <polyline points={toPts(plan.paths.eastFunnel)} fill="none" stroke="#F2B154" strokeWidth="0.9" strokeDasharray="2 1.5" />
              <polyline points={toPts(plan.paths.main)} fill="none" stroke="#2BB3A9" strokeWidth="1.2" />
              {plan.spellDrops?.map((s, i) => <circle key={i} cx={s.x * 100} cy={s.y * 100} r="2.4" fill="#8B5CF6" fillOpacity="0.45" stroke="#8B5CF6" strokeWidth="0.5" />)}
              {plan.riskZones?.map((r, i) => <circle key={i} cx={r.x * 100} cy={r.y * 100} r={Math.min(18, Math.max(4, (Number(r.radius) || 0.08) * 100))} fill="#C8553D" fillOpacity="0.18" stroke="#C8553D" strokeDasharray="1.5 1" strokeWidth="0.4" />)}
            </>
          )}
        </svg>
        {report.markers.map((m, i) => (
          <span
            key={m.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#1A1C30]/90 text-white border-2 border-[#FFFBF4] text-xs font-bold flex items-center justify-center shadow"
            style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}
            title={String(m.type)}
          >
            {i + 1}
          </span>
        ))}
      </div>
    </div>
  );
};

const PlanLegend: React.FC = () => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#59473A]">
    <li><span className="inline-block w-4 h-0.5 bg-[#2BB3A9] align-middle mr-1" />Main army path</li>
    <li><span className="inline-block w-4 border-t-2 border-dashed border-[#F2B154] align-middle mr-1" />Funnel (clear the sides first)</li>
    <li><span className="inline-block w-3 h-3 rounded-full bg-[#8B5CF6]/50 align-middle mr-1" />Spell drop</li>
    <li><span className="inline-block w-3 h-3 rounded-full bg-[#B4452E]/30 border border-dashed border-[#C8553D] align-middle mr-1" />Risky area</li>
  </ul>
);
