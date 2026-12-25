import {
  ALL_ITEMS,
  cardLabel,
  createDeck,
  isCraftableCard,
  ITEM_NAME,
  sumPoints,
  validRecipes,
  WINDOW_NAME,
} from './cards';
import { DEFAULT_CONFIG, type GameConfig } from './config';
import { shuffleInPlace, stepRandom } from './rng';
import type {
  Action,
  Card,
  GameEventBody,
  GameState,
  ItemType,
  Knowledge,
  LogKind,
  Player,
  Visibility,
  WindowCard,
} from './types';

export interface BotPreset {
  name: string;
  portrait: string;
}

export const PORTRAIT_IDS = ['player', 'detective', 'widow', 'priest', 'guard'] as const;

export const BOT_PRESETS: BotPreset[] = [
  { name: 'Detektív Hrubý', portrait: 'detective' },
  { name: 'Pani Vdova', portrait: 'widow' },
  { name: 'Kňaz', portrait: 'priest' },
  { name: 'Nočný strážnik', portrait: 'guard' },
];

export interface PlayerSlot {
  name: string;
  isHuman: boolean;
  portrait?: string;
}

export interface CreateGameOptions {
  playerCount?: number;
  humanName?: string;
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
    roundResult: state.roundResult ? { ...state.roundResult } : null,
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

function buildWindowDeck(config: GameConfig, rand: () => number): WindowCard[] {
  const arr: WindowCard[] = [];
  for (let i = 0; i < config.windowMonsters; i++) arr.push('monster');
  for (let i = 0; i < config.windowEmpty; i++) arr.push('empty');
  return shuffleInPlace(arr, rand);
}

function beginTurn(s: GameState): void {
  s.turn += 1;
  s.turnState = { cardActions: 0, sneakPeeked: false, crafted: false };
  s.phase = s.deck.length > 0 || s.market.length > 0 ? 'draw' : 'main';
}

function startRound(s: GameState): void {
  const rand = randOf(s);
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

  // Dvere sú na začiatku každého kola zamknuté a všetci to vedia
  s.door = 'locked';
  for (const p of s.players) {
    s.knowledge[p.id].door = 'locked';
    s.knowledge[p.id].window = null;
  }

  // Balíček Okna a spoločná ponuka predmetov na ploche
  s.windowDeck = buildWindowDeck(s.config, rand);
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
    `--- Noc ${s.round} začína. Dvere sú zamknuté. Začína ${s.players[s.current].name}. ---`,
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
      players.push({
        id: idx,
        name: slot.name.trim() || `Hráč ${idx + 1}`,
        isHuman: slot.isHuman,
        portrait: slot.portrait ?? PORTRAIT_IDS[idx % PORTRAIT_IDS.length],
        sanity: config.startSanity,
        alive: true,
        hand: [],
        table: [],
        items: [],
      });
    });
    // Hra potrebuje minimálne 3 hráčov – chýbajúce miesta doplníme AI botmi
    let botIdx = 0;
    while (players.length < 3) {
      const preset = BOT_PRESETS[botIdx % BOT_PRESETS.length];
      botIdx += 1;
      players.push({
        id: players.length,
        name: preset.name,
        isHuman: false,
        portrait: preset.portrait,
        sanity: config.startSanity,
        alive: true,
        hand: [],
        table: [],
        items: [],
      });
    }
  } else {
    const count = Math.max(3, Math.min(5, options.playerCount ?? 4));
    const humanName = (options.humanName ?? 'Detektív').trim() || 'Detektív';
    players.push({
      id: 0,
      name: options.allBots ? 'Bot 0' : humanName,
      isHuman: !options.allBots,
      portrait: 'player',
      sanity: config.startSanity,
      alive: true,
      hand: [],
      table: [],
      items: [],
    });
    for (let i = 1; i < count; i++) {
      const preset = BOT_PRESETS[(i - 1) % BOT_PRESETS.length];
      players.push({
        id: i,
        name: preset.name,
        isHuman: false,
        portrait: preset.portrait,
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

function resolvePeek(s: GameState): void {
  const rand = randOf(s);
  const windowCard = s.windowCard!;

  // Zoradíme kandidátov: najnižšie skóre, pri remíze vyššia Sanity, pri remíze náhoda
  const candidates = alivePlayers(s).map((p) => ({
    player: p,
    score: sumPoints(p.table) + sumPoints(p.hand),
    tie: rand(),
  }));
  candidates.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if (a.player.sanity !== b.player.sanity) return b.player.sanity - a.player.sanity;
    return a.tie - b.tie;
  });

  const barricaded: number[] = [];
  let victim: Player | null = null;
  for (const c of candidates) {
    if (consumeItem(c.player, 'barricade')) {
      barricaded.push(c.player.id);
      pushLog(s, `${c.player.name} sa schoval za Barikádu a vyhol sa oknu!`, 'good');
    } else {
      victim = c.player;
      break;
    }
  }

  if (!victim) {
    pushLog(
      s,
      `Všetci sa zabarikádovali! Nikto sa nepozrel. Za oknom bolo: ${WINDOW_NAME[windowCard]}.`,
      'round',
    );
    s.roundResult = {
      kind: 'nobody',
      round: s.round,
      victim: null,
      kicker: null,
      window: windowCard,
      sanityLoss: 0,
      flashlightUsed: false,
      barricaded,
      eliminated: [],
    };
    finishRound(s);
    return;
  }

  let sanityLoss = 0;
  let flashlightUsed = false;
  if (windowCard === 'empty') {
    if (consumeItem(victim, 'flashlight')) {
      flashlightUsed = true;
      sanityLoss = 0;
    } else {
      sanityLoss = s.config.peekEmptyLoss;
    }
  } else {
    sanityLoss = s.config.peekMonsterLoss;
  }

  const eliminated: number[] = [];
  const died = applySanityLoss(s, victim, sanityLoss);
  if (died) eliminated.push(victim.id);

  if (windowCard === 'monster') {
    pushLog(
      s,
      `${victim.name} odhrnul žalúzie a uvidel PRÍŠERU! (−${sanityLoss} Sanity)`,
      'danger',
    );
  } else if (flashlightUsed) {
    pushLog(
      s,
      `${victim.name} zasvietil Baterkou do prázdnej ulice. Žiadna strata Sanity!`,
      'good',
    );
  } else {
    pushLog(
      s,
      `${victim.name} sa pozrel von – ulica je prázdna, ale strach ho stál −${sanityLoss} Sanity.`,
      'info',
    );
  }

  s.roundResult = {
    kind: 'peek',
    round: s.round,
    victim: victim.id,
    kicker: null,
    window: windowCard,
    sanityLoss,
    flashlightUsed,
    barricaded,
    eliminated,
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

  if (state.phase === 'overflow') {
    if (action.type !== 'LAY_DOWN') {
      return `Máš v ruke viac ako ${state.config.handLimit} kariet – musíš prebytok vyložiť na stôl.`;
    }
    return player.hand.some((c) => c.id === action.cardId) ? null : 'Karta nie je v ruke.';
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

  if (s.phase === 'overflow' && action.type === 'LAY_DOWN') {
    const idx = player.hand.findIndex((c) => c.id === action.cardId);
    const [card] = player.hand.splice(idx, 1);
    player.table.push(card);
    pushLog(s, `${player.name} vyložil prebytočnú kartu (${cardLabel(card)}).`, 'info');
    pushEvent(s, { type: 'overflow', player: player.id }, 'all');
    if (player.hand.length <= s.config.handLimit) {
      advanceAfterTurn(s);
    }
    return s;
  }

  switch (action.type) {
    case 'DRAW_DECK':
    case 'DRAW_MARKET':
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

      const target = s.players[action.target];
      const stealIdx = Math.floor(stepRandom(s) * target.hand.length);
      const [stolen] = target.hand.splice(stealIdx, 1);
      player.hand.push(stolen);

      pushLog(s, `${player.name} ukradol kartu hráčovi ${target.name} (Steal Blind).`, 'info', 'all');
      pushLog(s, `Ukradol si: ${cardLabel(stolen)} od ${target.name}.`, 'private', [player.id]);
      pushLog(s, `${player.name} ti ukradol kartu: ${cardLabel(stolen)}.`, 'private', [target.id]);
      pushEvent(s, { type: 'steal', player: player.id, target: target.id }, 'all');
      pushEvent(
        s,
        { type: 'stealResult', player: player.id, target: target.id, card: stolen },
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

      s.roundResult = {
        kind: 'kick',
        round: s.round,
        victim: target.id,
        kicker: player.id,
        window: windowCard,
        sanityLoss,
        flashlightUsed,
        barricaded: [],
        eliminated,
      };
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
        s.phase = 'overflow';
        pushLog(
          s,
          `${player.name} má v ruke ${player.hand.length} kariet – musí vyložiť prebytok do limitu ${s.config.handLimit}.`,
          'info',
        );
        return s;
      }
      advanceAfterTurn(s);
      return s;
    }
  }
}
