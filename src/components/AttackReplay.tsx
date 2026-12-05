import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AttackPlan, ScoutReport } from '../types/warCouncil';
import { Board, colorFor, heightFor, useBoard } from './Plan3D';
import { buildGroups, callouts, REPLAY_SECONDS, type TroopGroup } from '../rules/replay';
import { useActiveFrames } from '../hooks/useActiveFrames';

interface Clock {
  t: number;
  playing: boolean;
  speed: number;
}

const FIRE_RANGE = 2.1;
const MAX_LINES = 10;

/** Animated attack replay: troops march along the plan, spells land on time, towers fall as troops reach them. */
const Battle: React.FC<{ report: ScoutReport; plan: AttackPlan; clock: React.MutableRefObject<Clock> }> = ({ report, plan, clock }) => {
  const { W, H, toWorld } = useBoard(report);
  const groups = useMemo(() => buildGroups(plan), [plan]);
  const troops = useMemo(() => {
    const list: Array<{ g: TroopGroup; i: number }> = [];
    groups.forEach((g) => { for (let i = 0; i < g.visual; i++) list.push({ g, i }); });
    return list;
  }, [groups]);

  const curve = useMemo(() => {
    const pts = (plan.paths.main ?? []).map(([x, y]) => new THREE.Vector3(...toWorld(x, y, 0.16)));
    return pts.length >= 2 ? new THREE.CatmullRomCurve3(pts) : null;
  }, [plan, report.imageWidth, report.imageHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  const towers = useMemo(
    () => report.markers.map((m) => ({ pos: new THREE.Vector3(...toWorld(m.x, m.y)), h: heightFor(String(m.type)), color: colorFor(String(m.type)), defense: m.type !== 'Storage' && m.type !== 'Town Hall' })),
    [report, W, H] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const tmp = useMemo(() => ({ v: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), tan: new THREE.Vector3(), side: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), c: new THREE.Color() }), []);

  const troopPos = (g: TroopGroup, i: number, t: number, out: THREE.Vector3): number => {
    if (!curve) return -1;
    const p = (t - g.spawn - i * 0.35) / g.travel;
    if (p < 0) return -1;
    const pc = Math.min(1, p);
    curve.getPoint(pc, out);
    curve.getTangent(pc, tmp.tan);
    tmp.side.crossVectors(tmp.tan, tmp.up).normalize();
    const spread = (g.lane * 0.5 + ((i % 5) - 2) * 0.09) * (pc >= 1 ? 1.6 : 1);
    out.addScaledVector(tmp.side, spread);
    if (g.air) out.y += 0.6 + 0.05 * Math.sin(t * 2 + i);
    return pc;
  };

  // When does each tower fall? Precomputed by stepping the timeline (visual only, not a battle prediction).
  const fallsAt = useMemo(() => {
    const res = towers.map(() => Infinity);
    const near = new Array(towers.length).fill(0);
    const v = new THREE.Vector3();
    for (let t = 0; t <= REPLAY_SECONDS; t += 0.5) {
      towers.forEach((tw, k) => {
        if (res[k] !== Infinity) return;
        let close = 0;
        for (const { g, i } of troops) {
          if (g.air && tw.defense === false) continue;
          if (troopPos(g, i, t, v) < 0) continue;
          if (v.distanceTo(tw.pos) < 0.7) close++;
        }
        near[k] = close >= 2 ? near[k] + 0.5 : 0;
        if (near[k] >= 3) res[k] = t;
      });
    }
    return res;
  }, [towers, troops, curve]); // eslint-disable-line react-hooks/exhaustive-deps

  const troopMesh = useRef<THREE.InstancedMesh>(null);
  const bodyMesh = useRef<THREE.InstancedMesh>(null);
  const roofMesh = useRef<THREE.InstancedMesh>(null);
  const fire = useRef<THREE.LineSegments>(null);
  const rings = useRef<Array<THREE.Mesh | null>>([]);
  const firePos = useMemo(() => new Float32Array(MAX_LINES * 6), []);

  useLayoutEffect(() => {
    troops.forEach(({ g }, k) => { tmp.c.set(g.color); troopMesh.current?.setColorAt(k, tmp.c); });
    if (troopMesh.current?.instanceColor) troopMesh.current.instanceColor.needsUpdate = true;
    towers.forEach((tw, k) => { tmp.c.set('#9C927F'); bodyMesh.current?.setColorAt(k, tmp.c); tmp.c.set(tw.color); roofMesh.current?.setColorAt(k, tmp.c); });
    [bodyMesh.current, roofMesh.current].forEach((im) => { if (im?.instanceColor) im.instanceColor.needsUpdate = true; });
  }, [troops, towers, tmp]);

  useFrame((_, dt) => {
    const c = clock.current;
    if (c.playing) {
      c.t = Math.min(REPLAY_SECONDS, c.t + dt * c.speed * 4);
      if (c.t >= REPLAY_SECONDS) c.playing = false;
    }
    const t = c.t;

    // troops
    const tm = troopMesh.current;
    if (tm) {
      troops.forEach(({ g, i }, k) => {
        const p = troopPos(g, i, t, tmp.v);
        if (p < 0) tmp.s.set(0, 0, 0);
        else tmp.s.setScalar(g.scale);
        if (p >= 0) tmp.v.y += 0.14 * g.scale;
        tmp.m.compose(tmp.v, tmp.q, tmp.s);
        tm.setMatrixAt(k, tmp.m);
      });
      tm.instanceMatrix.needsUpdate = true;
    }

    // towers collapse
    towers.forEach((tw, k) => {
      const gone = t >= fallsAt[k];
      const sy = gone ? 0.22 : 1;
      tmp.m.compose(new THREE.Vector3(tw.pos.x, (tw.h * sy) / 2, tw.pos.z), tmp.q, new THREE.Vector3(1, tw.h * sy, 1));
      bodyMesh.current?.setMatrixAt(k, tmp.m);
      tmp.m.compose(new THREE.Vector3(tw.pos.x, tw.h * sy + 0.2, tw.pos.z), tmp.q, gone ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(1, 1, 1));
      roofMesh.current?.setMatrixAt(k, tmp.m);
    });
    if (bodyMesh.current) bodyMesh.current.instanceMatrix.needsUpdate = true;
    if (roofMesh.current) roofMesh.current.instanceMatrix.needsUpdate = true;

    // defenders firing at the nearest troop
    let n = 0;
    for (let k = 0; k < towers.length && n < MAX_LINES; k++) {
      const tw = towers[k];
      if (!tw.defense || t >= fallsAt[k]) continue;
      let best = FIRE_RANGE;
      let hit = false;
      for (const { g, i } of troops) {
        if (troopPos(g, i, t, tmp.v) < 0) continue;
        const d = tmp.v.distanceTo(tw.pos);
        if (d < best) { best = d; hit = true; firePos.set([tw.pos.x, tw.h + 0.3, tw.pos.z, tmp.v.x, tmp.v.y + 0.2, tmp.v.z], n * 6); }
      }
      if (hit) n++;
    }
    if (fire.current) {
      fire.current.geometry.setDrawRange(0, n * 2);
      fire.current.geometry.attributes.position.needsUpdate = true;
      (fire.current.material as THREE.LineBasicMaterial).opacity = 0.55 + 0.35 * Math.sin(t * 9);
    }

    // spells
    (plan.spellDrops ?? []).forEach((s, k) => {
      const m = rings.current[k];
      if (!m) return;
      const age = t - s.t;
      m.visible = age >= 0 && age < 14;
      if (m.visible) {
        const sc = 0.4 + Math.min(1, age / 2) * 1.0;
        m.scale.set(sc, sc, sc);
        (m.material as THREE.MeshBasicMaterial).opacity = age < 10 ? 0.7 : 0.7 * (1 - (age - 10) / 4);
      }
    });
  });

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[5, 9, 4]} intensity={1.15} />
      <Suspense fallback={null}>
        <Board report={report} W={W} H={H} />
      </Suspense>

      <instancedMesh ref={bodyMesh} args={[undefined, undefined, Math.max(1, towers.length)]} key={`b${towers.length}`}>
        <cylinderGeometry args={[0.24, 0.3, 1, 14]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={roofMesh} args={[undefined, undefined, Math.max(1, towers.length)]} key={`r${towers.length}`}>
        <coneGeometry args={[0.34, 0.42, 14]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>

      <instancedMesh ref={troopMesh} args={[undefined, undefined, Math.max(1, troops.length)]} key={`t${troops.length}`}>
        <coneGeometry args={[0.1, 0.28, 8]} />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>

      <lineSegments ref={fire} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[firePos, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#FFB347" transparent opacity={0.8} />
      </lineSegments>

      {(plan.spellDrops ?? []).map((s, k) => (
        <mesh key={k} ref={(el) => { rings.current[k] = el; }} position={toWorld(s.x, s.y, 0.12)} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.5, 0.7, 32]} />
          <meshBasicMaterial color="#8B5CF6" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      ))}

      <OrbitControls enablePan={false} minDistance={5} maxDistance={16} minPolarAngle={0.25} maxPolarAngle={1.3} makeDefault />
    </>
  );
};

export default function AttackReplay({ report, plan, reducedMotion }: { report: ScoutReport; plan: AttackPlan; reducedMotion?: boolean }) {
  const { ref, active } = useActiveFrames<HTMLDivElement>();
  const aspect = (report.imageWidth || 4) / (report.imageHeight || 3);
  const camDist = 0.68 * Math.max(10, 10 / aspect);
  const clock = useRef<Clock>({ t: 0, playing: !reducedMotion, speed: 1 });
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [speed, setSpeed] = useState(1);
  const cs = useMemo(() => callouts(plan), [plan]);
  const groups = useMemo(() => buildGroups(plan), [plan]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setT(clock.current.t);
      setPlaying(clock.current.playing);
    }, 120);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => { clock.current.speed = speed; }, [speed]);

  const current = [...cs].reverse().find((c) => c.t <= t);
  const toggle = () => {
    if (clock.current.t >= REPLAY_SECONDS) clock.current.t = 0;
    clock.current.playing = !clock.current.playing;
    setPlaying(clock.current.playing);
  };

  return (
    <div ref={ref} className="space-y-2">
      <div className="relative w-full h-[420px] rounded-xl overflow-hidden bg-[#2A1B0E]">
        <Canvas camera={{ position: [0, camDist * 0.97, camDist], fov: 45 }} dpr={[1, 1.5]} frameloop={active ? 'always' : 'never'} gl={{ alpha: true }} style={{ background: 'transparent' }}>
          <Battle report={report} plan={plan} clock={clock} />
        </Canvas>
        {/* Callout bubble */}
        <div className="absolute top-2 left-2 right-2 flex justify-center pointer-events-none">
          <div className="max-w-[92%] px-3 py-1.5 rounded-xl bg-[#2A1B0E]/80 border border-[#D4A017]/70 text-[#F6E7BE] text-sm font-semibold text-center shadow">
            {current ? current.say : plan.summary.split('. ')[0]}
          </div>
        </div>
        <div className="absolute bottom-2 left-2 right-2 text-center text-xs font-semibold text-[#F6E7BE]/90 pointer-events-none">Drag to rotate · pinch to zoom</div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <button type="button" onClick={toggle} aria-label={playing ? 'Pause replay' : t >= REPLAY_SECONDS ? 'Replay' : 'Play replay'} className="w-10 h-10 rounded-full bg-[#2A1B0E] text-[#F6E7BE] border-2 border-[#D4A017] flex items-center justify-center">
          {playing ? <Pause className="w-4 h-4" /> : t >= REPLAY_SECONDS ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        <input
          type="range" min={0} max={REPLAY_SECONDS} step={0.5} value={t} aria-label="Replay time"
          onChange={(e) => { clock.current.t = Number(e.target.value); clock.current.playing = false; setT(clock.current.t); setPlaying(false); }}
          className="flex-1 accent-[#8B2E1F]"
        />
        <span className="font-mono text-xs w-10 text-right text-[#59473A]">{Math.round(t)}s</span>
        <button type="button" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} className="px-2 py-1 rounded-lg border-2 border-[#8B5E34] text-xs font-bold bg-[#F5E8CB]">{speed}x</button>
      </div>

      {/* Unit key */}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#59473A]">
        {groups.map((g) => (
          <li key={g.name} className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full border border-black/20" style={{ background: g.color }} />{g.name}</li>
        ))}
        <li className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-[#8B5CF6]/60" />Spell</li>
        <li className="flex items-center gap-1.5"><span className="inline-block w-4 h-0.5 bg-[#FFB347]" />Defense fire</li>
      </ul>
      <p className="text-xs text-[#59473A]">A visual walkthrough of the plan, not a prediction of the result.</p>
    </div>
  );
}
