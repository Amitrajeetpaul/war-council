import type { KnowledgeEntry, PlayerData, ScoutReport } from '../types/warCouncil';
import { scoutBaseWithHawk } from './api';
import { retrieveKnowledgeForAgent, validateCitations } from './retrieval';

/** Run Hawk on an image and return a ScoutReport (shared by Guided mode). */
export async function runHawkScout(params: {
  imageDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  playerData: PlayerData;
  knowledgeBase: KnowledgeEntry[];
}): Promise<ScoutReport> {
  const hawkEntries = retrieveKnowledgeForAgent({
    agentId: 'hawk',
    query:
      'Cannon Mortar Archer Tower Wizard Tower Air Defense Scattershot Inferno Tower Eagle Artillery Clan Castle',
    entries: params.knowledgeBase,
    townHall: params.playerData.townHall,
    isDemoMode: false,
    limit: 8,
  });
  const result = await scoutBaseWithHawk({
    imageDataUrl: params.imageDataUrl,
    townHall: params.playerData.townHall,
    knowledgeEntries: hawkEntries,
  });
  const { valid } = validateCitations(result.citations ?? [], hawkEntries);
  return {
    imageDataUrl: params.imageDataUrl,
    imageWidth: params.imageWidth,
    imageHeight: params.imageHeight,
    markers: (result.markers ?? []).map((m, idx) => ({
      id: m.id || `hawk-${idx + 1}`,
      type: m.type || 'Other Defence',
      x: Math.max(0.02, Math.min(0.98, Number(m.x) || 0.5)),
      y: Math.max(0.02, Math.min(0.98, Number(m.y) || 0.5)),
      confidence: m.confidence === 'Unsure' ? ('Unsure' as const) : ('Estimated' as const),
      note: m.note || '',
    })),
    weakSides: result.weakSides ?? [],
    unclearAreas: result.unclearAreas ?? [],
    citations: valid,
    confirmedByUser: false,
  };
}
