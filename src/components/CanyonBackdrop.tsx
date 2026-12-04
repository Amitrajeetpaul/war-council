import React from 'react';

/** The painted kingdom, shown clearly behind every screen except Home (which draws its own). */
export const CanyonBackdrop: React.FC = () => (
  <div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
    <div
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: "url('/assets/environments/kingdom-home.webp')" }}
    />
    <div
      className="absolute inset-0"
      style={{ background: 'linear-gradient(180deg, rgba(18,22,40,0.28) 0%, rgba(18,22,40,0.08) 45%, rgba(18,22,40,0.32) 100%)' }}
    />
  </div>
);
