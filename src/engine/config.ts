export const APP_VERSION = '1.12';

// Ladiace konštanty – GDD kap. 15.1
export interface GameConfig {
  startSanity: number;
  maxSanity: number;
  cardsPerRoundStart: number;
  marketSize: number;
  cardActionsPerTurn: number;
  handLimit: number;
  windowMonsters: number;
  windowEmpty: number;
  sneakPeekCost: number;
  /** Sneak Peek je povolený len pri Sanity >= tejto hodnote. */
  sneakPeekMinSanity: number;
  peekEmptyLoss: number;
  peekMonsterLoss: number;
  kickEmptyLoss: number;
  kickMonsterLoss: number;
  maxUniversalsPerCombo: number;
  botBluffChance: number;
  /** Sekera nezrazí Sanity pod túto hodnotu (0 = len na úroveň hráča). */
  axeFloor: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  startSanity: 7,
  maxSanity: 7,
  cardsPerRoundStart: 2,
  marketSize: 3,
  cardActionsPerTurn: 2,
  handLimit: 6,
  windowMonsters: 2,
  windowEmpty: 4,
  sneakPeekCost: 1,
  sneakPeekMinSanity: 2,
  peekEmptyLoss: 1,
  peekMonsterLoss: 4,
  kickEmptyLoss: 2,
  kickMonsterLoss: 4,
  maxUniversalsPerCombo: 2,
  botBluffChance: 0.2,
  axeFloor: 0,
};
