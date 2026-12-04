import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { AttackPlan, ScoutReport } from '../types/warCouncil';
import { MARKER_GLOSSARY } from '../data/markerGlossary';

const BOARD_W = 10;

const COLORS: Record<string, string> = {
  'Town Hall': '#D97706',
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
const colorFor = (t: string) => COLORS[t] ?? '#374151';
const heightFor = (t: string) => (t === 'Town Hall' ? 0.9 : t === 'Storage' ? 0.35 : t === 'Clan Castle range' ? 0.3 : 0.65);

function useBoard(report: ScoutReport) {
  const aspect = (report.imageWidth || 4) / (report.imageHeight || 3);
  const W = BOARD_W;
  const H = BOARD_W / aspect;
  const toWorld = (x: number, y: number, lift = 0): [number, number, number] => [x * W - W / 2, lift, y * H - H / 2];
  return { W, H, toWorld };
}

const Board: React.FC<{ report: ScoutReport; W: number; H: number }> = ({ report, W, H }) => {
  const tex = useTexture(report.imageDataUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.12, 0]}>
        <boxGeometry args={[W + 0.3, 0.2, H + 0.3]} />
        <meshStandardMaterial color="#2A2E4C" />
      </mesh>
    </group>
  );
};

const TroopDot: React.FC<{ points: THREE.Vector3[]; animate: boolean }> = ({ points, animate }) => {
  const ref = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => (points.length > 1 ? new THREE.CatmullRomCurve3(points) : null), [points]);
  useFrame(({ clock }) => {
    if (!ref.current || !curve) return;
    const t = animate ? (clock.getElapsedTime() * 0.12) % 1 : 0.15;
    ref.current.position.copy(curve.getPoint(t));
  });
  if (!curve) return null;
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.16, 16, 16]} />
      <meshStandardMaterial color="#FFFBF4" emissive="#2BB3A9" emissiveIntensity={0.8} />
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
      <ringGeometry args={[0.28, 0.42, 32]} />
      <meshBasicMaterial color="#8B5CF6" transparent opacity={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
};

const Scene: React.FC<{ report: ScoutReport; plan?: AttackPlan | null; animate: boolean }> = ({ report, plan, animate }) => {
  const { W, H, toWorld } = useBoard(report);
  const path = (arr?: Array<[number, number]>) => (arr ?? []).map(([x, y]) => new THREE.Vector3(...toWorld(x, y, 0.12)));
  const main = useMemo(() => path(plan?.paths.main), [plan, report.imageWidth, report.imageHeight]); // eslint-disable-line react-hooks/exhaustive-deps
  const west = useMemo(() => path(plan?.paths.westFunnel), [plan, report.imageWidth, report.imageHeight]); // eslint-disable-line react-hooks/exhaustive-deps
  const east = useMemo(() => path(plan?.paths.eastFunnel), [plan, report.imageWidth, report.imageHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[5, 9, 4]} intensity={1.1} />
      <Suspense fallback={null}>
        <Board report={report} W={W} H={H} />
      </Suspense>

      {report.markers.map((m, i) => {
        const h = heightFor(String(m.type));
        const [x, , z] = toWorld(m.x, m.y);
        return (
          <group key={m.id} position={[x, 0, z]}>
            <mesh position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.22, 0.3, h, 20]} />
              <meshStandardMaterial color={colorFor(String(m.type))} roughness={0.5} />
            </mesh>
            <Html position={[0, h + 0.28, 0]} center distanceFactor={9} zIndexRange={[10, 0]}>
              <div
                title={MARKER_GLOSSARY[String(m.type)]?.full ?? String(m.type)}
                style={{ width: 22, height: 22, borderRadius: 999, background: '#1A1C30', color: '#fff', border: '2px solid #FFFBF4', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}
              >
                {i + 1}
              </div>
            </Html>
          </group>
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
                <circleGeometry args={[Math.min(0.18, Math.max(0.04, Number(r.radius) || 0.08)) * W, 40]} />
                <meshBasicMaterial color="#C8553D" transparent opacity={0.28} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </>
      )}

      <OrbitControls enablePan={false} minDistance={5} maxDistance={16} minPolarAngle={0.25} maxPolarAngle={1.3} autoRotate={animate && !plan} autoRotateSpeed={0.6} />
    </>
  );
};

export default function Plan3D({ report, plan, reducedMotion }: { report: ScoutReport; plan?: AttackPlan | null; reducedMotion?: boolean }) {
  return (
    <div className="relative w-full h-[420px] rounded-xl overflow-hidden bg-[#1A1C30]">
      <Canvas camera={{ position: [0, 6.6, 6.8], fov: 45 }} dpr={[1, 1.75]} frameloop={reducedMotion ? 'demand' : 'always'} gl={{ alpha: true }} style={{ background: 'transparent' }}>
        <Scene report={report} plan={plan} animate={!reducedMotion} />
      </Canvas>
      <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-[#F6EFE4]/90 pointer-events-none">
        Drag to rotate · scroll or pinch to zoom
      </div>
    </div>
  );
}
