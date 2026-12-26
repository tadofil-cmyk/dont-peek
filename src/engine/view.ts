import type { GameConfig } from './config';
import { getWindowComposition } from './engine';
import type {
  Card,
  GameEvent,
  GameState,
  Item,
  ItemType,
  Knowledge,
  LogEntry,
  Phase,
  RoundActivity,
  RoundResult,
  TurnState,
  Visibility,
} from './types';

export interface PublicPlayerView {
  id: number;
  name: string;
  isHuman: boolean;
  portrait: string;
  sanity: number;
  alive: boolean;
  handCount: number;
  hand: Card[] | null; // iba pre samotného pozorovateľa
  table: Card[];
  items: Item[];
}

export interface PlayerView {
  viewerId: number;
  config: GameConfig;
  players: PublicPlayerView[];
  me: PublicPlayerView;
  deckCount: number;
  market: Card[];
  discardCount: number;
  discardTop: Card | null;
  windowDeckCount: number;
  windowMonsters: number;
  windowEmpty: number;
  availableItems: ItemType[];
  round: number;
  turn: number;
  current: number;
  phase: Phase;
  turnState: TurnState;
  knowledge: Knowledge;
  activity: RoundActivity;
  roundResult: RoundResult | null;
  winner: number | null;
  log: LogEntry[];
  events: GameEvent[];
}

function isVisibleTo(vis: Visibility, viewerId: number): boolean {
  return vis === 'all' || vis.includes(viewerId);
}

/**
 * Odfiltruje skryté informácie – používa UI aj AI boti.
 * Bot nikdy nevidí tajné ruky súperov, kartu Okna ani neznámy stav dverí.
 */
export function getPlayerView(state: GameState, viewerId: number): PlayerView {
  const players: PublicPlayerView[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    isHuman: p.isHuman,
    portrait: p.portrait,
    sanity: p.sanity,
    alive: p.alive,
    handCount: p.hand.length,
    hand: p.id === viewerId ? p.hand.map((c) => ({ ...c })) : null,
    table: p.table.map((c) => ({ ...c })),
    items: p.items.map((i) => ({ ...i })),
  }));

  const k = state.knowledge[viewerId];
  const spiedCopy: Knowledge['spied'] = {};
  for (const [kId, snap] of Object.entries(k.spied)) {
    spiedCopy[Number(kId)] = {
      round: snap.round,
      turn: snap.turn,
      cards: snap.cards.map((c) => ({ ...c })),
    };
  }

  const windowComp = getWindowComposition(state.config, state.round);

  return {
    viewerId,
    config: state.config,
    players,
    me: players[viewerId],
    deckCount: state.deck.length,
    market: state.market.map((c) => ({ ...c })),
    discardCount: state.discard.length,
    discardTop: state.discard.length > 0 ? { ...state.discard[state.discard.length - 1] } : null,
    windowDeckCount: state.windowDeck.length + (state.windowCard ? 1 : 0),
    windowMonsters: windowComp.monsters,
    windowEmpty: windowComp.empty,
    availableItems: [...state.availableItems],
    round: state.round,
    turn: state.turn,
    current: state.current,
    phase: state.phase,
    turnState: { ...state.turnState },
    knowledge: {
      window: k.window ? { ...k.window } : null,
      door: k.door,
      spied: spiedCopy,
    },
    activity: {
      sneakPeekers: [...state.activity.sneakPeekers],
      keyUsers: [...state.activity.keyUsers],
    },
    roundResult: state.roundResult ? structuredClone(state.roundResult) : null,
    winner: state.winner,
    log: state.log.filter((e) => isVisibleTo(e.visibleTo, viewerId)),
    events: state.events.filter((e) => isVisibleTo(e.visibleTo, viewerId)),
  };
}
