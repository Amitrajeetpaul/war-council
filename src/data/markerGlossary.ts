/** Plain-language meaning (and full form) of every marker the scout can place. */
export const MARKER_GLOSSARY: Record<string, { code: string; full: string; meaning: string }> = {
  'Town Hall': { code: 'TH', full: 'Town Hall', meaning: 'The base headquarters. Destroying it gives a star in most battles.' },
  Cannon: { code: 'CN', full: 'Cannon', meaning: 'Shoots ground troops only. Cannot hit flying troops.' },
  Mortar: { code: 'MT', full: 'Mortar', meaning: 'Slow splash damage on ground troops. Weak up close, so keep troops spread out.' },
  'Archer Tower': { code: 'AT', full: 'Archer Tower', meaning: 'Long-range tower that hits both ground and flying troops.' },
  'Wizard Tower': { code: 'WT', full: 'Wizard Tower', meaning: 'Splash damage on ground and air. Dangerous to bunched-up small troops.' },
  'Air Defense': { code: 'AD', full: 'Air Defense', meaning: 'Shoots flying troops only (Balloons, Dragons). Ground troops are safe from it.' },
  'Bomb Tower': { code: 'BT', full: 'Bomb Tower', meaning: 'Ground splash defence that explodes when destroyed.' },
  'Hidden Tesla': { code: 'HT', full: 'Hidden Tesla', meaning: 'Hides until troops get close, so unseen spots are risky.' },
  Scattershot: { code: 'SC', full: 'Scattershot', meaning: 'Strong splash defence that hits ground and air.' },
  'Inferno Tower': { code: 'IT', full: 'Inferno Tower', meaning: 'Burns one target harder the longer it stays on it. Best answered with many cheap troops.' },
  'Eagle Artillery': { code: 'EA', full: 'Eagle Artillery', meaning: 'Huge range, big splash. Wakes up once enough troops are deployed.' },
  Monolith: { code: 'ML', full: 'Monolith', meaning: 'Very high damage defence that hurts high-health troops most.' },
  'X-Bow': { code: 'XB', full: 'X-Bow', meaning: 'Fast long-range tower that can hit ground (and sometimes air).' },
  'Air Sweeper': { code: 'AS', full: 'Air Sweeper', meaning: 'Blows flying troops backwards, wasting their time.' },
  Storage: { code: 'ST', full: 'Storage (Gold / Elixir / Dark Elixir)', meaning: 'Holds the loot you win. Goblins love these.' },
  'Clan Castle range': { code: 'CC', full: 'Clan Castle', meaning: 'Defending troops come out when you get close. The ring is where they wake up.' },
  'Trap Risk Zone': { code: 'TR', full: 'Trap Risk Zone', meaning: 'A spot where traps are likely. This is a guess, not something we can see.' },
  'Other Defence': { code: '??', full: 'Other defence', meaning: 'Something defensive the scout could not name exactly.' },
};

export const CONFIDENCE_PLAIN: Record<string, string> = {
  Estimated: 'Scout is fairly sure',
  Unsure: 'Hard to see, please check',
  Verified: 'You confirmed it',
};
