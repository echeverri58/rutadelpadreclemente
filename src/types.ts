export type GameScreen = 'title' | 'intro' | 'map' | 'playing' | 'gameover' | 'victory';

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6;

export interface Resources {
  vida: number;         // 0..100 (Vida / Ánimo)
  comida: number;       // 0..100 (Comida)
  herramientas: number; // 0..100 (Herramientas)
}

export interface CampaignState {
  completedLevels: number[];
  currentNode: number;
  score: number;
  resources: Resources;
  partyNormX: number;
  partyNormY: number;
}

export interface WindowGameState {
  screen: GameScreen;
  score: number;
  lives: number;
  level: number;
  completedLevels: number[];
  resources: Resources;
  player: { x: number; y: number } | null;
}

export interface GameHandle {
  state: WindowGameState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  enterLevel(levelId: LevelId): void;
  completeCurrentLevel(): void;
  unlockAll(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}

export const INITIAL_CAMPAIGN: CampaignState = {
  completedLevels: [],
  currentNode: 1,
  score: 0,
  resources: {
    vida: 90,
    comida: 80,
    herramientas: 75,
  },
  partyNormX: 0.165,
  partyNormY: 0.205,
};

export const campaign: CampaignState = {
  completedLevels: [],
  currentNode: 1,
  score: 0,
  resources: { ...INITIAL_CAMPAIGN.resources },
  partyNormX: INITIAL_CAMPAIGN.partyNormX,
  partyNormY: INITIAL_CAMPAIGN.partyNormY,
};

export function resetCampaign(): void {
  campaign.completedLevels = [];
  campaign.currentNode = 1;
  campaign.score = 0;
  campaign.resources = { ...INITIAL_CAMPAIGN.resources };
  campaign.partyNormX = INITIAL_CAMPAIGN.partyNormX;
  campaign.partyNormY = INITIAL_CAMPAIGN.partyNormY;
}

export function clampResource(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function isLevelUnlocked(id: LevelId): boolean {
  if (id === 1) return true;
  if (id <= 5) return campaign.completedLevels.includes(id - 1);
  // Meta CM. SAN LUIS unlocks once all 5 levels are completed
  return [1, 2, 3, 4, 5].every((n) => campaign.completedLevels.includes(n));
}

export function markLevelComplete(id: number, bonusScore: number): void {
  if (!campaign.completedLevels.includes(id)) {
    campaign.completedLevels.push(id);
    campaign.completedLevels.sort((a, b) => a - b);
  }
  campaign.score += bonusScore;
  if (id < 5) {
    campaign.currentNode = Math.max(campaign.currentNode, id + 1);
  } else if (id === 5) {
    campaign.currentNode = 6;
  }
}
