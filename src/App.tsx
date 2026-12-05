import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, Sparkles, Monitor, Settings, Castle, Cloud, CloudOff, LogOut, Loader2, Check, Home, Crosshair, Swords, Radio, Hammer, BookOpen } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CanyonBackdrop } from './components/CanyonBackdrop';
import { useCloudSync } from './hooks/useCloudSync';
import { WarCampScreen } from './screens/WarCampScreen';
import { GuidedScreen } from './screens/GuidedScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
const ScoutingScreen = lazy(() => import('./screens/ScoutingScreen').then((m) => ({ default: m.ScoutingScreen })));
const ConfirmScoutScreen = lazy(() => import('./screens/ConfirmScoutScreen').then((m) => ({ default: m.ConfirmScoutScreen })));
const WarRoomScreen = lazy(() => import('./screens/WarRoomScreen').then((m) => ({ default: m.WarRoomScreen })));
const BlueprintReplayScreen = lazy(() => import('./screens/BlueprintReplayScreen').then((m) => ({ default: m.BlueprintReplayScreen })));
const LiveRaidScreen = lazy(() => import('./screens/LiveRaidScreen').then((m) => ({ default: m.LiveRaidScreen })));
const VillagePlannerScreen = lazy(() => import('./screens/VillagePlannerScreen').then((m) => ({ default: m.VillagePlannerScreen })));
const WarLibraryScreen = lazy(() => import('./screens/WarLibraryScreen').then((m) => ({ default: m.WarLibraryScreen })));
import { getDemo, shouldReplayDemo, availableDemos } from './data/demoPlayer';







import { VillageImportModal } from './components/VillageImportModal';
import { DemoDock } from './components/DemoDock';
import type {
  AgentId,
  AttackPlan,
  BaseMarker,
  CameraPreset,
  CouncilMessage,
  CouncilViewMode,
  KnowledgeEntry,
  PlayerData,
  ScoutReport,
  ScreenId,
  TableLayerState,
  TortoiseCheckResult,
  VillageCodeMap,
  VillageData,
  VillageScheduleItem,
  RulesReport,
  AttackGoal,
} from './types/warCouncil';
import {
  loadKnowledgeBase,
  loadPlayerData,
  loadVillageCodeMap,
  loadVillageData,
  saveKnowledgeBase,
  savePlayerData,
  saveVillageCodeMap,
  saveVillageData,
} from './utils/storage';
import { buildDemoBundle } from './utils/demoBaseRenderer';
import {
  buildDemoCouncilMessages,
  buildDemoVillageMessages,
  DEMO_SCENES,
} from './data/demoScenes';
import {
  fetchSemanticScores,
  retrieveKnowledgeForAgent,
  validateCitations,
} from './utils/retrieval';
import { runTortoiseAttackChecks } from './utils/tortoiseChecks';
import { syncOfficialPlayerApi, normalizeAttackPlanFromApi, runAttackCouncilStage, runCouncilAgent, streamAdkCouncil, type AgentTurn } from './utils/api';
import { warAudio } from './utils/audio';
import { buildContext, composeBaselinePlan, repairPlan } from './rules/engine';
import { loadOutcomes, makeOutcome, saveOutcomes, selectPlaybook, toJsonl, upsertOutcome, type Outcome } from './utils/playbook';
import { fileToCompressedDataUrl } from './utils/image';

const INITIAL_LAYERS: TableLayerState = {
  markers: true,
  domes: true,
  riskZones: true,
  paths: true,
  spells: true,
  grid: false,
  domeOpacity: 0.45,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('camp');

  // Persisted real user data
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeEntry[]>(() =>
    loadKnowledgeBase()
  );
  const [playerData, setPlayerData] = useState<PlayerData>(() => loadPlayerData());
  const [villageData, setVillageData] = useState<VillageData>(() => loadVillageData());
  const [codeMap, setCodeMap] = useState<VillageCodeMap>(() => loadVillageCodeMap());
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    if (!settingsOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest?.('[data-settings]')) setSettingsOpen(false);
    };
    window.addEventListener('keydown', close);
    window.addEventListener('pointerdown', close);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('pointerdown', close);
    };
  }, [settingsOpen]);
  const [outcomes, setOutcomes] = useState<Outcome[]>(() => loadOutcomes());
  useEffect(() => saveOutcomes(outcomes), [outcomes]);

  // Accessibility & Performance Preferences
  const [muted, setMuted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      : false
  );
  const [lowGraphics, setLowGraphics] = useState(false);

  // Shared Council Table State (preserved smoothly between Top View & 3D View)
  const [viewMode, setViewMode] = useState<CouncilViewMode>('top');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [layers, setLayers] = useState<TableLayerState>(INITIAL_LAYERS);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  // Real Attack Flow State
  const [scoutReport, setScoutReport] = useState<ScoutReport | null>(null);
  const [councilMessages, setCouncilMessages] = useState<CouncilMessage[]>([]);
  const [visibleMessageCount, setVisibleMessageCount] = useState<number>(0);
  const [activePlan, setActivePlan] = useState<AttackPlan | null>(null);
  const [previousPlan, setPreviousPlan] = useState<AttackPlan | null>(null);
  const [tortoiseAttackResult, setTortoiseAttackResult] =
    useState<TortoiseCheckResult | null>(null);
  const [isRunningCouncil, setIsRunningCouncil] = useState(false);
  const [councilError, setCouncilError] = useState<string | null>(null);
  const [councilProgress, setCouncilProgress] = useState<string>('');
  const [showSandstorm, setShowSandstorm] = useState(false);
  const [showApprovalBurst, setShowApprovalBurst] = useState(false);

  // Real Village Flow State
  const [villageSchedule, setVillageSchedule] = useState<VillageScheduleItem[]>([]);
  const [villageMessages, setVillageMessages] = useState<CouncilMessage[]>([]);

  // Modals & Deep-link citations
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);

  // FULL DEMO MODE STATE (strictly isolated from real user data)
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoSceneIndex, setDemoSceneIndex] = useState(0);
  const [demoAutoPlay, setDemoAutoPlay] = useState(true);
  const [demoSpeed, setDemoSpeed] = useState(1);
  const demoTimerRef = useRef<number | null>(null);

  const [demoMarkerOverride, setDemoMarkerOverride] = useState<BaseMarker[] | null>(null);

  const demoBundle = useMemo(() => buildDemoBundle(), []);
  const demoCouncilMessages = useMemo(() => buildDemoCouncilMessages(), []);

  // Account + server sync (optional; app stays fully local when signed out)
  const [authOpen, setAuthOpen] = useState(false);
  const sync = useCloudSync(
    [
      { kind: 'knowledge', value: knowledgeBase, set: setKnowledgeBase, accept: (v) => Array.isArray(v) },
      { kind: 'player', value: playerData, set: setPlayerData, accept: (v: any) => Array.isArray(v?.troops) && Array.isArray(v?.heroes) },
      { kind: 'village', value: villageData, set: setVillageData, accept: (v: any) => v && typeof v === 'object' },
      { kind: 'outcomes', value: outcomes, set: setOutcomes, accept: (v: unknown) => Array.isArray(v) },
      { kind: 'codemap', value: codeMap, set: setCodeMap, accept: (v: any) => v && typeof v === 'object' && v.troops },
    ],
    isDemoMode ? null : activePlan
  );

  // Persist real user data changes to localStorage
  useEffect(() => {
    saveKnowledgeBase(knowledgeBase);
  }, [knowledgeBase]);

  useEffect(() => {
    savePlayerData(playerData);
  }, [playerData]);

  useEffect(() => {
    saveVillageData(villageData);
  }, [villageData]);

  useEffect(() => {
    saveVillageCodeMap(codeMap);
  }, [codeMap]);

  // Apply mute state to audio engine
  useEffect(() => {
    warAudio.setMuted(muted);
  }, [muted]);

  // One-by-one message reveal cadence in Real War Room mode
  useEffect(() => {
    if (isDemoMode) return;
    if (visibleMessageCount >= councilMessages.length) return;
    const delay = reducedMotion ? 150 : 1200;
    const t = window.setTimeout(() => {
      warAudio.playMessage();
      setVisibleMessageCount((c) => Math.min(councilMessages.length, c + 1));
    }, delay);
    return () => window.clearTimeout(t);
  }, [isDemoMode, visibleMessageCount, councilMessages.length, reducedMotion]);

  // Active Demo Scene derived data
  const currentDemoScene = isDemoMode ? DEMO_SCENES[demoSceneIndex] : null;

  const activeScoutReport = useMemo<ScoutReport | null>(() => {
    if (!isDemoMode || !currentDemoScene) return scoutReport;
    const base = demoBundle.createDemoScoutReport(Boolean(currentDemoScene.withScoutError));
    return demoMarkerOverride ? { ...base, markers: demoMarkerOverride } : base;
  }, [isDemoMode, currentDemoScene, scoutReport, demoBundle, demoMarkerOverride]);

  const activeKnowledgeBase = useMemo<KnowledgeEntry[]>(() => {
    if (isDemoMode) return demoBundle.knowledgeBase;
    return knowledgeBase;
  }, [isDemoMode, demoBundle, knowledgeBase]);

  const activePlayerData = isDemoMode ? demoBundle.player : playerData;
  const activeVillageData = isDemoMode ? demoBundle.village : villageData;

  const effectiveAttackPlan = useMemo<AttackPlan | null>(() => {
    if (!isDemoMode || !currentDemoScene) return activePlan;
    if (currentDemoScene.planKind === 'rejected') return demoBundle.rejectedPlan;
    if (currentDemoScene.planKind === 'revisedWithError') return demoBundle.revisedWithErrorPlan;
    if (currentDemoScene.planKind === 'approved') return demoBundle.approvedPlan;
    return null;
  }, [isDemoMode, currentDemoScene, activePlan, demoBundle]);

  const effectivePreviousPlan = useMemo<AttackPlan | null>(() => {
    if (!isDemoMode || !currentDemoScene) return previousPlan;
    if (currentDemoScene.previousPlanKind === 'rejected') return demoBundle.rejectedPlan;
    return null;
  }, [isDemoMode, currentDemoScene, previousPlan, demoBundle]);

  // Real deterministic Tortoise code checks run LIVE in Demo Mode too!
  const effectiveTortoiseAttackResult = useMemo<TortoiseCheckResult | null>(() => {
    if (!isDemoMode || !currentDemoScene) return tortoiseAttackResult;
    if (!effectiveAttackPlan) return null;
    // In Scene 9 we also verify that revisedWithError genuinely fails code check before approving
    if (currentDemoScene.id === 9) {
      const errCheck = runTortoiseAttackChecks({
        plan: demoBundle.revisedWithErrorPlan,
        player: demoBundle.player,
        knowledgeBase: demoBundle.knowledgeBase,
        village: demoBundle.village,
        isDemoMode: true,
      });
      const okCheck = runTortoiseAttackChecks({
        plan: demoBundle.approvedPlan,
        player: demoBundle.player,
        knowledgeBase: demoBundle.knowledgeBase,
        village: demoBundle.village,
        isDemoMode: true,
      });
      // Prepend the caught mismatch note for full transparency
      const caughtCheck = errCheck.checks.find((c) => c.severity === 'fail');
      return {
        ...okCheck,
        checks: [
          ...(caughtCheck
            ? [
                {
                  id: 'chk-demo-caught',
                  label: 'Caught & Fixed Before Approval',
                  passed: true,
                  severity: 'pass' as const,
                  detail: `Initial revision blocked (${caughtCheck.detail}) → Corrected to Dragon L7.`,
                },
              ]
            : []),
          ...okCheck.checks,
        ],
      };
    }
    return runTortoiseAttackChecks({
      plan: effectiveAttackPlan,
      player: demoBundle.player,
      knowledgeBase: demoBundle.knowledgeBase,
      village: demoBundle.village,
      isDemoMode: true,
    });
  }, [isDemoMode, currentDemoScene, effectiveAttackPlan, tortoiseAttackResult, demoBundle]);

  const effectiveVillageSchedule = useMemo<VillageScheduleItem[]>(() => {
    if (!isDemoMode || !currentDemoScene) return villageSchedule;
    return currentDemoScene.villageScheduleKind === 'unsafe'
      ? demoBundle.unsafeSchedule
      : demoBundle.approvedSchedule;
  }, [isDemoMode, currentDemoScene, villageSchedule, demoBundle]);

  const effectiveVillageMessages = useMemo<CouncilMessage[]>(() => {
    if (!isDemoMode || !currentDemoScene) return villageMessages;
    return buildDemoVillageMessages(currentDemoScene.villageScheduleKind === 'approved');
  }, [isDemoMode, currentDemoScene, villageMessages]);

  // Apply scene side-effects when Demo Scene changes
  const applyDemoScene = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(DEMO_SCENES.length - 1, idx));
    const scene = DEMO_SCENES[clamped];
    warAudio.stopSpeech();
    setDemoMarkerOverride(null);
    setDemoSceneIndex(clamped);
    setScreen(scene.screen);
    if (scene.viewMode) setViewMode(scene.viewMode);
    if (scene.cameraPreset) setCameraPreset(scene.cameraPreset);
    setHighlightedEntryId(scene.highlightEntryId ?? null);
    if (scene.showSandstorm) warAudio.playReject();
    if (scene.showApprovalBurst) warAudio.playApprove();
    if (scene.voiceLine) {
      warAudio.speak(scene.voiceLine);
    }
  }, []);

  // Auto-Play timer for Full Demo Mode (deterministic, zero overlapping timers)
  useEffect(() => {
    if (demoTimerRef.current) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (!isDemoMode || !demoAutoPlay) return;
    if (demoSceneIndex >= DEMO_SCENES.length - 1) return;

    const scene = DEMO_SCENES[demoSceneIndex];
    const ms = Math.max(2500, Math.round((scene.durationSec * 1000) / demoSpeed));
    demoTimerRef.current = window.setTimeout(() => {
      applyDemoScene(demoSceneIndex + 1);
    }, ms);

    return () => {
      if (demoTimerRef.current) {
        window.clearTimeout(demoTimerRef.current);
        demoTimerRef.current = null;
      }
    };
  }, [isDemoMode, demoAutoPlay, demoSceneIndex, demoSpeed, applyDemoScene]);

  const handleStartDemo = () => {
    warAudio.stopSpeech();
    setIsDemoMode(true);
    setDemoAutoPlay(true);
    setDemoSpeed(1);
    applyDemoScene(0);
  };

  const handleRestartDemo = () => {
    warAudio.stopSpeech();
    setDemoAutoPlay(true);
    applyDemoScene(0);
  };

  const handleExitDemo = (targetScreen: ScreenId = 'camp') => {
    warAudio.stopSpeech();
    if (demoTimerRef.current) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setIsDemoMode(false);
    setHighlightedEntryId(null);
    setScreen(targetScreen);
  };

  // Real Attack Council Orchestrator (batched specialists -> Jackal -> Porcupine -> revision -> Tortoise -> Falcon)
  const realPlayerData = playerData;
  const realScoutReport = scoutReport;
  const handleRunRealAttackCouncil = async (opts?: { player?: PlayerData; report?: ScoutReport }) => {
    // Guided mode (and the live demo base) pass their own report/player so nothing stale is read.
    const playerData = opts?.player ?? realPlayerData;
    const scoutReport = opts?.report ?? realScoutReport;
    if (!scoutReport || isDemoMode) return;
    setIsRunningCouncil(true);
    setCouncilError(null);
    setCouncilMessages([]);
    setVisibleMessageCount(0);
    setShowSandstorm(false);
    setShowApprovalBurst(false);

    // The rule engine can build a complete, checked plan by itself (no AI calls).
    const publishRulesOnlyPlan = (label: string, text: string, reason: string, status: 'Agrees' | 'Objects') => {
      const ctx = buildContext(playerData, scoutReport.markers, goal);
      let p = normalizeAttackPlanFromApi(composeBaselinePlan(ctx), `plan-rules-${Date.now()}`, label);
      const side = p.entry.toLowerCase();
      p.callouts = [
        { t: 0, say: `Send the tanks in first from the ${side}.` },
        { t: 10, say: 'Wall Breakers open the wall behind the tanks.' },
        { t: 18, say: 'Ranged troops follow and clean up.' },
        { t: 40, say: 'Use your spells on the main push.' },
      ];
      p = repairPlan(p, ctx);
      const tc = runTortoiseAttackChecks({ plan: p, player: playerData, knowledgeBase, village: villageData, isDemoMode: false });
      setActivePlan(p);
      setTortoiseAttackResult(tc);
      setCouncilMessages([
        {
          id: `msg-rules-only-${Date.now()}`,
          agentId: 'tortoise',
          stage: 'verdict',
          text,
          reasoningSummary: reason,
          contribution: 'Rule-based plan: valid and rule-checked, but not debated by the generals.',
          citations: [],
          statusAfter: status,
          timestamp: new Date().toISOString(),
        },
      ]);
      setVisibleMessageCount(1);
      setCouncilError(null);
    };

    try {
      if (debateMode === 'rules') {
        setCouncilProgress('The rule engine is building your plan...');
        publishRulesOnlyPlan('Rule-based plan', 'Rules-only mode: this plan was built by the rule engine, with no AI debate.', 'You chose Rules only.', 'Agrees');
        return;
      }
      const markerQuery = scoutReport.markers.map((m) => m.type).join(' ');
      const unitLevels = [
        ...playerData.troops.filter((t) => t.unlocked),
        ...playerData.spells.filter((s) => s.unlocked),
      ].map((u) => ({ name: u.name, level: u.level }));

      const semanticScores = await fetchSemanticScores(
        `${markerQuery} funnel spell hero capacity`,
        knowledgeBase,
        false
      );

      const kbByAgent = {
        fox: retrieveKnowledgeForAgent({
          agentId: 'fox',
          query: `${markerQuery} funnel pathing drift`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        owl: retrieveKnowledgeForAgent({
          agentId: 'owl',
          query: `${markerQuery} spell siege rage freeze`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        lion: retrieveKnowledgeForAgent({
          agentId: 'lion',
          query: 'hero queen king warden equipment pet',
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        jackal: retrieveKnowledgeForAgent({
          agentId: 'jackal',
          query: `${markerQuery} strategy army plan`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          unitLevels,
          isDemoMode: false,
          semanticScores,
        }),
        porcupine: retrieveKnowledgeForAgent({
          agentId: 'porcupine',
          query: `${markerQuery} trap counter mistake funnel`,
          entries: knowledgeBase,
          townHall: playerData.townHall,
          isDemoMode: false,
          semanticScores,
        }),
        falcon: retrieveKnowledgeForAgent({
          agentId: 'falcon',
          query: 'callout emergency funnel hero drift',
          entries: knowledgeBase,
          townHall: playerData.townHall,
          isDemoMode: false,
          semanticScores,
        }),
      };

      const allProvidedKb = Object.values(kbByAgent).flat();

      // ---- PRIMARY: Google ADK council (server-side agents: Parallel -> Sequential -> Loop) ----
      let plan!: AttackPlan;
      const stream: CouncilMessage[] = [];
      let tCheck!: TortoiseCheckResult;
      let falconMsg = 'Timed callouts and emergency backups are armed for Live Raid.';
      let falconWhy = '';
      let adkDone = false;

      if (!new URLSearchParams(window.location.search).has('legacy')) {
        try {
          const GENERALS = ['hawk', 'fox', 'owl', 'lion', 'jackal', 'porcupine', 'tortoise', 'falcon'];
          const adkScout = {
            markers: scoutReport.markers,
            weakSides: scoutReport.weakSides,
            unclearAreas: scoutReport.unclearAreas,
          };
          let lastRiskZones: Array<{ x: number; y: number; radius: number; label: string }> = [];
          let accused: AgentId = 'fox';
          let revisions = 0;
          let rejectedOnce = false;
          let lastRejectReason = '';
          let planRaw: Record<string, unknown> = {};
          let falconData: Record<string, any> = {};
          let serverRules: Record<string, any> | null = null;
          let adkReplies = 0;
          const push = (agentId: AgentId, stage: CouncilMessage['stage'], d: Record<string, any>, contribution?: string, round?: string) => {
            const cites = validateCitations(Array.isArray(d.citations) ? d.citations : [], allProvidedKb);
            stream.push({
              id: `msg-adk-${agentId}-${stream.length}-${Date.now()}`,
              agentId,
              stage,
              round,
              text: String(d.text || ''),
              reasoningSummary: String(d.reasoningSummary || ''),
              contribution: String(contribution ?? d.contribution ?? ''),
              citations: cites.valid,
              rejectedCitations: cites.rejected,
              statusAfter: /object|disagree|reject/i.test(String(d.stance || d.decision || '')) ? 'Objects' : 'Agrees',
              focusMarkerId: scoutReport.markers[stream.length % Math.max(1, scoutReport.markers.length)]?.id,
              timestamp: new Date().toISOString(),
            });
            setCouncilMessages([...stream]);
          };

          setCouncilProgress('The council is convening...');
          await streamAdkCouncil(
            {
              scoutReport: adkScout,
              playerData,
              knowledgeBase: knowledgeBase.filter((e) => !e.demoOnly),
              village: villageData,
              knowledgeByAgent: kbByAgent,
              deep: debateMode === 'deep',
              goal,
              playbook: selectPlaybook(outcomes, typeof playerData.townHall === 'number' ? playerData.townHall : null, buildContext(playerData, scoutReport.markers, goal).analysis, goal),
            },
            (e) => {
              if (e.type === 'progress') setCouncilProgress(String(e.text));
              else if (e.type === 'agent') {
                adkReplies += 1;
                const author = String(e.author);
                const id = author.split('_')[0];
                const d = e.data ?? {};
                if (author.endsWith('_propose') && GENERALS.includes(id)) push(id as AgentId, 'specialists', d, undefined, 'Opening position');
                else if (author.endsWith('_rebut') && GENERALS.includes(id))
                  push(id as AgentId, /object|hold|disagree/i.test(String(d.stance)) ? 'disagreement' : 'specialists', d, undefined, 'Reply to objections');
                else if (author.endsWith('_vote') && GENERALS.includes(id))
                  push(id as AgentId, /object/i.test(String(d.stance)) ? 'disagreement' : 'specialists', d, undefined, 'Vote on the plan');
                else if (author.endsWith('_respond') && GENERALS.includes(id))
                  push(id as AgentId, /object|disagree/i.test(String(d.stance)) ? 'disagreement' : 'specialists', d, undefined, 'Objections');
                else if (author === 'jackal_plan') push('jackal', 'plan', d, undefined, 'Jackal\'s plan');
                else if (author === 'porcupine') {
                  const rejected = String(d.decision || '').toUpperCase() === 'REJECT';
                  lastRiskZones = Array.isArray(d.riskZones) ? d.riskZones : [];
                  if (rejected) {
                    lastRejectReason = (d.reasons ?? []).join(' ');
                    accused = (GENERALS.includes(String(d.responsibleAgent)) ? d.responsibleAgent : 'fox') as AgentId;
                    if (!rejectedOnce) {
                      rejectedOnce = true;
                      setShowSandstorm(true);
                      warAudio.playReject();
                      window.setTimeout(() => setShowSandstorm(false), 1600);
                    }
                  }
                  push('porcupine', 'critique', d, rejected ? `Rejected plan: ${lastRejectReason}` : 'Approved funnel and risk profile.', 'Critic');
                } else if (author === 'defender') push(accused, 'disagreement', d, undefined, 'Answer to the Critic');
                else if (author === 'jackal_revise') {
                  revisions += 1;
                  push('jackal', 'revision', d, `Delivered revision ${revisions}.`, `Revision ${revisions}`);
                } else if (author === 'falcon') falconData = d;
              } else if (e.type === 'done') {
                planRaw = e.plan ?? {};
                falconData = e.falcon ?? falconData;
                serverRules = e.rules ?? null;
              }
            }
          );

          if (adkReplies === 0) throw new Error('The council returned no answers.');
          plan = normalizeAttackPlanFromApi(
            planRaw,
            `plan-v${revisions + 1}-${Date.now()}`,
            revisions > 0 ? 'Revised Battle Plan' : 'Final Battle Plan'
          );
          plan.riskZones = lastRiskZones;
          if (rejectedOnce) plan.criticReason = lastRejectReason;
          plan.callouts = Array.isArray(falconData.callouts) ? falconData.callouts : [];
          if (falconData.emergencies) {
            const em = falconData.emergencies;
            plan.emergencies = {
              'Funnel Failed': em.funnelFailed || plan.emergencies['Funnel Failed'],
              'Hero in Danger': em.heroInDanger || plan.emergencies['Hero in Danger'],
              'Troops Drifting': em.troopsDrifting || plan.emergencies['Troops Drifting'],
              'Time Running Low': em.timeRunningLow || plan.emergencies['Time Running Low'],
            };
          }
          (plan as any)._serverRules = serverRules;
          falconMsg = String(falconData.text || falconMsg);
          falconWhy = String(falconData.reasoningSummary || '');
          adkDone = true;
        } catch (adkErr) {
          // ADK path failed: fall back to the direct-API council below (nothing is faked).
          console.warn('ADK council failed, falling back:', adkErr);
          stream.length = 0;
          setCouncilMessages([]);
        }
      }

      if (!adkDone) {
      // Stage 1: REAL DEBATE. Each general is a separate, independent model call.
      const scoutPayload = {
        markers: scoutReport.markers,
        weakSides: scoutReport.weakSides,
        unclearAreas: scoutReport.unclearAreas,
      };
      const debaters = ['fox', 'owl', 'lion'] as const;
      const toMessage = (
        t: AgentTurn,
        stage: CouncilMessage['stage'],
        idx: number
      ): CouncilMessage => ({
        id: `msg-${t.agentId}-${t.task}-${Date.now()}-${idx}`,
        agentId: t.agentId as AgentId,
        stage,
        text: String(t.text || ''),
        reasoningSummary: String(t.reasoningSummary || ''),
        contribution: String(t.contribution || ''),
        citations: validateCitations(Array.isArray(t.citations) ? t.citations : [], allProvidedKb).valid,
        rejectedCitations: validateCitations(Array.isArray(t.citations) ? t.citations : [], allProvidedKb).rejected,
        statusAfter: /object|disagree/i.test(t.stance) ? 'Objects' : 'Agrees',
        focusMarkerId: scoutReport.markers[idx % Math.max(1, scoutReport.markers.length)]?.id,
        timestamp: new Date().toISOString(),
      });
      const failMessage = (agentId: AgentId, why: string, idx: number): CouncilMessage => ({
        id: `msg-${agentId}-fail-${Date.now()}-${idx}`,
        agentId,
        stage: 'specialists',
        text: 'I could not reach the model this round, so I sit this one out.',
        reasoningSummary: why,
        contribution: 'No contribution (call failed; nothing was invented).',
        citations: [],
        statusAfter: 'Objects',
        timestamp: new Date().toISOString(),
      });

      // Round 1: independent proposals, in parallel; nobody sees anyone else.
      setCouncilProgress('Round 1: Fox, Owl and Lion each form their own plan...');
      const round1 = await Promise.allSettled(
        debaters.map((id) =>
          runCouncilAgent({
            agentId: id,
            task: 'propose',
            scoutReport: scoutPayload,
            playerData,
            knowledge: kbByAgent[id],
          })
        )
      );
      const proposals: Record<string, string> = {};
      round1.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          proposals[debaters[i]] = r.value.proposal;
          stream.push(toMessage(r.value, 'specialists', i));
        } else {
          stream.push(failMessage(debaters[i], String(r.reason?.message ?? r.reason), i));
        }
      });
      setCouncilMessages([...stream]);
      if (Object.keys(proposals).length === 0) {
        throw new Error('No general could respond. Check the Gemini key/quota and retry; nothing was faked.');
      }

      // Round 2: each general reads the OTHER generals' proposals and objects or agrees.
      setCouncilProgress('Round 2: the generals read each other\u2019s plans and argue...');
      const round2 = await Promise.allSettled(
        debaters
          .filter((id) => proposals[id])
          .map((id) =>
            runCouncilAgent({
              agentId: id,
              task: 'respond',
              scoutReport: scoutPayload,
              playerData,
              knowledge: kbByAgent[id],
              proposals: Object.fromEntries(Object.entries(proposals).filter(([k]) => k !== id)),
            })
          )
      );
      const rebuttals: Array<{ agentId: string; stance: string; text: string; reasoning: string }> = [];
      round2.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          rebuttals.push({
            agentId: r.value.agentId,
            stance: r.value.stance,
            text: r.value.text,
            reasoning: r.value.reasoningSummary,
          });
          stream.push(toMessage(r.value, /object|disagree/i.test(r.value.stance) ? 'disagreement' : 'specialists', i + 3));
        }
      });

      setCouncilMessages([...stream]);

      // Jackal reads the whole debate and commits to ONE plan.
      setCouncilProgress('Jackal weighs the debate and commits to one plan...');
      const stage1 = await runAttackCouncilStage({
        stage: 'specialists_and_plan',
        scoutReport: scoutPayload,
        playerData,
        knowledgeByAgent: kbByAgent,
        debate: { proposals, rebuttals },
      });

      plan = normalizeAttackPlanFromApi(
        stage1.plan ?? {},
        `plan-v1-${Date.now()}`,
        'Initial Combined Plan'
      );

      (stage1.messages ?? []).slice(0, 1).forEach((m: Record<string, unknown>, idx: number) => {
        const { valid, rejected } = validateCitations(
          Array.isArray(m.citations) ? (m.citations as string[]) : [],
          allProvidedKb
        );
        stream.push({
          id: `msg-jackal-plan-${Date.now()}-${idx}`,
          agentId: 'jackal',
          stage: 'plan',
          text: String(m.text || ''),
          reasoningSummary: String(m.reasoningSummary || ''),
          contribution: String(m.contribution || 'Combined the debate into one plan.'),
          citations: valid,
          rejectedCitations: rejected,
          statusAfter: 'Agrees',
          timestamp: new Date().toISOString(),
        });
      });

      // Stage 2-3: Critic <-> Jackal loop (at most 2 revisions). Porcupine re-reviews every revision.
      const askPorcupine = (p: AttackPlan) =>
        runAttackCouncilStage({
          stage: 'porcupine_critique',
          scoutReport: { markers: scoutReport.markers },
          playerData,
          previousPlan: p,
          knowledgeByAgent: { porcupine: kbByAgent.porcupine },
        });

      tCheck = runTortoiseAttackChecks({
        plan,
        player: playerData,
        knowledgeBase,
        village: villageData,
        isDemoMode: false,
      });
      let revisions = 0;
      let everRejected = false;

      for (;;) {
        setCouncilProgress(
          revisions === 0 ? 'Porcupine tears into the plan...' : `Porcupine re-reviews revision ${revisions}...`
        );
        const critique = await askPorcupine(plan);
        const { valid: porcCitations } = validateCitations(
          Array.isArray(critique.citations) ? critique.citations : [],
          kbByAgent.porcupine
        );
        const rejectedByPorcupine = String(critique.decision || '').toUpperCase() === 'REJECT';
        plan.riskZones = Array.isArray(critique.riskZones) ? critique.riskZones : [];
        if (rejectedByPorcupine) {
          everRejected = true;
          plan.criticReason = (critique.reasons ?? []).join(' ');
          setPreviousPlan(plan);
          setShowSandstorm(true);
          warAudio.playReject();
          window.setTimeout(() => setShowSandstorm(false), 1600);
        }

        stream.push({
          id: `msg-porcupine-${revisions}-${Date.now()}`,
          agentId: 'porcupine',
          stage: 'critique',
          text: String(critique.text || 'Reviewed plan for trap risks and drift.'),
          reasoningSummary: String(critique.reasoningSummary || ''),
          contribution: rejectedByPorcupine
            ? `Rejected plan: ${plan.criticReason}`
            : 'Approved funnel and risk profile.',
          citations: porcCitations,
          statusAfter: rejectedByPorcupine ? 'Objects' : 'Agrees',
          focusMarkerId: scoutReport.markers[0]?.id,
          timestamp: new Date().toISOString(),
        });
        setCouncilMessages([...stream]);

        tCheck = runTortoiseAttackChecks({
          plan,
          player: playerData,
          knowledgeBase,
          village: villageData,
          isDemoMode: false,
        });

        // Done when the Critic is satisfied and the code checks pass, or revisions run out.
        if ((!rejectedByPorcupine && tCheck.verdict === 'APPROVED') || revisions >= 2) break;

        // The accused general answers the Critic (concede or defend) BEFORE Jackal revises.
        let defenseNote = '';
        const accused = String(critique.responsibleAgent || '').toLowerCase();
        if (rejectedByPorcupine && (debaters as readonly string[]).includes(accused)) {
          try {
            setCouncilProgress(`${accused[0].toUpperCase()}${accused.slice(1)} answers the Critic...`);
            const d = await runCouncilAgent({
              agentId: accused,
              task: 'defend',
              scoutReport: scoutPayload,
              playerData,
              knowledge: kbByAgent[accused as 'fox' | 'owl' | 'lion'],
              critique: { reasons: critique.reasons, text: critique.text },
              transcript: { plan: plan.summary },
            });
            stream.push(toMessage(d, 'disagreement', 9 + revisions));
            defenseNote = ` ${accused.toUpperCase()} replied: ${d.text} (${d.proposal})`;
          } catch {
            /* the revision still proceeds without the reply */
          }
        }

        setCouncilProgress('Jackal revises the plan...');
        const rev = await runAttackCouncilStage({
          stage: 'revise_and_callouts',
          reviseOnly: true,
          scoutReport: { markers: scoutReport.markers },
          playerData,
          previousPlan: plan,
          critiqueReason: rejectedByPorcupine ? `${plan.criticReason}${defenseNote}` : '',
          tortoiseFeedback: tCheck.verdict !== 'APPROVED' ? tCheck.summary : '',
          knowledgeByAgent: { jackal: kbByAgent.jackal },
        });
        revisions += 1;
        const revised = normalizeAttackPlanFromApi(
          rev.revisedPlan ?? plan,
          `plan-v${revisions + 1}-${Date.now()}`,
          'Revised Battle Plan'
        );
        revised.riskZones = plan.riskZones;
        plan = revised;
        stream.push({
          id: `msg-rev-${revisions}-${Date.now()}`,
          agentId: 'jackal',
          stage: 'revision',
          text: String(rev.jackalMessage || 'Revised the plan to answer the Critic.'),
          reasoningSummary: String(rev.jackalReasoning || ''),
          contribution: `Delivered revision ${revisions}.`,
          citations: validateCitations(rev.citations ?? [], allProvidedKb).valid,
          statusAfter: 'Agrees',
          timestamp: new Date().toISOString(),
        });
        setCouncilMessages([...stream]);
      }
      if (!everRejected) plan.label = 'Final Battle Plan';

      // FALCON: a separate agent that only reads the final plan and prepares the raid script.
      setCouncilProgress('Falcon prepares the live raid callouts...');
      try {
        const f = await runAttackCouncilStage({
          stage: 'falcon_callouts',
          scoutReport: { markers: scoutReport.markers },
          playerData,
          previousPlan: plan,
          knowledgeByAgent: { falcon: kbByAgent.falcon },
        });
        plan.callouts = Array.isArray(f.callouts) ? f.callouts : [];
        if (f.emergencies) {
          plan.emergencies = {
            'Funnel Failed': f.emergencies.funnelFailed || plan.emergencies['Funnel Failed'],
            'Hero in Danger': f.emergencies.heroInDanger || plan.emergencies['Hero in Danger'],
            'Troops Drifting': f.emergencies.troopsDrifting || plan.emergencies['Troops Drifting'],
            'Time Running Low': f.emergencies.timeRunningLow || plan.emergencies['Time Running Low'],
          };
        }
        falconMsg = String(f.falconMessage || falconMsg);
        falconWhy = String(f.reasoningSummary || '');
      } catch (e) {
        falconMsg = 'I could not prepare callouts this time; use the plan steps and retry.';
        falconWhy = e instanceof Error ? e.message : 'Falcon call failed.';
      }

      }

      // Rule engine: check the plan against the game rules and correct anything that breaks them.
      const serverRules = (plan as any)._serverRules as RulesReport | null | undefined;
      delete (plan as any)._serverRules;
      plan = repairPlan(plan, buildContext(playerData, scoutReport.markers, goal));
      if (serverRules && plan.rules) {
        // Keep what the server-side engine corrected before Falcon wrote the callouts.
        plan.rules = { ...plan.rules, fixes: [...serverRules.fixes, ...plan.rules.fixes], rawFailed: serverRules.rawFailed, rawTotal: serverRules.rawTotal };
      }

      // Final Deterministic Tortoise Verification (cannot override failed checks)
      tCheck = runTortoiseAttackChecks({
        plan,
        player: playerData,
        knowledgeBase,
        village: villageData,
        isDemoMode: false,
      });

      stream.push({
        id: `msg-tortoise-${Date.now()}`,
        agentId: 'tortoise',
        stage: 'verdict',
        text: `${tCheck.verdict}: ${tCheck.summary}`,
        reasoningSummary: tCheck.checks.map((c) => `${c.label}: ${c.detail}`).join(' '),
        contribution: `Final deterministic verdict: ${tCheck.verdict}`,
        citations: tCheck.checks
          .map((c) => c.sourceEntryId)
          .filter((x): x is string => Boolean(x)),
        statusAfter: tCheck.verdict === 'NOT APPROVED' ? 'Objects' : 'Agrees',
        timestamp: new Date().toISOString(),
      });

      stream.push({
        id: `msg-falcon-${Date.now()}`,
        agentId: 'falcon',
        stage: 'callouts',
        text: falconMsg,
        reasoningSummary:
          falconWhy || `Prepared ${plan.callouts.length} timed raid callouts and 4 instant emergency responses.`,
        contribution: 'Armed Blueprint Replay and Live Raid voice script.',
        citations: [],
        statusAfter: 'Agrees',
        timestamp: new Date().toISOString(),
      });

      setActivePlan(plan);
      setTortoiseAttackResult(tCheck);
      setCouncilMessages(stream);
      if (guidedMode === 'demo' && new URLSearchParams(window.location.search).has('record')) {
        fetch('/api/dev/record-demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ demoId, report: { ...scoutReport, imageDataUrl: demo.imageUrl }, plan, tortoise: tCheck, messages: stream }),
        }).catch(() => {});
      }
      setVisibleMessageCount((c) => Math.max(1, c));

      if (tCheck.verdict === 'APPROVED') {
        setShowApprovalBurst(true);
        warAudio.playApprove();
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'unknown error';
      // Safety net: if the AI council cannot run at all, the rule engine still produces a valid plan.
      try {
        publishRulesOnlyPlan('Rule-based plan (AI unavailable)', 'The AI generals could not be reached, so this plan was built by the rule engine alone.', `Reason: ${reason.slice(0, 220)}`, 'Objects');
      } catch {
        warAudio.playReject();
        setCouncilError(reason);
      }
    } finally {
      setIsRunningCouncil(false);
      setCouncilProgress('');
    }
  };

  const [guidedMode, setGuidedMode] = useState<'my' | 'demo'>('my');
  const [demoId, setDemoId] = useState<string>(() => {
    const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('demo') : null;
    return getDemo(q).id;
  });
  const demo = getDemo(demoId);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [debateMode, setDebateMode] = useState<'rules' | 'quick' | 'deep'>('deep');
  const [aiAvailable, setAiAvailable] = useState(true);
  // If the server has no Gemini key, start in Rules only mode (the plan still works).
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => {
        if (h && h.hasGeminiKey === false) {
          setAiAvailable(false);
          setDebateMode('rules');
        }
      })
      .catch(() => {});
  }, []);
  const [goal, setGoalState] = useState<AttackGoal>(() => {
    try {
      const g = window.localStorage.getItem('warcouncil_goal_v1');
      return g === 'loot' || g === 'war' ? g : 'trophies';
    } catch {
      return 'trophies';
    }
  });
  const setGoal = (g: AttackGoal) => {
    setGoalState(g);
    try {
      window.localStorage.setItem('warcouncil_goal_v1', g);
    } catch {
      /* blocked storage */
    }
  };
  const [musicOn, setMusicOn] = useState(false);
  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    warAudio.setMusicEnabled(next);
  };
  const handleHomeImage = async (file: File) => {
    try {
      setPendingImage(await fileToCompressedDataUrl(file));
      openGuided('my');
    } catch {
      /* unreadable image: stay on Home */
    }
  };

  // Replays the stored run for the demo photo, with the same pacing as a live council.
  const playDemoRecording = async () => {
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    const label: Record<string, string> = {
      specialists: 'Round 1: Fox, Owl and Lion each form their own plan...',
      disagreement: 'Round 2: the generals read each other\u2019s plans and argue...',
      plan: 'Jackal weighs the debate and commits to one plan...',
      critique: 'Porcupine tears into the plan...',
      revision: 'Jackal revises the plan...',
      verdict: 'Tortoise runs the rules check...',
      callouts: 'Falcon prepares the live raid callouts...',
    };
    setIsRunningCouncil(true);
    setCouncilError(null);
    setActivePlan(null);
    setTortoiseAttackResult(null);
    setCouncilMessages([]);
    setVisibleMessageCount(0);
    const msgs = demo.recording.messages;
    let rejected = false;
    for (let i = 0; i < msgs.length; i++) {
      setCouncilProgress(label[msgs[i].stage] ?? 'The council is debating...');
      await wait(reducedMotion ? 200 : 1500);
      setCouncilMessages(msgs.slice(0, i + 1));
      setVisibleMessageCount(i + 1);
      warAudio.playMessage();
      if (!rejected && msgs[i].agentId === 'porcupine' && msgs[i].statusAfter === 'Objects') {
        rejected = true;
        setShowSandstorm(true);
        warAudio.playReject();
        window.setTimeout(() => setShowSandstorm(false), 1600);
      }
    }
    setActivePlan(demo.recording.plan);
    setTortoiseAttackResult(demo.recording.tortoise);
    setIsRunningCouncil(false);
    setCouncilProgress('');
    if (demo.recording.tortoise.verdict === 'APPROVED') warAudio.playApprove();
  };

  const resetCouncilState = () => {
    setScoutReport(null);
    setActivePlan(null);
    setPreviousPlan(null);
    setTortoiseAttackResult(null);
    setCouncilMessages([]);
    setVisibleMessageCount(0);
    setCouncilError(null);
    setShowSandstorm(false);
    setShowApprovalBurst(false);
  };

  const openGuided = (mode: 'my' | 'demo') => {
    if (isDemoMode) setIsDemoMode(false);
    if (mode !== guidedMode || mode === 'demo') resetCouncilState();
    setGuidedMode(mode);
    setScreen('guided');
    window.scrollTo({ top: 0 });
  };

  /** Fill the player's Town Hall, troops, spells and heroes from the official API by player tag. */
  const importPlayerByTag = async (tag: string): Promise<string> => {
    const r = await syncOfficialPlayerApi(tag);
    setPlayerData((p) => ({
      ...p,
      playerTag: r.playerTag,
      playerName: r.playerName,
      townHall: r.townHall ?? p.townHall,
      troops: r.troops.length ? r.troops : p.troops,
      spells: r.spells.length ? r.spells : p.spells,
      heroes: r.heroes.length ? r.heroes : p.heroes,
      equipment: r.equipment.length ? r.equipment : p.equipment,
      lastUpdated: new Date().toISOString(),
      sourceNote: 'Imported from the official Clash of Clans API',
    }));
    return `${r.playerName || 'Player'}: Town Hall ${r.townHall ?? '?'}, ${r.troops.length} troops, ${r.spells.length} spells, ${r.heroes.length} heroes.`;
  };

  const handleOpenCitation = (entryId: string) => {
    warAudio.playClick();
    setHighlightedEntryId(entryId);
    setScreen('library');
  };

  const navItems: Array<{ id: ScreenId; label: string; icon: React.ReactNode }> = [
    { id: 'guided', label: 'Plan', icon: <Crosshair className="w-5 h-5" /> },
    { id: 'liveraid', label: 'Live Raid', icon: <Radio className="w-5 h-5" /> },
    { id: 'village', label: 'Village', icon: <Hammer className="w-5 h-5" /> },
    { id: 'library', label: 'Library', icon: <BookOpen className="w-5 h-5" /> },
  ];

  const isActiveNav = (id: ScreenId) =>
    screen === id ||
    (id === 'guided' && ['scout', 'confirm', 'warroom', 'replay'].includes(screen));

  const goNav = (id: ScreenId) => {
    warAudio.playClick();
    setScreen(id);
    window.scrollTo({ top: 0 });
  };

  return (
    <div
      className={`relative min-h-screen flex flex-col text-[#2A1E14] ${
        screen === 'camp' ? 'bg-[#F6EFE4]' : ''
      } ${
        reducedMotion ? 'reduced-motion' : ''
      } ${isDemoMode ? 'pb-28' : 'pb-16 md:pb-0'}`}
    >
      {screen !== 'camp' && <CanyonBackdrop />}

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1A1C30] focus:text-white"
      >
        Skip to content
      </a>

      <header className="medieval-bar sticky top-0 z-30 h-16 border-b-[3px] px-4 sm:px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => goNav('camp')}
          className="font-display text-xl font-extrabold tracking-tight text-[#1A1C30] whitespace-nowrap shrink-0 hover:text-[#C8553D] transition-colors"
          aria-label="War Council home"
        >
          <span className="inline-flex items-center gap-2">
            <Castle className="w-6 h-6 text-[#8B2E1F]" strokeWidth={2.2} />
            WAR COUNCIL
          </span>
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#59473A]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goNav(item.id)}
              aria-current={isActiveNav(item.id) ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActiveNav(item.id)
                  ? 'border-[#C8553D] text-[#1A1C30]'
                  : 'border-transparent hover:text-[#1A1C30]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0 flex items-center gap-2">
          <div className="relative" data-settings>
            <button
              type="button"
              onClick={() => setSettingsOpen((o) => !o)}
              aria-label="Settings"
              aria-haspopup="true"
              aria-expanded={settingsOpen}
              className="p-2 rounded-xl bg-[#FFFBF4] border-2 border-[#D9C7AE] text-[#59473A]"
            >
              <Settings className="w-4 h-4" />
            </button>
            {settingsOpen && (
              <div role="menu" className="absolute right-0 top-full mt-2 w-64 ceramic-panel rounded-xl p-3 space-y-1 z-40">
                {[
                  { label: 'Sound effects', on: !muted, toggle: () => setMuted((m) => !m) },
                  { label: 'Music', on: musicOn, toggle: toggleMusic },
                  { label: 'Reduce motion', on: reducedMotion, toggle: () => setReducedMotion((r) => !r) },
                  { label: '3D graphics', on: !lowGraphics, toggle: () => setLowGraphics((g) => !g) },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 py-1">
                    <span className="text-sm font-semibold text-[#2A1E14]">{row.label}</span>
                    <button type="button" role="switch" aria-checked={row.on} aria-label={row.label} onClick={row.toggle} className={`relative w-12 h-7 rounded-full border-2 transition-colors ${row.on ? 'bg-[#157370] border-[#0F5F5C]' : 'bg-[#D9C7AE] border-[#B9A27E]'}`}>
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${row.on ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {sync.user ? (
            <div className="flex items-center gap-1.5">
              <span
                className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#59473A] px-2.5 py-1.5 rounded-lg bg-[#EFE3D0]"
                title={sync.error ?? `Signed in as ${sync.user.email}`}
                role="status"
              >
                {sync.status === 'syncing' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : sync.status === 'error' ? (
                  <CloudOff className="w-3.5 h-3.5 text-[#B93829]" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-[#1A8885]" />
                )}
                {sync.status === 'syncing' ? 'Syncing…' : sync.status === 'error' ? 'Sync issue' : sync.user.name}
              </span>
              <button
                type="button"
                onClick={sync.signOut}
                aria-label="Sign out"
                title="Sign out"
                className="p-2 rounded-lg hover:bg-[#EFE3D0] text-[#59473A]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            !sync.checking && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="canyon-btn px-3 py-2 rounded-xl bg-[#FFFBF4] border-2 border-[#D9C7AE] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Cloud className="w-4 h-4 text-[#1A8885]" />
                <span className="hidden sm:inline">Sign in to sync</span>
                <span className="sm:hidden">Sign in</span>
              </button>
            )
          )}
          {isDemoMode ? (
            <button
              type="button"
              onClick={() => handleExitDemo('scout')}
              className="canyon-btn px-4 py-2 rounded-xl bg-[#B4452E] text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              Try My Base
            </button>
          ) : (
            screen === 'guided' && guidedMode === 'demo' ? (
              <button
                type="button"
                onClick={() => openGuided('my')}
                className="canyon-btn px-4 py-2 rounded-xl bg-[#B4452E] text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                Use my own base
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openGuided('demo')}
                className="canyon-btn px-4 py-2 rounded-xl bg-[#157370] hover:bg-[#0F5F5C] text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                Live Demo
              </button>
            )
          )}
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      {!isDemoMode && (
        <nav
          aria-label="Primary mobile"
          className="medieval-bar md:hidden fixed bottom-0 inset-x-0 z-30 border-t-[3px] grid grid-cols-5 pb-[env(safe-area-inset-bottom)]"
        >
          <button
            type="button"
            onClick={() => goNav('camp')}
            aria-current={screen === 'camp' ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-xs font-bold ${screen === 'camp' ? 'text-[#C8553D]' : 'text-[#59473A]'}`}
          >
            <Home className="w-5 h-5" />
            Home
          </button>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goNav(item.id)}
              aria-current={isActiveNav(item.id) ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-xs font-bold ${isActiveNav(item.id) ? 'text-[#C8553D]' : 'text-[#59473A]'}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {/* Main Screen Content */}
      <main
        id="main"
        className={`relative z-10 flex-1 ${
          screen === 'camp'
            ? ''
            : 'mx-2 sm:mx-4 my-3 rounded-3xl bg-[#F3E4C4]/78 backdrop-blur-xl backdrop-saturate-150 border-2 border-[#B08440]/70 shadow-[0_12px_44px_rgba(30,18,6,0.38),inset_0_1px_0_rgba(255,255,255,0.6)]'
        }`}
      >
        <ErrorBoundary
          resetKey={screen}
          fallback={(reset) => (
            <div role="alert" className="max-w-xl mx-auto p-8 text-center space-y-3">
              <h2 className="font-display text-xl font-extrabold">Something went wrong on this screen</h2>
              <p className="text-sm text-[#59473A]">Your saved data is safe. You can go back to the start and try again.</p>
              <button type="button" onClick={() => { reset(); setScreen('camp'); }} className="canyon-btn px-5 py-2.5 rounded-xl bg-[#B4452E] text-white font-display font-bold text-sm">Back to Home</button>
            </div>
          )}
        >
        <Suspense fallback={<div role="status" className="p-10 text-center text-sm font-semibold text-[#59473A]">Loading...</div>}>
        {screen === 'camp' && (
          <WarCampScreen
            onNavigate={setScreen}
            onStartDemo={handleStartDemo}
            onPickImage={handleHomeImage}
            musicOn={musicOn}
            onToggleMusic={toggleMusic}
            onStartGuided={() => openGuided('my')}
            onStartLiveDemo={() => openGuided('demo')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
          />
        )}

        {screen === 'guided' && (
          <GuidedScreen
            demos={availableDemos()}
            demoId={demo.id}
            onChangeDemo={(id) => {
              setDemoId(id);
              resetCouncilState();
            }}
            initialImage={pendingImage}
            onConsumeInitialImage={() => setPendingImage(null)}
            reducedMotion={reducedMotion}
            lowGraphics={lowGraphics}
            mode={guidedMode}
            playerData={guidedMode === 'demo' ? demo.player : playerData}
            onUpdateTownHall={(th) => setPlayerData({ ...playerData, townHall: th })}
            onUpdatePlayer={(patch) => setPlayerData({ ...playerData, ...patch })}
            onImportPlayer={importPlayerByTag}
            debateMode={debateMode}
            onChangeDebateMode={setDebateMode}
            aiAvailable={aiAvailable}
            goal={goal}
            onChangeGoal={setGoal}
            onOpenAdvanced={(s) => goNav(s)}
            outcome={outcomes.find((o) => o.id === activePlan?.id)}
            outcomesCount={outcomes.length}
            onRate={
              guidedMode === 'demo' || !activePlan || !scoutReport
                ? undefined
                : (rating, stars) => {
                    const th = typeof playerData.townHall === 'number' ? playerData.townHall : null;
                    const analysis = buildContext(playerData, scoutReport.markers, goal).analysis;
                    setOutcomes((list) => upsertOutcome(list, makeOutcome(activePlan, th, analysis, rating, stars, goal)));
                  }
            }
            onExportOutcomes={() => {
              const blob = new Blob([toJsonl(outcomes)], { type: 'application/x-ndjson' });
              const url = URL.createObjectURL(blob);
              const el = document.createElement('a');
              el.href = url;
              el.download = 'war-council-plan-outcomes.jsonl';
              el.click();
              URL.revokeObjectURL(url);
            }}
            knowledgeBase={knowledgeBase}
            report={scoutReport}
            onReport={(r) => {
              setScoutReport(r);
              if (!r) {
                setActivePlan(null);
                setTortoiseAttackResult(null);
                setCouncilMessages([]);
                setVisibleMessageCount(0);
              }
            }}
            onRunCouncil={(o) =>
              guidedMode === 'demo' && shouldReplayDemo(demo) ? playDemoRecording() : handleRunRealAttackCouncil(o)
            }
            isRunning={isRunningCouncil}
            progress={councilProgress}
            error={councilError}
            plan={activePlan}
            tortoise={tortoiseAttackResult}
            messages={councilMessages}
            visibleMessageCount={visibleMessageCount}
            onOpenWarRoom={() => goNav('warroom')}
            onOpenLiveRaid={() => goNav('liveraid')}
            onStartTour={handleStartDemo}
            onSwitchMode={openGuided}
          />
        )}

        {screen === 'scout' && (
          <ScoutingScreen
            playerData={activePlayerData}
            onUpdatePlayerData={setPlayerData}
            villageData={activeVillageData}
            knowledgeBase={activeKnowledgeBase}
            scoutReport={activeScoutReport}
            onScoutComplete={(report) => {
              setScoutReport(report);
              setScreen('confirm');
            }}
            onOpenImportModal={() => setImportModalOpen(true)}
            onOpenLibrary={() => setScreen('library')}
            isDemoMode={isDemoMode}
          />
        )}

        {screen === 'confirm' && (
          <ConfirmScoutScreen
            scoutReport={activeScoutReport}
            onUpdateMarkers={(markers: BaseMarker[]) => {
              if (isDemoMode) {
                setDemoMarkerOverride(markers);
              } else if (scoutReport) {
                setScoutReport({ ...scoutReport, markers });
              }
            }}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            layers={layers}
            onChangeLayers={setLayers}
            onConfirmAndConvene={() => {
              if (!isDemoMode && scoutReport) {
                setScoutReport({ ...scoutReport, confirmedByUser: true });
              }
              setScreen('warroom');
            }}
            onBackToScout={() => openGuided('my')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            demoHint={currentDemoScene?.demoHint}
          />
        )}

        {screen === 'warroom' && (
          <WarRoomScreen
            scoutReport={activeScoutReport}
            messages={isDemoMode ? demoCouncilMessages : councilMessages}
            visibleMessageCount={
              isDemoMode
                ? currentDemoScene?.messagesCount ?? demoCouncilMessages.length
                : visibleMessageCount
            }
            onChangeVisibleCount={setVisibleMessageCount}
            activePlan={effectiveAttackPlan}
            previousPlan={effectivePreviousPlan}
            tortoiseResult={effectiveTortoiseAttackResult}
            isRunningCouncil={isRunningCouncil}
            councilProgress={councilProgress}
            councilError={councilError}
            onRunRealCouncil={handleRunRealAttackCouncil}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            cameraPreset={cameraPreset}
            onChangeCameraPreset={setCameraPreset}
            layers={layers}
            onChangeLayers={setLayers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            onOpenCitation={handleOpenCitation}
            onGoToReplay={() => setScreen('replay')}
            onGoToLiveRaid={() => setScreen('liveraid')}
            onGoToScout={() => openGuided('my')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            showCompareDefault={Boolean(currentDemoScene?.showCompare)}
            showSandstorm={
              isDemoMode ? Boolean(currentDemoScene?.showSandstorm) : showSandstorm
            }
            showApprovalBurst={
              isDemoMode
                ? Boolean(currentDemoScene?.showApprovalBurst)
                : showApprovalBurst
            }
          />
        )}

        {screen === 'replay' && (
          <BlueprintReplayScreen
            scoutReport={activeScoutReport}
            plan={effectiveAttackPlan}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            cameraPreset={cameraPreset}
            onChangeCameraPreset={setCameraPreset}
            layers={layers}
            onChangeLayers={setLayers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            onGoToLiveRaid={() => setScreen('liveraid')}
            onGoToWarRoom={() => setScreen('warroom')}
            lowGraphics={lowGraphics}
            reducedMotion={reducedMotion}
            autoPlayOnMount={Boolean(currentDemoScene?.autoReplay)}
          />
        )}

        {screen === 'liveraid' && (
          <LiveRaidScreen
            plan={effectiveAttackPlan}
            scoutReport={activeScoutReport}
            onGoToWarRoom={() => setScreen('warroom')}
            simulatedEmergency={currentDemoScene?.liveEmergency ?? null}
            simulatedScreenShare={Boolean(currentDemoScene?.simulatedScreenShare)}
          />
        )}

        {screen === 'village' && (
          <VillagePlannerScreen
            villageData={activeVillageData}
            onUpdateVillageData={setVillageData}
            playerData={activePlayerData}
            knowledgeBase={activeKnowledgeBase}
            schedule={effectiveVillageSchedule}
            onChangeSchedule={setVillageSchedule}
            villageMessages={effectiveVillageMessages}
            onChangeVillageMessages={setVillageMessages}
            onOpenImportModal={() => setImportModalOpen(true)}
            onOpenCitation={handleOpenCitation}
            isDemoMode={isDemoMode}
          />
        )}

        {screen === 'library' && (
          <WarLibraryScreen
            entries={activeKnowledgeBase}
            onChangeEntries={setKnowledgeBase}
            highlightedEntryId={highlightedEntryId}
            onClearHighlight={() => setHighlightedEntryId(null)}
            playerData={activePlayerData}
            scoutReport={activeScoutReport}
            villageData={activeVillageData}
            isDemoMode={isDemoMode}
          />
        )}
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* Quiet Utility Footer for Mute, Reduced Motion & Low Graphics (2D Fallback) */}
      <footer className="relative z-10 bg-[#F3E4C4]/85 backdrop-blur-md border-t-2 border-[#B08440]/70 px-4 sm:px-6 py-2.5 text-xs text-[#59473A]">
        WAR COUNCIL · Advisory Strategy Assistant · Kingdom Edition · Sound, music, motion and 3D options are in Settings (top right).
      </footer>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={sync.signedIn} />

      {/* Import Village / Official Player API Sync Modal */}
      <VillageImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        playerData={playerData}
        villageData={villageData}
        codeMap={codeMap}
        onSaveCodeMap={setCodeMap}
        onApply={(nextPlayer, nextVillage) => {
          setPlayerData(nextPlayer);
          setVillageData(nextVillage);
        }}
      />

      {/* Full Demo 17-Scene Dock */}
      {isDemoMode && (
        <DemoDock
          sceneIndex={demoSceneIndex}
          autoPlay={demoAutoPlay}
          speed={demoSpeed}
          onToggleAutoPlay={() => setDemoAutoPlay((a) => !a)}
          onPrev={() => {
            setDemoAutoPlay(false);
            applyDemoScene(demoSceneIndex - 1);
          }}
          onNext={() => {
            setDemoAutoPlay(false);
            applyDemoScene(demoSceneIndex + 1);
          }}
          onRestart={handleRestartDemo}
          onJumpToScene={(idx) => {
            setDemoAutoPlay(false);
            applyDemoScene(idx);
          }}
          onChangeSpeed={setDemoSpeed}
          onExit={() => handleExitDemo('camp')}
          onTryWithMyBase={() => handleExitDemo('scout')}
        />
      )}
    </div>
  );
}
