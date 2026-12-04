import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useActiveFrames } from '../hooks/useActiveFrames';

const COUNT = 140;

function makeSprite(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,236,180,1)');
  grad.addColorStop(0.35, 'rgba(255,196,96,0.55)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One draw call: ~140 golden motes drifting up, with a light pointer parallax. */
const Motes: React.FC = () => {
  const group = useRef<THREE.Group>(null);
  const pts = useRef<THREE.Points>(null);
  const sprite = useMemo(makeSprite, []);
  const { positions, speeds } = useMemo(() => {
    const p = new Float32Array(COUNT * 3);
    const s = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      p[i * 3] = (Math.random() - 0.5) * 12;
      p[i * 3 + 1] = (Math.random() - 0.5) * 7;
      p[i * 3 + 2] = (Math.random() - 0.5) * 4;
      s[i] = 0.12 + Math.random() * 0.35;
    }
    return { positions: p, speeds: s };
  }, []);

  useFrame(({ clock, pointer }, dt) => {
    const arr = pts.current!.geometry.attributes.position.array as Float32Array;
    const t = clock.getElapsedTime();
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3 + 1] += speeds[i] * dt;
      arr[i * 3] += Math.sin(t * 0.6 + i) * 0.002;
      if (arr[i * 3 + 1] > 3.6) arr[i * 3 + 1] = -3.6;
    }
    pts.current!.geometry.attributes.position.needsUpdate = true;
    group.current!.rotation.y += (pointer.x * 0.12 - group.current!.rotation.y) * 0.04;
    group.current!.rotation.x += (-pointer.y * 0.06 - group.current!.rotation.x) * 0.04;
  });

  return (
    <group ref={group}>
      <points ref={pts}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial map={sprite} size={0.16} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.9} />
      </points>
    </group>
  );
};

export default function HomeEmbers() {
  const { ref, active } = useActiveFrames<HTMLDivElement>();
  return (
    <div ref={ref} aria-hidden className="absolute inset-0 z-[15] pointer-events-none">
      <Canvas
        camera={{ position: [0, 0, 6], fov: 50 }}
        dpr={1}
        frameloop={active ? 'always' : 'never'}
        gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
        style={{ background: 'transparent', pointerEvents: 'none' }}
        eventSource={typeof document !== 'undefined' ? document.body : undefined}
      >
        <Motes />
      </Canvas>
    </div>
  );
}
