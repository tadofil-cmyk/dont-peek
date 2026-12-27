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
  | { type: 'stealResult'; player: number; target: number; card: Card; givenCard: Card }
  | { type: 'spy'; player: number; target: number }
  | { type: 'spyResult'; player: number; target: number; cards: Card[] }
  | { type: 'craft'; player: number; item: ItemType }
  | { type: 'key'; player: number }
  | { type: 'keyResult'; player: number; door: DoorState }
  | { type: 'kickFail'; player: number; target: number }
  | { type: 'axe'; player: number; level: number; affected: number[] }
  | { type: 'axeBreakBarricade'; player: number; target: number }
  | { type: 'discardExcess'; player: number; cards: Card[] }
  | { type: 'roundEnd' }
  | { type: 'eliminated'; player: number };

export type GameEvent = GameEventBody & { seq: number; visibleTo: Visibility };

export interface RoundPlayerSummary {
  playerId: number;
  name: string;
  /** Či bol hráč nažive v momente vyhodnotenia konca kola. */
  wasAlive: boolean;
  /** Celkové body hráča za kolo (vyložené karty na stole) pri vyhodnotení. */
  score: number;
  /** Sanity pred vyhodnotením poškodenia na konci kola. */
  sanityBefore: number;
  /** Sanity po vyhodnotení poškodenia na konci kola. */
  sanityAfter: number;
  /** Poškodenie (strata Sanity) utŕžené pri tomto vyhodnotení (0 ak žiadne). */
  damage: number;
  /** Či hráč čelil oknu (Peek / Kick Out). */
  isVictim: boolean;
  /** Či hráča ochránila Barikáda pri Peeku. */
  barricaded: boolean;
  /** Či hráč použil Baterku proti prázdnemu oknu. */
  flashlightUsed: boolean;
  /** Či bol hráč vyradený práve týmto vyhodnotením. */
  eliminated: boolean;
}

export interface RoundResult {
  kind: 'peek' | 'kick';
  round: number;
  /** Primárna obeť (prvá zo zoznamu `victims`, zachované pre spätnú kompatibilitu). */
  victim: number | null;
  /** Všetky obete kola (viac hráčov pri remíze na spúšťacom najnižšom skóre). */
  victims: number[];
  /** Najnižšie spúšťacie skóre pri Peeku (null pri Kick Out). */
  triggeringScore: number | null;
  kicker: number | null;
  window: WindowCard;
  /** Plná strata Sanity aplikovaná na nechránenú obeť (pri remíze dostáva každý plnú hodnotu). */
  sanityLoss: number;
  /** Či aspoň jedna obeť použila Baterku. */
  flashlightUsed: boolean;
  /** Hráči, ktorým Baterka znegovala stratu pri prázdnom okne. */
  flashlightUsers: number[];
  barricaded: number[];
  eliminated: number[];
  /** Kompletný prehľad skóre a poškodenia všetkých hráčov za toto kolo. */
  playerSummaries: RoundPlayerSummary[];
}

export type Phase = 'draw' | 'main' | 'discard' | 'roundEnd' | 'gameOver';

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
  | { type: 'PLAY_STEAL'; cardId: string; target: number; giveCardId: string }
  | { type: 'PLAY_SPY'; cardId: string; target: number }
  | { type: 'SNEAK_PEEK' }
  | { type: 'CRAFT'; cardIds: string[]; item: ItemType }
  | { type: 'USE_KEY'; itemId: string; lock: boolean }
  | { type: 'USE_BOOT'; itemId: string; target: number }
  | { type: 'USE_AXE'; itemId: string; mode: 'equalize' }
  | { type: 'USE_AXE'; itemId: string; mode: 'breakBarricade'; target: number }
  | { type: 'END_TURN' }
  | { type: 'DISCARD_EXCESS'; cardIds: string[] }
  | { type: 'CANCEL_DISCARD' }
  | { type: 'NEXT_ROUND' };
