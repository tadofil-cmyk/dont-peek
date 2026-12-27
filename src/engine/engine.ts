import {
  ALL_ITEMS,
  cardLabel,
  cardPoints,
  createDeck,
  isCraftableCard,
  ITEM_NAME,
  sumPoints,
  validRecipes,
  WINDOW_NAME,
} from './cards';
import { DEFAULT_CONFIG, type GameConfig } from './config';
import { makeRng, shuffleInPlace, stepRandom } from './rng';
import type {
  Action,
  Card,
  GameEventBody,
  GameState,
  ItemType,
  Knowledge,
  LogKind,
  Player,
  RoundPlayerSummary,
  Visibility,
  WindowCard,
} from './types';

export const PORTRAIT_IDS = ['player', 'detective', 'widow', 'priest', 'guard'] as const;
export type PortraitId = (typeof PORTRAIT_IDS)[number];

export interface CharacterRole {
  id: PortraitId;
  name: string;
}

export const CHARACTER_ROLES: CharacterRole[] = [
  { id: 'player', name: 'Detektív' },
  { id: 'detective', name: 'Inšpektor' },
  { id: 'widow', name: 'Vdova' },
  { id: 'priest', name: 'Kňaz' },
  { id: 'guard', name: 'Strážnik' },
];

export const ROLE_NAME_BY_PORTRAIT: Record<PortraitId, string> = {
  player: 'Detektív',
  detective: 'Inšpektor',
  widow: 'Vdova',
  priest: 'Kňaz',
  guard: 'Strážnik',
};

export interface BotPreset {
  name: string;
  portrait: PortraitId;
}

export const BOT_PRESETS: BotPreset[] = CHARACTER_ROLES.filter((r) => r.id !== 'player').map(
  (r) => ({ name: r.name, portrait: r.id }),
);

export function normalizePortrait(portrait?: string): PortraitId {
  if (portrait && PORTRAIT_IDS.includes(portrait as PortraitId)) {
    return portrait as PortraitId;
  }
  return 'player';
}

export function getRoleName(portrait: string): string {
  if (portrait in ROLE_NAME_BY_PORTRAIT) {
    return ROLE_NAME_BY_PORTRAIT[portrait as PortraitId];
  }
  return ROLE_NAME_BY_PORTRAIT.player;
}

export function getRemainingBotRoles(takenPortraits: Iterable<string>, count: number): CharacterRole[] {
  const taken = new Set(takenPortraits);
  const available = CHARACTER_ROLES.filter((r) => !taken.has(r.id));
  const result: CharacterRole[] = [];
  for (let i = 0; i < count; i++) {
    const role = available[i] ?? CHARACTER_ROLES[i % CHARACTER_ROLES.length];
    result.push(role);
  }
  return result;
}

export interface PlayerSlot {
  isHuman: boolean;
  portrait: string;
}

export interface CreateGameOptions {
  playerCount?: number;
  /** Explicitný zoznam hráčov (pre online multiplayer s viacerými ľuďmi a voliteľnými botmi). */
  players?: PlayerSlot[];
  seed?: number;
  config?: Partial<GameConfig>;
  /** Pre simulácie: všetci hráči sú boti. */
  allBots?: boolean;
}

function cloneState(state: GameState): GameState {
  const knowledge: Record<number, Knowledge> = {};
  for (const [k, v] of Object.entries(state.knowledge)) {
    const spied: Knowledge['spied'] = {};
    for (const [sk, sv] of Object.entries(v.spied)) {
      spied[Number(sk)] = { round: sv.round, turn: sv.turn, cards: sv.cards.slice() };
    }
    knowledge[Number(k)] = {
      window: v.window ? { ...v.window } : null,
      door: v.door,
      spied,
    };
  }
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.slice(),
      table: p.table.slice(),
      items: p.items.slice(),
    })),
    deck: state.deck.slice(),
    market: state.market.slice(),
    discard: state.discard.slice(),
    windowDeck: state.windowDeck.slice(),
    availableItems: state.availableItems.slice(),
    knowledge,
    turnState: { ...state.turnState },
    activity: {
      sneakPeekers: state.activity.sneakPeekers.slice(),
      keyUsers: state.activity.keyUsers.slice(),
    },
    roundResult: state.roundResult ? structuredClone(state.roundResult) : null,
    log: state.log.slice(),
    events: state.events.slice(),
  };
}

function randOf(s: GameState): () => number {
  return () => stepRandom(s);
}

function pushLog(
  s: GameState,
  text: string,
  kind: LogKind = 'info',
  visibleTo: Visibility = 'all',
): void {
  s.log.push({ id: ++s.seq, text, kind, visibleTo, round: s.round });
  if (s.log.length > 150) s.log.splice(0, s.log.length - 150);
}

function pushEvent(s: GameState, body: GameEventBody, visibleTo: Visibility = 'all'): void {
  s.events.push({ ...body, seq: ++s.seq, visibleTo });
  if (s.events.length > 80) s.events.splice(0, s.events.length - 80);
}

function alivePlayers(s: GameState): Player[] {
  return s.players.filter((p) => p.alive);
}

function nextAliveId(s: GameState, fromId: number): number {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const id = (fromId + i) % n;
    if (s.players[id].alive) return id;
  }
  return fromId;
}

export function getWindowComposition(
  config: GameConfig,
  round: number,
): { monsters: number; empty: number } {
  const emptyReduction = round <= 1 ? 0 : round === 2 ? 1 : 2;
  return {
    monsters: config.windowMonsters,
    empty: Math.max(0, config.windowEmpty - emptyReduction),
  };
}

function buildWindowDeck(config: GameConfig, round: number, rand: () => number): WindowCard[] {
  const { monsters, empty } = getWindowComposition(config, round);
  const arr: WindowCard[] = [];
  for (let i = 0; i < monsters; i++) arr.push('monster');
  for (let i = 0; i < empty; i++) arr.push('empty');
  return shuffleInPlace(arr, rand);
}

function beginTurn(s: GameState): void {
  s.turn += 1;
  s.turnState = { cardActions: 0, sneakPeeked: false, crafted: false };
  s.phase = s.deck.length > 0 || s.market.length > 0 ? 'draw' : 'main';
}

function startRound(s: GameState): void {
  const rand = randOf(s);
  const relockAfterKick = s.roundResult?.kind === 'kick';
  s.round += 1;
  s.turn = 0;
  s.roundResult = null;
  s.activity = { sneakPeekers: [], keyUsers: [] };

  // Zložíme ťahací balíček zo všetkých kariet, ktoré nie sú v rukách žijúcich hráčov
  const heldIds = new Set<string>();
  for (const p of s.players) {
    if (p.alive) {
      for (const c of p.hand) heldIds.add(c.id);
    } else {
      p.hand = [];
    }
    p.table = [];
    p.items = [];
  }
  s.discard = [];
  s.deck = shuffleInPlace(
    createDeck().filter((c) => !heldIds.has(c.id)),
    rand,
  );

  // Každý žijúci hráč dostane 2 karty
  for (const p of alivePlayers(s)) {
    for (let i = 0; i < s.config.cardsPerRoundStart; i++) {
      if (s.deck.length > 0) p.hand.push(s.deck.pop()!);
    }
  }

  // Otvorená ponuka kariet (Market) – 3 karty lícom nahor vedľa ťahacieho balíčka
  s.market = [];
  for (let i = 0; i < s.config.marketSize; i++) {
    if (s.deck.length > 0) s.market.push(s.deck.pop()!);
  }

  // Stav dverí (s.door a knowledge[p.id].door) pretrváva medzi kolami,
  // okrem úspešného Kick Out (USE_BOOT), po ktorom sa dvere znova zamknú pre všetkých preživších.
  if (relockAfterKick) {
    s.door = 'locked';
    for (const p of alivePlayers(s)) {
      s.knowledge[p.id].door = 'locked';
    }
  }
  for (const p of s.players) {
    s.knowledge[p.id].window = null;
  }

  // Balíček Okna a spoločná ponuka predmetov na ploche
  s.windowDeck = buildWindowDeck(s.config, s.round, rand);
  s.windowCard = s.windowDeck.pop()!;
  s.availableItems = [...ALL_ITEMS];

  // Určíme začínajúceho hráča kola
  if (s.round === 1) {
    s.current = s.roundStarter;
  } else {
    s.roundStarter = nextAliveId(s, s.roundStarter);
    s.current = s.roundStarter;
  }

  pushLog(
    s,
    s.round === 1
      ? `--- Noc ${s.round} začína. Dvere sú zamknuté. Začína ${s.players[s.current].name}. ---`
      : relockAfterKick
        ? `--- Noc ${s.round} začína. Dvere sa po vykopnutí znova zamkli. Začína ${s.players[s.current].name}. ---`
        : `--- Noc ${s.round} začína. Začína ${s.players[s.current].name}. ---`,
    'round',
  );
  pushEvent(s, { type: 'roundStart' }, 'all');

  beginTurn(s);
}

export function createGame(options: CreateGameOptions = {}): GameState {
  const config: GameConfig = { ...DEFAULT_CONFIG, ...(options.config ?? {}) };
  const seed = options.seed ?? 1337;

  const players: Player[] = [];
  if (options.players && options.players.length > 0) {
    const trimmed = options.players.slice(0, 5);
    trimmed.forEach((slot, idx) => {
      const portrait = normalizePortrait(slot.portrait ?? PORTRAIT_IDS[idx % PORTRAIT_IDS.length]);
      players.push({
        id: idx,
        name: getRoleName(portrait),
        isHuman: slot.isHuman,
        portrait,
        sanity: config.startSanity,
        alive: true,
        hand: [],
        table: [],
        items: [],
      });
    });
    // Hra potrebuje minimálne 3 hráčov – chýbajúce miesta doplníme AI botmi
    if (players.length < 3) {
      const extraBots = getRemainingBotRoles(
        players.map((p) => p.portrait),
        3 - players.length,
      );
      for (const role of extraBots) {
        players.push({
          id: players.length,
          name: role.name,
          isHuman: false,
          portrait: role.id,
          sanity: config.startSanity,
          alive: true,
          hand: [],
          table: [],
          items: [],
        });
      }
    }
  } else {
    const count = Math.max(3, Math.min(5, options.playerCount ?? 4));
    const shuffledRoles = shuffleInPlace(
      [...CHARACTER_ROLES],
      makeRng((seed | 0) ^ 0x9e3779b9),
    );
    for (let i = 0; i < count; i++) {
      const role = shuffledRoles[i];
      players.push({
        id: i,
        name: role.name,
        isHuman: i === 0 && !options.allBots,
        portrait: role.id,
        sanity: config.startSanity,
        alive: true,
        hand: [],
        table: [],
        items: [],
      });
    }
  }
  const count = players.length;

  const knowledge: Record<number, Knowledge> = {};
  for (const p of players) {
    knowledge[p.id] = { window: null, door: 'locked', spied: {} };
  }

  const holder = { rng: seed | 0 };
  const firstStarter = Math.floor(stepRandom(holder) * count);

  const state: GameState = {
    config,
    players,
    deck: [],
    market: [],
    discard: [],
    windowDeck: [],
    windowCard: null,
    availableItems: [...ALL_ITEMS],
    door: 'locked',
    knowledge,
    round: 0,
    turn: 0,
    current: firstStarter,
    roundStarter: firstStarter,
    phase: 'main',
    turnState: { cardActions: 0, sneakPeeked: false, crafted: false },
    activity: { sneakPeekers: [], keyUsers: [] },
    roundResult: null,
    winner: null,
    log: [],
    events: [],
    seq: 0,
    rng: holder.rng,
    nextItemId: 1,
  };

  startRound(state);
  return state;
}

function consumeItem(player: Player, type: ItemType): boolean {
  const idx = player.items.findIndex((i) => i.type === type);
  if (idx === -1) return false;
  player.items.splice(idx, 1);
  return true;
}

function applySanityLoss(s: GameState, player: Player, amount: number): boolean {
  if (amount <= 0) return false;
  player.sanity = Math.max(0, player.sanity - amount);
  if (player.sanity === 0 && player.alive) {
    player.alive = false;
    s.discard.push(...player.hand, ...player.table);
    player.hand = [];
    player.table = [];
    player.items = [];
    pushLog(s, `${player.name} prišiel o posledný zvyšok rozumu a vypadáva z hry!`, 'danger');
    pushEvent(s, { type: 'eliminated', player: player.id }, 'all');
    return true;
  }
  return false;
}

function trimExcessHandsToLimit(s: GameState): void {
  const kindRank = (kind: Card['kind']): number => {
    if (kind === 'number') return 0;
    if (kind === 'universal') return 2;
    return 1;
  };
  for (const p of alivePlayers(s)) {
    const excess = p.hand.length - s.config.handLimit;
    if (excess <= 0) continue;
    const sorted = [...p.hand].sort((a, b) => {
      const diff = cardPoints(a) - cardPoints(b);
      if (diff !== 0) return diff;
      return kindRank(a.kind) - kindRank(b.kind);
    });
    const toDiscard = sorted.slice(0, excess);
    const discardIds = new Set(toDiscard.map((c) => c.id));
    p.hand = p.hand.filter((c) => !discardIds.has(c.id));
    s.discard.push(...toDiscard);
    const word =
      excess === 1 ? 'prebytočnú kartu' : excess >= 2 && excess <= 4 ? 'prebytočné karty' : 'prebytočných kariet';
    pushLog(
      s,
      `${p.name} po ukončení noci odhodil ${excess} ${word} do limitu ${s.config.handLimit} (${toDiscard.map(cardLabel).join(', ')}).`,
      'info',
      'all',
    );
    pushEvent(s, { type: 'discardExcess', player: p.id, cards: toDiscard }, 'all');
  }
}

function finishRound(s: GameState): void {
  // Všetky vyložené karty a predmety zanikajú; karty v ruke ostávajú
  for (const p of s.players) {
    s.discard.push(...p.table);
    p.table = [];
    p.items = [];
    s.knowledge[p.id].window = null;
  }
  if (s.market.length > 0) {
    s.discard.push(...s.market);
    s.market = [];
  }
  if (s.windowCard) {
    s.windowDeck.push(s.windowCard);
    s.windowCard = null;
  }

  pushEvent(s, { type: 'roundEnd' }, 'all');

  const survivors = alivePlayers(s);
  if (survivors.length <= 1) {
    s.phase = 'gameOver';
    s.winner = survivors[0]?.id ?? null;
    if (s.winner !== null) {
      pushLog(s, `Hra skončila! Víťazom je ${s.players[s.winner].name}.`, 'good');
    } else {
      pushLog(s, 'Hra skončila bez preživších.', 'danger');
    }
  } else {
    s.phase = 'roundEnd';
  }
}

function buildRoundPlayerSummaries(
  s: GameState,
  info: {
    aliveBefore: Set<number>;
    scoresBefore: Map<number, number>;
    sanityBefore: Map<number, number>;
    victims: Set<number>;
    barricaded: Set<number>;
    flashlightUsers: Set<number>;
    damageByPlayer: Map<number, number>;
    eliminated: Set<number>;
  },
): RoundPlayerSummary[] {
  return s.players.map((p) => {
    const wasAlive = info.aliveBefore.has(p.id);
    return {
      playerId: p.id,
      name: p.name,
      wasAlive,
      score: info.scoresBefore.get(p.id) ?? 0,
      sanityBefore: info.sanityBefore.get(p.id) ?? p.sanity,
      sanityAfter: p.sanity,
      damage: info.damageByPlayer.get(p.id) ?? 0,
      isVictim: info.victims.has(p.id),
      barricaded: info.barricaded.has(p.id),
      flashlightUsed: info.flashlightUsers.has(p.id),
      eliminated: info.eliminated.has(p.id),
    };
  });
}

function resolvePeek(s: GameState): void {
  const windowCard = s.windowCard!;

  const aliveBefore = new Set<number>();
  const scoresBefore = new Map<number, number>();
  const sanityBefore = new Map<number, number>();
  for (const p of s.players) {
    sanityBefore.set(p.id, p.sanity);
    if (p.alive) {
      aliveBefore.add(p.id);
      scoresBefore.set(p.id, sumPoints(p.table));
    } else {
      scoresBefore.set(p.id, 0);
    }
  }

  // Zoskupíme žijúcich hráčov podľa skóre od najnižšieho po najvyššie.
  // Pri remíze na spúšťacom (najnižšom nebarikádovanom) skóre dostávajú VŠETCI remizujúci
  // plné poškodenie súčasne (poškodenie sa nedelí).
  const alive = alivePlayers(s);
  const distinctScores = Array.from(
    new Set(alive.map((p) => scoresBefore.get(p.id)!)),
  ).sort((a, b) => a - b);

  const barricaded: number[] = [];
  let victims: Player[] = [];
  let triggeringScore: number | null = null;

  for (const score of distinctScores) {
    const tiedAtScore = alive.filter((p) => scoresBefore.get(p.id) === score);
    const unbarricaded: Player[] = [];
    for (const p of tiedAtScore) {
      if (consumeItem(p, 'barricade')) {
        barricaded.push(p.id);
        pushLog(s, `${p.name} sa schoval za Barikádu a vyhol sa oknu!`, 'good');
      } else {
        unbarricaded.push(p);
      }
    }
    if (unbarricaded.length > 0) {
      victims = unbarricaded;
      triggeringScore = score;
      break;
    }
  }

  if (victims.length > 1) {
    const names = victims.map((v) => v.name).join(', ');
    pushLog(
      s,
      `Remíza na najnižšom skóre (${triggeringScore} b.): ${names} – všetci idú k oknu naraz!`,
      'round',
    );
  }

  const flashlightUsers: number[] = [];
  const damageByPlayer = new Map<number, number>();
  const eliminated: number[] = [];
  let maxSanityLoss = 0;

  // Všetci remizujúci hráči utŕžia plné poškodenie súčasne (bez delenia)
  for (const victim of victims) {
    let loss = 0;
    let usedFlashlight = false;
    if (windowCard === 'empty') {
      if (consumeItem(victim, 'flashlight')) {
        usedFlashlight = true;
        flashlightUsers.push(victim.id);
        loss = 0;
      } else {
        loss = s.config.peekEmptyLoss;
      }
    } else {
      loss = s.config.peekMonsterLoss;
    }

    damageByPlayer.set(victim.id, loss);
    if (loss > maxSanityLoss) maxSanityLoss = loss;

    const died = applySanityLoss(s, victim, loss);
    if (died) eliminated.push(victim.id);

    if (windowCard === 'monster') {
      pushLog(
        s,
        `${victim.name} odhrnul žalúzie a uvidel PRÍŠERU! (−${loss} Sanity)`,
        'danger',
      );
    } else if (usedFlashlight) {
      pushLog(
        s,
        `${victim.name} zasvietil Baterkou do prázdnej ulice. Žiadna strata Sanity!`,
        'good',
      );
    } else {
      pushLog(
        s,
        `${victim.name} sa pozrel von – ulica je prázdna, ale strach ho stál −${loss} Sanity.`,
        'info',
      );
    }
  }

  const victimIds = victims.map((v) => v.id);
  const playerSummaries = buildRoundPlayerSummaries(s, {
    aliveBefore,
    scoresBefore,
    sanityBefore,
    victims: new Set(victimIds),
    barricaded: new Set(barricaded),
    flashlightUsers: new Set(flashlightUsers),
    damageByPlayer,
    eliminated: new Set(eliminated),
  });

  s.roundResult = {
    kind: 'peek',
    round: s.round,
    victim: victimIds[0] ?? null,
    victims: victimIds,
    triggeringScore,
    kicker: null,
    window: windowCard,
    sanityLoss: maxSanityLoss,
    flashlightUsed: flashlightUsers.length > 0,
    flashlightUsers,
    barricaded,
    eliminated,
    playerSummaries,
  };
  finishRound(s);
}

function advanceAfterTurn(s: GameState): void {
  if (s.deck.length === 0) {
    resolvePeek(s);
    return;
  }
  s.current = nextAliveId(s, s.current);
  beginTurn(s);
}

/** Overí, či aktívny hráč môže vyrobiť vybraný predmet výhradne zo 4 kariet vo svojej tajnej ruke. */
export function canCraft(state: GameState, cardIds: string[], item: ItemType): string | null {
  if (state.phase !== 'main') return 'Teraz sa nedá vyrobiť predmet.';
  const player = state.players[state.current];
  if (!player || !player.alive) return 'Neplatný aktívny hráč.';
  if (state.turnState.crafted) return 'V tomto ťahu si už vyrobil predmet.';
  if (!state.availableItems.includes(item)) {
    return `Predmet ${ITEM_NAME[item]} už niekto vzal – nie je na hernej ploche.`;
  }
  const unique = new Set(cardIds);
  if (unique.size !== 4) return 'Na výrobu predmetu treba presne 4 rôzne karty z ruky.';
  const chosen: Card[] = [];
  for (const id of unique) {
    const found = player.hand.find((c) => c.id === id);
    if (!found) {
      if (player.table.some((c) => c.id === id)) {
        return 'Predmety sa dajú vyrábať výhradne z kariet v tajnej ruke – karty na stole sa nedajú použiť.';
      }
      return 'Jedna z vybraných kariet nie je v tvojej tajnej ruke.';
    }
    if (!isCraftableCard(found)) {
      return 'Špeciálne karty (Rotation, Steal Blind, Spy) sa nedajú použiť v žiadnom recepte.';
    }
    chosen.push(found);
  }
  const recipes = validRecipes(chosen, state.config.maxUniversalsPerCombo);
  if (!recipes.includes(item)) return 'Tieto karty netvoria platný recept pre vybraný predmet.';
  return null;
}

export function craftItem(state: GameState, cardIds: string[], item: ItemType): GameState {
  return applyAction(state, { type: 'CRAFT', cardIds, item });
}

/**
 * Overí, či konkrétny hráč (v online multiplayeri overuje autoritatívny Host)
 * smie vykonať danú akciu.
 */
export function canPlayerPerformAction(
  state: GameState,
  playerId: number,
  action: Action,
): string | null {
  if (action.type !== 'NEXT_ROUND') {
    if (state.current !== playerId) {
      return 'Momentálne nie si na ťahu.';
    }
    const actor = state.players[playerId];
    if (!actor || !actor.alive || !actor.isHuman) {
      return 'Tento hráč nemôže vykonať akciu.';
    }
  }
  return canPerformAction(state, action);
}

export function canPerformAction(state: GameState, action: Action): string | null {
  if (state.phase === 'gameOver') return 'Hra už skončila.';

  if (action.type === 'NEXT_ROUND') {
    return state.phase === 'roundEnd' ? null : 'Kolo ešte neskončilo.';
  }

  const player = state.players[state.current];
  if (!player || !player.alive) return 'Neplatný aktívny hráč.';

  if (state.phase === 'draw') {
    if (action.type === 'DRAW_DECK') {
      return state.deck.length > 0 ? null : 'Ťahací balíček je prázdny.';
    }
    if (action.type === 'DRAW_MARKET') {
      return state.market.some((c) => c.id === action.cardId)
        ? null
        : 'Táto karta už nie je v otvorenej ponuke.';
    }
    return 'Najprv si musíš dobrať 1 kartu z otvorenej ponuky alebo naslepo z balíčka.';
  }

  if (state.phase === 'discard') {
    if (action.type === 'CANCEL_DISCARD') {
      return null;
    }
    const required = Math.max(0, player.hand.length - state.config.handLimit);
    if (action.type !== 'DISCARD_EXCESS') {
      return `Máš v ruke viac ako ${state.config.handLimit} kariet – vyber ${required} ${
        required === 1 ? 'kartu' : required >= 2 && required <= 4 ? 'karty' : 'kariet'
      } na odhodenie.`;
    }
    if (!Array.isArray(action.cardIds)) {
      return 'Neplatný zoznam kariet na odhodenie.';
    }
    const unique = new Set(action.cardIds);
    if (unique.size !== action.cardIds.length) {
      return 'Vybrané karty na odhodenie sa nesmú opakovať.';
    }
    if (unique.size !== required) {
      return `Musíš vybrať presne ${required} ${
        required === 1 ? 'kartu' : required >= 2 && required <= 4 ? 'karty' : 'kariet'
      } na odhodenie.`;
    }
    for (const id of unique) {
      if (!player.hand.some((c) => c.id === id)) {
        return 'Jedna z vybraných kariet nie je v tvojej ruke.';
      }
    }
    return null;
  }

  if (state.phase !== 'main') return 'Teraz sa táto akcia nedá vykonať.';

  switch (action.type) {
    case 'DRAW_DECK':
    case 'DRAW_MARKET':
      return 'V tomto ťahu si už kartu dobral.';
    case 'LAY_DOWN': {
      if (state.turnState.cardActions >= state.config.cardActionsPerTurn) {
        return 'Vyčerpal si limit 2 kartových akcií v tomto ťahu.';
      }
      return player.hand.some((c) => c.id === action.cardId) ? null : 'Karta nie je v ruke.';
    }
    case 'PLAY_ROTATION': {
      if (state.turnState.cardActions >= state.config.cardActionsPerTurn) {
        return 'Vyčerpal si limit 2 kartových akcií v tomto ťahu.';
      }
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || card.kind !== 'rotation') return 'Nemáš túto kartu Rotation v ruke.';
      return null;
    }
    case 'PLAY_STEAL': {
      if (state.turnState.cardActions >= state.config.cardActionsPerTurn) {
        return 'Vyčerpal si limit 2 kartových akcií v tomto ťahu.';
      }
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || card.kind !== 'steal') return 'Nemáš túto kartu Steal Blind v ruke.';
      if (player.hand.length < 2) {
        return 'Na zahranie Steal Blind musíš mať v ruke aspoň 1 ďalšiu kartu na výmenu.';
      }
      if (!action.giveCardId || action.giveCardId === action.cardId) {
        return 'Musíš vybrať inú kartu z ruky na výmenu (nie samotný Steal Blind).';
      }
      if (!player.hand.some((c) => c.id === action.giveCardId)) {
        return 'Vybraná karta na výmenu nie je v tvojej ruke.';
      }
      const target = state.players[action.target];
      if (!target || !target.alive || target.id === player.id) return 'Neplatný cieľ.';
      if (target.hand.length === 0) return 'Súper nemá žiadne karty v ruke.';
      return null;
    }
    case 'PLAY_SPY': {
      if (state.turnState.cardActions >= state.config.cardActionsPerTurn) {
        return 'Vyčerpal si limit 2 kartových akcií v tomto ťahu.';
      }
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || card.kind !== 'spy') return 'Nemáš túto kartu Spy v ruke.';
      const target = state.players[action.target];
      if (!target || !target.alive || target.id === player.id) return 'Neplatný cieľ.';
      return null;
    }
    case 'SNEAK_PEEK': {
      if (state.turnState.sneakPeeked) return 'V tomto ťahu si už nakukol.';
      if (player.sanity < state.config.sneakPeekMinSanity) {
        return 'Pri Sanity 1 sa nedá robiť Sneak Peek.';
      }
      return null;
    }
    case 'CRAFT':
      return canCraft(state, action.cardIds, action.item);
    case 'USE_KEY': {
      const item = player.items.find((i) => i.id === action.itemId && i.type === 'key');
      return item ? null : 'Nemáš tento Kľúč.';
    }
    case 'USE_BOOT': {
      const item = player.items.find((i) => i.id === action.itemId && i.type === 'boot');
      if (!item) return 'Nemáš túto Topánku.';
      const target = state.players[action.target];
      if (!target || !target.alive || target.id === player.id) return 'Neplatný cieľ vykopnutia.';
      return null;
    }
    case 'USE_AXE': {
      const item = player.items.find((i) => i.id === action.itemId && i.type === 'axe');
      if (!item) return 'Nemáš túto Sekeru.';
      if (action.mode === 'breakBarricade') {
        const target = state.players[action.target];
        if (!target || !target.alive || target.id === player.id) {
          return 'Neplatný cieľ pre rozbitie Barikády.';
        }
        if (!target.items.some((i) => i.type === 'barricade')) {
          return 'Vybraný hráč nemá Barikádu.';
        }
      }
      return null;
    }
    case 'END_TURN':
      return null;
    case 'DISCARD_EXCESS':
      return 'Teraz nemusíš odhadzovať prebytočné karty.';
    case 'CANCEL_DISCARD':
      return 'Nie si vo fáze odhadzovania.';
  }
}

export function applyAction(state: GameState, action: Action): GameState {
  const err = canPerformAction(state, action);
  if (err) throw new Error(`Neplatná akcia (${action.type}): ${err}`);

  const s = cloneState(state);

  if (action.type === 'NEXT_ROUND') {
    startRound(s);
    return s;
  }

  const player = s.players[s.current];

  if (s.phase === 'draw') {
    if (action.type === 'DRAW_DECK') {
      const drawn = s.deck.pop()!;
      player.hand.push(drawn);
      s.phase = 'main';
      pushLog(s, `${player.name} potiahol kartu naslepo z balíčka.`, 'info', 'all');
      pushLog(s, `Potiahol si z balíčka: ${cardLabel(drawn)}.`, 'private', [player.id]);
      pushEvent(s, { type: 'draw', player: player.id, source: 'deck' }, 'all');
      return s;
    }
    if (action.type === 'DRAW_MARKET') {
      const idx = s.market.findIndex((c) => c.id === action.cardId);
      const taken = s.market[idx];
      player.hand.push(taken);
      if (s.deck.length > 0) {
        s.market[idx] = s.deck.pop()!;
      } else {
        s.market.splice(idx, 1);
      }
      s.phase = 'main';
      pushLog(s, `${player.name} si vzal z ponuky kartu: ${cardLabel(taken)}.`, 'info', 'all');
      pushEvent(s, { type: 'draw', player: player.id, source: 'market', card: taken }, 'all');
      return s;
    }
  }

  if (s.phase === 'discard' && action.type === 'CANCEL_DISCARD') {
    s.phase = 'main';
    return s;
  }

  if (s.phase === 'discard' && action.type === 'DISCARD_EXCESS') {
    const idSet = new Set(action.cardIds);
    const removedById = new Map<string, Card>();
    player.hand = player.hand.filter((c) => {
      if (idSet.has(c.id)) {
        removedById.set(c.id, c);
        return false;
      }
      return true;
    });
    const discarded = action.cardIds
      .map((id) => removedById.get(id))
      .filter((c): c is Card => Boolean(c));
    s.discard.push(...discarded);

    if (discarded.length > 0) {
      const count = discarded.length;
      const word =
        count === 1 ? 'prebytočnú kartu' : count >= 2 && count <= 4 ? 'prebytočné karty' : 'prebytočných kariet';
      pushLog(
        s,
        `${player.name} odhodil ${count} ${word} (${discarded.map(cardLabel).join(', ')}).`,
        'info',
        'all',
      );
      pushEvent(s, { type: 'discardExcess', player: player.id, cards: discarded }, 'all');
    }

    if (player.hand.length <= s.config.handLimit) {
      advanceAfterTurn(s);
    }
    return s;
  }

  switch (action.type) {
    case 'DRAW_DECK':
    case 'DRAW_MARKET':
    case 'DISCARD_EXCESS':
      return s;
    case 'LAY_DOWN': {
      const idx = player.hand.findIndex((c) => c.id === action.cardId);
      const [card] = player.hand.splice(idx, 1);
      player.table.push(card);
      s.turnState.cardActions += 1;
      pushLog(s, `${player.name} vyložil na stôl: ${cardLabel(card)}.`, 'info');
      pushEvent(s, { type: 'layDown', player: player.id }, 'all');
      return s;
    }

    case 'PLAY_ROTATION': {
      const idx = player.hand.findIndex((c) => c.id === action.cardId);
      const [card] = player.hand.splice(idx, 1);
      s.discard.push(card);
      s.turnState.cardActions += 1;

      if (s.windowCard) s.windowDeck.push(s.windowCard);
      shuffleInPlace(s.windowDeck, randOf(s));
      s.windowCard = s.windowDeck.pop()!;

      for (const p of s.players) {
        if (s.knowledge[p.id].window) {
          s.knowledge[p.id].window!.stale = true;
        }
      }

      pushLog(s, `${player.name} zahral Rotation! Karta za oknom sa vymenila.`, 'round');
      pushEvent(s, { type: 'rotation', player: player.id }, 'all');
      return s;
    }

    case 'PLAY_STEAL': {
      const idx = player.hand.findIndex((c) => c.id === action.cardId);
      const [card] = player.hand.splice(idx, 1);
      s.discard.push(card);
      s.turnState.cardActions += 1;

      const giveIdx = player.hand.findIndex((c) => c.id === action.giveCardId);
      const [giveCard] = player.hand.splice(giveIdx, 1);

      const target = s.players[action.target];
      const stealIdx = Math.floor(stepRandom(s) * target.hand.length);
      const [stolen] = target.hand.splice(stealIdx, 1);
      player.hand.push(stolen);
      target.hand.push(giveCard);

      pushLog(
        s,
        `${player.name} vymenil kartu naslepo s hráčom ${target.name} (Steal Blind).`,
        'info',
        'all',
      );
      pushLog(
        s,
        `Vymenil si ${cardLabel(giveCard)} za náhodnú kartu od ${target.name}: ${cardLabel(stolen)}.`,
        'private',
        [player.id],
      );
      pushLog(
        s,
        `${player.name} ti vymenil kartu (Steal Blind): vzal ti ${cardLabel(stolen)} a dal ti ${cardLabel(giveCard)}.`,
        'private',
        [target.id],
      );
      pushEvent(s, { type: 'steal', player: player.id, target: target.id }, 'all');
      pushEvent(
        s,
        { type: 'stealResult', player: player.id, target: target.id, card: stolen, givenCard: giveCard },
        [player.id, target.id],
      );
      return s;
    }

    case 'PLAY_SPY': {
      const idx = player.hand.findIndex((c) => c.id === action.cardId);
      const [card] = player.hand.splice(idx, 1);
      s.discard.push(card);
      s.turnState.cardActions += 1;

      const target = s.players[action.target];
      const snapshot = target.hand.map((c) => ({ ...c }));
      s.knowledge[player.id].spied[target.id] = {
        cards: snapshot,
        round: s.round,
        turn: s.turn,
      };

      pushLog(s, `${player.name} si tajne prezrel ruku hráča ${target.name} (Spy).`, 'info', 'all');
      const desc = snapshot.length > 0 ? snapshot.map(cardLabel).join(', ') : 'prázdna ruka';
      pushLog(s, `Zápisník (Spy – ${target.name}): ${desc}.`, 'private', [player.id]);
      pushEvent(s, { type: 'spy', player: player.id, target: target.id }, 'all');
      pushEvent(
        s,
        { type: 'spyResult', player: player.id, target: target.id, cards: snapshot },
        [player.id],
      );
      return s;
    }

    case 'SNEAK_PEEK': {
      player.sanity = Math.max(0, player.sanity - s.config.sneakPeekCost);
      s.turnState.sneakPeeked = true;
      const seen = s.windowCard!;
      s.knowledge[player.id].window = { card: seen, stale: false };
      if (!s.activity.sneakPeekers.includes(player.id)) {
        s.activity.sneakPeekers.push(player.id);
      }

      pushLog(
        s,
        `${player.name} nakukol cez žalúzie (Sneak Peek, −${s.config.sneakPeekCost} Sanity).`,
        'info',
        'all',
      );
      pushLog(
        s,
        `Tajne si videl za oknom: ${WINDOW_NAME[seen]}.`,
        seen === 'monster' ? 'danger' : 'private',
        [player.id],
      );
      pushEvent(s, { type: 'sneakPeek', player: player.id }, 'all');
      pushEvent(s, { type: 'sneakPeekResult', player: player.id, card: seen }, [player.id]);
      return s;
    }

    case 'CRAFT': {
      const idSet = new Set(action.cardIds);
      const removed: Card[] = [];
      player.hand = player.hand.filter((c) => {
        if (idSet.has(c.id)) {
          removed.push(c);
          return false;
        }
        return true;
      });
      s.discard.push(...removed);
      const availIdx = s.availableItems.indexOf(action.item);
      if (availIdx !== -1) s.availableItems.splice(availIdx, 1);
      player.items.push({ id: `i${s.nextItemId++}`, type: action.item });
      s.turnState.crafted = true;

      pushLog(s, `${player.name} zložil a vzal z plochy predmet: ${ITEM_NAME[action.item]}!`, 'good');
      pushEvent(s, { type: 'craft', player: player.id, item: action.item }, 'all');
      return s;
    }

    case 'USE_KEY': {
      const idx = player.items.findIndex((i) => i.id === action.itemId);
      player.items.splice(idx, 1);
      s.door = action.lock ? 'locked' : 'unlocked';
      for (const p of s.players) {
        s.knowledge[p.id].door = p.id === player.id ? s.door : 'unknown';
      }
      if (!s.activity.keyUsers.includes(player.id)) {
        s.activity.keyUsers.push(player.id);
      }

      pushLog(s, `${player.name} použil Kľúč pri dverách. Len on vie, či sú zamknuté.`, 'info', 'all');
      pushLog(
        s,
        `Dvere si nastavil na: ${s.door === 'locked' ? 'ZAMKNUTÉ' : 'ODOMKNUTÉ'}.`,
        'private',
        [player.id],
      );
      pushEvent(s, { type: 'key', player: player.id }, 'all');
      pushEvent(s, { type: 'keyResult', player: player.id, door: s.door }, [player.id]);
      return s;
    }

    case 'USE_BOOT': {
      const idx = player.items.findIndex((i) => i.id === action.itemId);
      player.items.splice(idx, 1);
      const target = s.players[action.target];

      if (s.door === 'locked') {
        for (const p of s.players) s.knowledge[p.id].door = 'locked';
        pushLog(
          s,
          `${player.name} skúsil vykopnúť ${target.name}, ale dvere sú ZAMKNUTÉ! Topánka sa zničila.`,
          'round',
        );
        pushEvent(s, { type: 'kickFail', player: player.id, target: target.id }, 'all');
        return s;
      }

      // Dvere sú odomknuté -> Kick Out a okamžitý koniec kola
      const windowCard = s.windowCard!;
      const aliveBefore = new Set<number>();
      const scoresBefore = new Map<number, number>();
      const sanityBefore = new Map<number, number>();
      for (const p of s.players) {
        sanityBefore.set(p.id, p.sanity);
        if (p.alive) {
          aliveBefore.add(p.id);
          scoresBefore.set(p.id, sumPoints(p.table));
        } else {
          scoresBefore.set(p.id, 0);
        }
      }

      let sanityLoss = 0;
      let flashlightUsed = false;
      if (windowCard === 'empty') {
        if (consumeItem(target, 'flashlight')) {
          flashlightUsed = true;
          sanityLoss = 0;
        } else {
          sanityLoss = s.config.kickEmptyLoss;
        }
      } else {
        sanityLoss = s.config.kickMonsterLoss;
      }

      const eliminated: number[] = [];
      const died = applySanityLoss(s, target, sanityLoss);
      if (died) eliminated.push(target.id);

      if (windowCard === 'monster') {
        pushLog(
          s,
          `${player.name} vykopol ${target.name} rovno k PRÍŠERE! (−${sanityLoss} Sanity)`,
          'danger',
        );
      } else if (flashlightUsed) {
        pushLog(
          s,
          `${player.name} vykopol ${target.name} von – ulica je prázdna a Baterka ho zachránila! (0 Sanity)`,
          'good',
        );
      } else {
        pushLog(
          s,
          `${player.name} vykopol ${target.name} do dažďa. Ulica je prázdna (−${sanityLoss} Sanity).`,
          'round',
        );
      }

      const damageByPlayer = new Map<number, number>([[target.id, sanityLoss]]);
      const flashlightUsers = flashlightUsed ? [target.id] : [];
      const playerSummaries = buildRoundPlayerSummaries(s, {
        aliveBefore,
        scoresBefore,
        sanityBefore,
        victims: new Set([target.id]),
        barricaded: new Set(),
        flashlightUsers: new Set(flashlightUsers),
        damageByPlayer,
        eliminated: new Set(eliminated),
      });

      s.roundResult = {
        kind: 'kick',
        round: s.round,
        victim: target.id,
        victims: [target.id],
        triggeringScore: null,
        kicker: player.id,
        window: windowCard,
        sanityLoss,
        flashlightUsed,
        flashlightUsers,
        barricaded: [],
        eliminated,
        playerSummaries,
      };
      for (const p of alivePlayers(s)) {
        s.knowledge[p.id].door = 'unlocked';
      }
      trimExcessHandsToLimit(s);
      finishRound(s);
      return s;
    }

    case 'USE_AXE': {
      const idx = player.items.findIndex((i) => i.id === action.itemId);
      player.items.splice(idx, 1);

      if (action.mode === 'breakBarricade') {
        const target = s.players[action.target];
        consumeItem(target, 'barricade');
        pushLog(
          s,
          `${player.name} rozbil SEKEROU Barikádu hráča ${target.name}! Barikáda je zničená do konca noci.`,
          'danger',
        );
        pushEvent(s, { type: 'axeBreakBarricade', player: player.id, target: target.id }, 'all');
        return s;
      }

      const level = Math.max(player.sanity, s.config.axeFloor);
      const affected: number[] = [];
      for (const other of alivePlayers(s)) {
        if (other.id !== player.id && other.sanity > level) {
          other.sanity = level;
          affected.push(other.id);
        }
      }

      if (affected.length > 0) {
        pushLog(
          s,
          `${player.name} vytiahol SEKERU a zrovnal Sanity! Sanity všetkých ostatných klesla na ${level}!`,
          'danger',
        );
      } else {
        pushLog(
          s,
          `${player.name} zahral Sekeru na zrovnanie Sanity, ale nikto nemal vyššiu Sanity než ${level}.`,
          'info',
        );
      }
      pushEvent(s, { type: 'axe', player: player.id, level, affected }, 'all');
      return s;
    }

    case 'END_TURN': {
      if (player.hand.length > s.config.handLimit) {
        s.phase = 'discard';
        const excess = player.hand.length - s.config.handLimit;
        const word =
          excess === 1 ? 'kartu' : excess >= 2 && excess <= 4 ? 'karty' : 'kariet';
        pushLog(
          s,
          `${player.name} má v ruke ${player.hand.length} kariet – musí odhodiť ${excess} ${word} do limitu ${s.config.handLimit}.`,
          'info',
          'all',
        );
        return s;
      }
      advanceAfterTurn(s);
      return s;
    }
    case 'CANCEL_DISCARD':
      return s;
  }
}
