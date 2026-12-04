import React from 'react';

/** Soft painted-kingdom backdrop for every screen except Home. Pale veil keeps dark text readable. */
export const CanyonBackdrop: React.FC = () => (
  <div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
    <div
      className="absolute -inset-4 bg-cover bg-center"
      style={{ backgroundImage: "url('/assets/environments/kingdom-home.webp')", filter: 'blur(3px) saturate(0.9)' }}
    />
    <div
      className="absolute inset-0"
      style={{ background: 'linear-gradient(180deg, rgba(248,241,230,0.90) 0%, rgba(248,238,222,0.82) 55%, rgba(244,226,200,0.78) 100%)' }}
    />
  </div>
);
