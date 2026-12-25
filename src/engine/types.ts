import type { GameConfig } from './config';

export type Color = 'blue' | 'red' | 'green' | 'yellow';
export type SpecialKind = 'rotation' | 'steal' | 'spy' | 'universal';

export interface NumberCard {
  id: string;
  kind: 'number';
  color: Color;
  value: number;
}
export interface SpecialCard {
  id: string;
  kind: SpecialKind;
}
export type Card = NumberCard | SpecialCard;

export type WindowCard = 'monster' | 'empty';
export type ItemType = 'flashlight' | 'key' | 'boot' | 'axe' | 'barricade';
export interface Item {
  id: string;
  type: ItemType;
}
export type DoorState = 'locked' | 'unlocked';
export type DoorKnowledge = DoorState | 'unknown';

export interface Player {
  id: number;
  name: string;
  isHuman: boolean;
  portrait: string;
  sanity: number;
  alive: boolean;
  hand: Card[];
  table: Card[];
  items: Item[];
}

export interface SpySnapshot {
  cards: Card[];
  round: number;
  turn: number;
}

export interface Knowledge {
  window: { card: WindowCard; stale: boolean } | null;
  door: DoorKnowledge;
  spied: Record<number, SpySnapshot>;
}

export type Visibility = 'all' | number[];
export type LogKind = 'info' | 'danger' | 'private' | 'round' | 'good';

export interface LogEntry {
  id: number;
  text: string;
  kind: LogKind;
  visibleTo: Visibility;
  round: number;
}

export type GameEventBody =
  | { type: 'roundStart' }
  | { type: 'draw'; player: number; source: 'deck' | 'market'; card?: Card }
  | { type: 'layDown'; player: number }
  | { type: 'sneakPeek'; player: number }
  | { type: 'sneakPeekResult'; player: number; card: WindowCard }
  | { type: 'rotation'; player: number }
  | { type: 'steal'; player: number; target: number }
  | { type: 'stealResult'; player: number; target: number; card: Card }
  | { type: 'spy'; player: number; target: number }
  | { type: 'spyResult'; player: number; target: number; cards: Card[] }
  | { type: 'craft'; player: number; item: ItemType }
  | { type: 'key'; player: number }
  | { type: 'keyResult'; player: number; door: DoorState }
  | { type: 'kickFail'; player: number; target: number }
  | { type: 'axe'; player: number; level: number; affected: number[] }
  | { type: 'axeBreakBarricade'; player: number; target: number }
  | { type: 'overflow'; player: number }
  | { type: 'roundEnd' }
  | { type: 'eliminated'; player: number };

export type GameEvent = GameEventBody & { seq: number; visibleTo: Visibility };

export interface RoundResult {
  kind: 'peek' | 'kick' | 'nobody';
  round: number;
  victim: number | null;
  kicker: number | null;
  window: WindowCard;
  sanityLoss: number;
  flashlightUsed: boolean;
  barricaded: number[];
  eliminated: number[];
}

export type Phase = 'draw' | 'main' | 'overflow' | 'roundEnd' | 'gameOver';

export interface TurnState {
  cardActions: number;
  sneakPeeked: boolean;
  crafted: boolean;
}

export interface RoundActivity {
  sneakPeekers: number[];
  keyUsers: number[];
}

export interface GameState {
  config: GameConfig;
  players: Player[];
  deck: Card[];
  market: Card[];
  discard: Card[];
  windowDeck: WindowCard[];
  windowCard: WindowCard | null;
  availableItems: ItemType[];
  door: DoorState;
  knowledge: Record<number, Knowledge>;
  round: number;
  turn: number;
  current: number;
  roundStarter: number;
  phase: Phase;
  turnState: TurnState;
  activity: RoundActivity;
  roundResult: RoundResult | null;
  winner: number | null;
  log: LogEntry[];
  events: GameEvent[];
  seq: number;
  rng: number;
  nextItemId: number;
}

export type Action =
  | { type: 'DRAW_DECK' }
  | { type: 'DRAW_MARKET'; cardId: string }
  | { type: 'LAY_DOWN'; cardId: string }
  | { type: 'PLAY_ROTATION'; cardId: string }
  | { type: 'PLAY_STEAL'; cardId: string; target: number }
  | { type: 'PLAY_SPY'; cardId: string; target: number }
  | { type: 'SNEAK_PEEK' }
  | { type: 'CRAFT'; cardIds: string[]; item: ItemType }
  | { type: 'USE_KEY'; itemId: string; lock: boolean }
  | { type: 'USE_BOOT'; itemId: string; target: number }
  | { type: 'USE_AXE'; itemId: string; mode: 'equalize' }
  | { type: 'USE_AXE'; itemId: string; mode: 'breakBarricade'; target: number }
  | { type: 'END_TURN' }
  | { type: 'NEXT_ROUND' };
