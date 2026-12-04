import React, { useRef, useState } from 'react';
import { Check, Trash2, Undo2 } from 'lucide-react';
import type { BaseMarker } from '../types/warCouncil';
import { MARKER_GLOSSARY } from '../data/markerGlossary';

const PALETTE = [
  'Town Hall', 'Cannon', 'Archer Tower', 'Mortar', 'Wizard Tower', 'Air Defense', 'Bomb Tower',
  'Hidden Tesla', 'X-Bow', 'Inferno Tower', 'Scattershot', 'Eagle Artillery', 'Air Sweeper', 'Storage', 'Clan Castle range',
];

interface Props {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  initial?: BaseMarker[];
  onDone: (markers: BaseMarker[]) => void;
  onCancel: () => void;
}

/** Tap the picture to drop each building. Works with no AI, so a plan is possible without a key. */
export const ManualPlacer: React.FC<Props> = ({ imageUrl, imageWidth, imageHeight, initial = [], onDone, onCancel }) => {
  const [markers, setMarkers] = useState<BaseMarker[]>(initial);
  const [kind, setKind] = useState<string>('Cannon');
  const [selected, setSelected] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dragging = useRef<string | null>(null);
  const moved = useRef(false);

  const norm = (clientX: number, clientY: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.max(0.02, Math.min(0.98, (clientX - r.left) / r.width)), y: Math.max(0.02, Math.min(0.98, (clientY - r.top) / r.height)) };
  };

  const addAt = (e: React.PointerEvent) => {
    if (dragging.current) return;
    const { x, y } = norm(e.clientX, e.clientY);
    const m: BaseMarker = { id: `hand-${Date.now()}-${markers.length}`, type: kind, x: +x.toFixed(3), y: +y.toFixed(3), confidence: 'Verified', note: 'Placed by hand' };
    setMarkers((list) => [...list.filter((k) => !(kind === 'Town Hall' && k.type === 'Town Hall')), m]);
    setSelected(m.id);
  };

  const enough = markers.length >= 3;
  const code = (t: string) => MARKER_GLOSSARY[t]?.code ?? t.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#59473A]">
        Pick a building type, then tap its place on the photo. Drag a circle to move it. Add at least 3 (the Town Hall and the main defenses matter most).
      </p>

      <div role="group" aria-label="Building type" className="flex flex-wrap gap-1.5">
        {PALETTE.map((t) => (
          <button key={t} type="button" aria-pressed={kind === t} onClick={() => setKind(t)} className={`px-2.5 py-1.5 rounded-lg border-2 text-xs font-bold ${kind === t ? 'bg-[#2A1B0E] text-[#F6E7BE] border-[#2A1B0E]' : 'bg-white border-[#D9C7AE]'}`}>
            <span className="font-mono mr-1">{code(t)}</span>{MARKER_GLOSSARY[t]?.full.split(' (')[0] ?? t}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        onPointerDown={(e) => { if ((e.target as HTMLElement).dataset.marker) return; addAt(e); }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          moved.current = true;
          const { x, y } = norm(e.clientX, e.clientY);
          setMarkers((list) => list.map((m) => (m.id === dragging.current ? { ...m, x: +x.toFixed(3), y: +y.toFixed(3) } : m)));
        }}
        onPointerUp={() => { dragging.current = null; }}
        onPointerCancel={() => { dragging.current = null; }}
        className="relative touch-none select-none rounded-xl overflow-hidden bg-[#232642] cursor-crosshair"
        style={{ aspectRatio: `${imageWidth} / ${imageHeight}`, maxHeight: 460, margin: '0 auto' }}
        aria-label="Enemy base photo. Tap to place the selected building."
      >
        <img src={imageUrl} alt="Enemy base" className="absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />
        {markers.map((m) => (
          <button
            key={m.id}
            type="button"
            data-marker="1"
            aria-label={`${m.type}, tap to select, drag to move`}
            onPointerDown={(e) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); dragging.current = m.id; moved.current = false; setSelected(m.id); }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#1A1C30]/90 text-white border-2 text-xs font-bold flex items-center justify-center shadow touch-none ${selected === m.id ? 'border-[#F2B154] ring-2 ring-[#F2B154]' : 'border-[#FFFBF4]'}`}
            style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, minHeight: 0 }}
          >
            {code(String(m.type))}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{markers.length} placed</span>
        <button type="button" onClick={() => { setMarkers((l) => l.slice(0, -1)); setSelected(null); }} disabled={!markers.length} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border-2 border-[#D9C7AE] bg-white font-bold disabled:opacity-40">
          <Undo2 className="w-4 h-4" /> Undo last
        </button>
        <button type="button" onClick={() => { setMarkers((l) => l.filter((m) => m.id !== selected)); setSelected(null); }} disabled={!selected} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border-2 border-[#D9C7AE] bg-white font-bold disabled:opacity-40">
          <Trash2 className="w-4 h-4" /> Remove selected
        </button>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-3 rounded-2xl bg-[#FFFBF4] border-2 border-[#D9C7AE] font-bold text-sm">Back</button>
        <button type="button" disabled={!enough} onClick={() => onDone(markers)} className="canyon-btn flex-1 px-5 py-3 rounded-2xl bg-[#157370] disabled:opacity-50 text-white font-display font-bold flex items-center justify-center gap-2">
          <Check className="w-5 h-5" /> {enough ? 'Use these buildings' : `Place ${3 - markers.length} more`}
        </button>
      </div>
    </div>
  );
};
