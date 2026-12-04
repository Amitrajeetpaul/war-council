import React from 'react';

/**
 * Light "Canyon Kingdom" backdrop for every screen except Home (which has the 3D camp).
 * Pure CSS/SVG so it costs nothing at runtime. Kept pale so dark text stays readable.
 */
export const CanyonBackdrop: React.FC = () => (
  <div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
    {/* Sunset sky */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'linear-gradient(180deg, #F8F1E6 0%, #F8E7D1 38%, #F5D3AE 72%, #EBB98F 100%)',
      }}
    />
    {/* Sun glow */}
    <div
      className="absolute -top-24 right-[8%] w-[520px] h-[520px] rounded-full"
      style={{ background: 'radial-gradient(circle, rgba(255,214,150,0.65) 0%, rgba(255,214,150,0) 68%)' }}
    />
    {/* Drifting clouds */}
    <div className="canyon-cloud absolute top-[14%] left-[-10%] w-[340px] h-[70px] rounded-full bg-white/45 blur-2xl" />
    <div className="canyon-cloud canyon-cloud-slow absolute top-[30%] right-[-8%] w-[420px] h-[80px] rounded-full bg-white/35 blur-2xl" />

    {/* Mesa silhouettes (far to near) */}
    <svg className="absolute bottom-0 left-0 w-full h-[46vh] min-h-[220px]" viewBox="0 0 1440 400" preserveAspectRatio="none">
      <path
        d="M0 400V250l70-8 40-52h120l30 36h90l44-60h150l36 44h120l48-70h160l36 52h118l60-40h130l54 62h100l56-26v212z"
        fill="#E6B894"
        fillOpacity="0.55"
      />
      <path
        d="M0 400V300l90-14 34-46h150l28 38h110l40-54h170l30 42h140l52-62h130l32 48h120l54-34h140l62 52h70v230z"
        fill="#D49670"
        fillOpacity="0.5"
      />
      <path
        d="M0 400V336l110-10 40-36h170l34 30h130l36-42h160l42 34h150l40-48h130l46 40h130l60-26h110l44 28V400z"
        fill="#B8624B"
        fillOpacity="0.38"
      />
    </svg>
  </div>
);
