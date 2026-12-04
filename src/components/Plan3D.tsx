import React, { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { AttackPlan, ScoutReport } from '../types/warCouncil';
import { MARKER_GLOSSARY } from '../data/markerGlossary';
import { useActiveFrames } from '../hooks/useActiveFrames';

const BOARD_W = 10;

// Heraldic banner colour per building type (applied as an instance colour).
const COLORS: Record<string, string> = {
  'Town Hall': '#D4A017',
  Cannon: '#6B7280',
  Mortar: '#7C3AED',
  'Archer Tower': '#BE185D',
  'Wizard Tower': '#2563EB',
  'Air Defense': '#C8553D',
  'Bomb Tower': '#B45309',
  'Hidden Tesla': '#0E7490',
  Storage: '#CA8A04',
  'Clan Castle range': '#1A8885',
};
export const colorFor = (t: string) => COLORS[t] ?? '#7A5C3E';
export const heightFor = (t: string) => (t === 'Town Hall' ? 0.95 : t === 'Storage' ? 0.38 : t === 'Clan Castle range' ? 0.34 : 0.7);

export function useBoard(report: ScoutReport) {
  const aspect = (report.imageWidth || 4) / (report.imageHeight || 3);
  const W = BOARD_W;
  const H = BOARD_W / aspect;
  const toWorld = (x: number, y: number, lift = 0): [number, number, number] => [x * W - W / 2, lift, y * H - H / 2];
  return { W, H, toWorld };
}

export const Board: React.FC<{ report: ScoutReport; W: number; H: number }> = ({ report, W, H }) => {
  const tex = useTexture(report.imageDataUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      {/* oak frame */}
      <mesh position={[0, -0.14, 0]}>
        <boxGeometry args={[W + 0.45, 0.24, H + 0.45]} />
        <meshStandardMaterial color="#6B4423" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.03, 0]}>
        <boxGeometry args={[W + 0.12, 0.04, H + 0.12]} />
        <meshStandardMaterial color="#B08440" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
};

/** Every watchtower in two draw calls: stone bodies + coloured conical roofs (instanced). */
const Towers: React.FC<{ markers: ScoutReport['markers']; toWorld: ReturnType<typeof useBoard>['toWorld'] }> = ({ markers, toWorld }) => {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const roofs = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    markers.forEach((mk, i) => {
      const h = heightFor(String(mk.type));
      const [x, , z] = toWorld(mk.x, mk.y);
      m.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
      bodies.current!.setMatrixAt(i, m);
      c.set('#9C927F');
      bodies.current!.setColorAt(i, c);
      m.compose(new THREE.Vector3(x, h + 0.2, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      roofs.current!.setMatrixAt(i, m);
      c.set(colorFor(String(mk.type)));
      roofs.current!.setColorAt(i, c);
    });
    [bodies.current, roofs.current].forEach((im) => {
      if (!im) return;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    });
  }, [markers, toWorld]);
  const n = Math.max(1, markers.length);
  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, n]} key={`b${n}`}>
        <cylinderGeometry args={[0.24, 0.3, 1, 14]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={roofs} args={[undefined, undefined, n]} key={`r${n}`}>
        <coneGeometry args={[0.34, 0.42, 14]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
    </>
  );
};

const TroopDot: React.FC<{ points: THREE.Vector3[]; animate: boolean }> = ({ points, animate }) => {
  const ref = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => (points.length > 1 ? new THREE.CatmullRomCurve3(points) : null), [points]);
  useFrame(({ clock }) => {
    if (!ref.current || !curve) return;
    ref.current.position.copy(curve.getPoint(animate ? (clock.getElapsedTime() * 0.12) % 1 : 0.15));
  });
  if (!curve) return null;
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.16, 14, 14]} />
      <meshStandardMaterial color="#FFF3CF" emissive="#F2B154" emissiveIntensity={0.9} />
    </mesh>
  );
};

const Pulse: React.FC<{ position: [number, number, number]; animate: boolean }> = ({ position, animate }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = animate ? 1 + 0.18 * Math.sin(clock.getElapsedTime() * 3) : 1;
    ref.current.scale.set(s, s, s);
  });
  return (
    <mesh ref={ref} position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.28, 0.42, 28]} />
      <meshBasicMaterial color="#8B5CF6" transparent opacity={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
};

const Scene: React.FC<{ report: ScoutReport; plan?: AttackPlan | null; animate: boolean }> = ({ report, plan, animate }) => {
  const { W, H, toWorld } = useBoard(report);
  const key = `${report.imageWidth}x${report.imageHeight}`;
  const path = (arr?: Array<[number, number]>) => (arr ?? []).map(([x, y]) => new THREE.Vector3(...toWorld(x, y, 0.12)));
  const main = useMemo(() => path(plan?.paths.main), [plan, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const west = useMemo(() => path(plan?.paths.westFunnel), [plan, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const east = useMemo(() => path(plan?.paths.eastFunnel), [plan, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const stableToWorld = useMemo(() => toWorld, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[5, 9, 4]} intensity={1.15} />
      <Suspense fallback={null}>
        <Board report={report} W={W} H={H} />
      </Suspense>
      <Towers markers={report.markers} toWorld={stableToWorld} />

      {/* number badges (DOM) */}
      {report.markers.map((m, i) => {
        const [x, , z] = toWorld(m.x, m.y);
        return (
          <Html key={m.id} position={[x, heightFor(String(m.type)) + 0.72, z]} center distanceFactor={9} zIndexRange={[10, 0]}>
            <div
              title={MARKER_GLOSSARY[String(m.type)]?.full ?? String(m.type)}
              style={{ width: 22, height: 22, borderRadius: 999, background: '#3A2614', color: '#F6E7BE', border: '2px solid #D4A017', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}
            >
              {i + 1}
            </div>
          </Html>
        );
      })}

      {plan && (
        <>
          {west.length > 1 && <Line points={west} color="#F2B154" lineWidth={3} dashed dashSize={0.25} gapSize={0.15} />}
          {east.length > 1 && <Line points={east} color="#F2B154" lineWidth={3} dashed dashSize={0.25} gapSize={0.15} />}
          {main.length > 1 && <Line points={main} color="#2BB3A9" lineWidth={4} />}
          {main.length > 1 && <TroopDot points={main} animate={animate} />}
          {plan.spellDrops?.map((s, i) => <Pulse key={i} position={toWorld(s.x, s.y, 0.1)} animate={animate} />)}
          {plan.riskZones?.map((r, i) => {
            const [x, , z] = toWorld(r.x, r.y);
            return (
              <mesh key={i} position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[Math.min(0.18, Math.max(0.04, Number(r.radius) || 0.08)) * W, 36]} />
                <meshBasicMaterial color="#C8553D" transparent opacity={0.3} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </>
      )}

      <OrbitControls enablePan={false} minDistance={5} maxDistance={16} minPolarAngle={0.25} maxPolarAngle={1.3} autoRotate={animate && !plan} autoRotateSpeed={0.6} makeDefault />
    </>
  );
};

export default function Plan3D({ report, plan, reducedMotion }: { report: ScoutReport; plan?: AttackPlan | null; reducedMotion?: boolean }) {
  const { ref, active } = useActiveFrames<HTMLDivElement>();
  const animate = !reducedMotion && active;
  return (
    <div ref={ref} className="relative w-full h-[420px] rounded-xl overflow-hidden bg-[#2A1B0E]">
      {/* Renders continuously only while visible and animating; otherwise on demand (e.g. when you orbit). */}
      <Canvas
        camera={{ position: [0, 6.6, 6.8], fov: 45 }}
        dpr={[1, 1.5]}
        frameloop={animate ? 'always' : 'demand'}
        gl={{ alpha: true, powerPreference: 'default' }}
        style={{ background: 'transparent' }}
      >
        <Scene report={report} plan={plan} animate={animate} />
      </Canvas>
      <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-[#F6E7BE]/90 pointer-events-none">
        Drag to rotate · scroll or pinch to zoom
      </div>
    </div>
  );
}
