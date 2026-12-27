import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../ai/bot';
import {
  ALL_ITEMS,
  cardPoints,
  createDeck,
  findDefaultCraftIds,
  getCraftableItems,
  sumPoints,
  validRecipes,
} from './cards';
import {
  applyAction,
  canCraft,
  canPerformAction,
  craftItem,
  createGame,
  getRoleName,
  PORTRAIT_IDS,
} from './engine';
import { makeRng } from './rng';
import type { Card, GameState } from './types';
import { getPlayerView } from './view';

function cardN(id: string, color: 'blue' | 'red' | 'green' | 'yellow', value: number): Card {
  return { id, kind: 'number', color, value };
}

function drawDeckToMain(s: GameState): GameState {
  return s.phase === 'draw' ? applyAction(s, { type: 'DRAW_DECK' }) : s;
}

describe("Don't Peek – rules engine", () => {
  it('deck has 46 cards (32 colored + 14 special, 2 Spy)', () => {
    const deck = createDeck();
    expect(deck.length).toBe(46);
    expect(deck.filter((c) => c.kind === 'number').length).toBe(32);
    expect(deck.filter((c) => c.kind === 'rotation').length).toBe(4);
    expect(deck.filter((c) => c.kind === 'steal').length).toBe(4);
    expect(deck.filter((c) => c.kind === 'spy').length).toBe(2);
    expect(deck.filter((c) => c.kind === 'universal').length).toBe(4);
  });

  it('setup deals 2 cards to each player, populates 3-card Market, locks doors for all, and starts in draw phase', () => {
    const s = createGame({ playerCount: 4, seed: 42 });
    expect(s.round).toBe(1);
    expect(s.phase).toBe('draw');
    expect(s.door).toBe('locked');
    expect(s.players.every((p) => s.knowledge[p.id].door === 'locked')).toBe(true);
    expect(s.windowCard).not.toBeNull();
    expect(s.windowDeck.length).toBe(5);
    expect(s.market.length).toBe(3);
    expect(s.players.every((p) => p.sanity === 7 && p.alive)).toBe(true);
    for (const p of s.players) {
      expect(p.hand.length).toBe(2);
    }
    expect(s.deck.length).toBe(46 - 8 - 3);
  });

  it('open Market draw gives chosen card, immediately refills slot from deck, and conserves all 46 cards', () => {
    let s = createGame({ playerCount: 4, seed: 99 });
    const starter = s.current;
    const deckBefore = s.deck.length;
    const middleCard = s.market[1];
    const topDeck = s.deck[s.deck.length - 1];

    // Main actions are blocked until draw is done
    expect(canPerformAction(s, { type: 'END_TURN' })).not.toBeNull();

    s = applyAction(s, { type: 'DRAW_MARKET', cardId: middleCard.id });
    expect(s.phase).toBe('main');
    expect(s.players[starter].hand.some((c) => c.id === middleCard.id)).toBe(true);
    expect(s.market.length).toBe(3);
    expect(s.market[1].id).toBe(topDeck.id); // doplnená priamo na uvoľnené miesto
    expect(s.deck.length).toBe(deckBefore - 1);

    // Konzervácia všetkých 46 kariet
    const allIds = new Set<string>([
      ...s.deck.map((c) => c.id),
      ...s.market.map((c) => c.id),
      ...s.discard.map((c) => c.id),
      ...s.players.flatMap((p) => [...p.hand, ...p.table].map((c) => c.id)),
    ]);
    expect(allIds.size).toBe(46);
  });

  it('bot strategically selects a Market card that completes an available item', () => {
    const s = createGame({ playerCount: 4, seed: 55, allBots: true });
    const bot = s.players[s.current];
    bot.hand = [cardN('y1', 'yellow', 1), cardN('y2', 'yellow', 2), cardN('y3', 'yellow', 3)];
    s.market = [
      cardN('m0', 'blue', 1),
      cardN('m1', 'yellow', 4), // dokončí Barikádu (4 žlté)!
      cardN('m2', 'green', 1),
    ];
    const view = getPlayerView(s, bot.id);
    const action = chooseBotAction(view, makeRng(1234));
    expect(action).toEqual({ type: 'DRAW_MARKET', cardId: 'm1' });
  });

  it('validRecipes handles colors, same value (Key), universals (max 2), and ambiguity', () => {
    expect(
      validRecipes(
        [cardN('1', 'blue', 1), cardN('2', 'blue', 2), cardN('3', 'blue', 3), cardN('4', 'blue', 4)],
        2,
      ),
    ).toEqual(['flashlight']);

    expect(
      validRecipes(
        [cardN('1', 'blue', 3), cardN('2', 'red', 3), cardN('3', 'green', 3), cardN('4', 'yellow', 3)],
        2,
      ),
    ).toEqual(['key']);

    // 2 červené 3 + 2 Universal => Topánka aj Kľúč
    expect(
      validRecipes(
        [
          cardN('1', 'red', 3),
          cardN('2', 'red', 3),
          { id: 'u1', kind: 'universal' },
          { id: 'u2', kind: 'universal' },
        ],
        2,
      ).sort(),
    ).toEqual(['boot', 'key']);

    // 3 Universal sú zakázané
    expect(
      validRecipes(
        [
          cardN('1', 'red', 3),
          { id: 'u1', kind: 'universal' },
          { id: 'u2', kind: 'universal' },
          { id: 'u3', kind: 'universal' },
        ],
        2,
      ),
    ).toEqual([]);
  });

  it('enforces max 2 card actions per turn, crafting does not count toward limit', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 10 }));
    const p = s.players[s.current];
    p.hand = [
      cardN('b1', 'blue', 1),
      cardN('b2', 'blue', 2),
      cardN('b3', 'blue', 3),
      cardN('b4', 'blue', 4),
      cardN('r1', 'red', 1),
      cardN('r2', 'red', 2),
      cardN('r3', 'red', 3),
    ];

    s = applyAction(s, { type: 'CRAFT', cardIds: ['b1', 'b2', 'b3', 'b4'], item: 'flashlight' });
    expect(s.turnState.crafted).toBe(true);
    expect(s.turnState.cardActions).toBe(0);
    expect(s.players[s.current].items[0].type).toBe('flashlight');

    s = applyAction(s, { type: 'LAY_DOWN', cardId: 'r1' });
    s = applyAction(s, { type: 'LAY_DOWN', cardId: 'r2' });
    expect(canPerformAction(s, { type: 'LAY_DOWN', cardId: 'r3' })).not.toBeNull();
  });

  it('forbids Sneak Peek at Sanity 1 and marks knowledge stale after Rotation', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 7 }));
    s.players[s.current].sanity = 1;
    expect(canPerformAction(s, { type: 'SNEAK_PEEK' })).not.toBeNull();

    s.players[s.current].sanity = 5;
    s.players[s.current].hand.push({ id: 'rot1', kind: 'rotation' });
    s = applyAction(s, { type: 'SNEAK_PEEK' });
    expect(s.players[s.current].sanity).toBe(4);
    expect(s.knowledge[s.current].window?.stale).toBe(false);

    s = applyAction(s, { type: 'PLAY_ROTATION', cardId: 'rot1' });
    expect(s.knowledge[s.current].window?.stale).toBe(true);
  });

  it('starts game with locked doors, hides state after Key, re-locks after successful Boot, and handles Boot failure vs success', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 11 }));
    const actor = s.current;
    const other = (actor + 1) % 3;
    const third = (actor + 2) % 3;

    // Na začiatku kola sú dvere zamknuté a všetci to vedia
    expect(s.door).toBe('locked');
    expect(s.knowledge[actor].door).toBe('locked');
    expect(s.knowledge[other].door).toBe('locked');
    expect(s.knowledge[third].door).toBe('locked');

    // Topánka na začiatku kola zlyhá, lebo dvere ešte neboli odomknuté Kľúčom
    s.players[actor].items.push({ id: 'bt0', type: 'boot' });
    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt0', target: other });
    expect(s.phase).toBe('main');
    expect(s.players[actor].items.length).toBe(0);
    expect(s.door).toBe('locked');
    expect(s.knowledge[other].door).toBe('locked');

    // Kľúč (zamknúť ako blaf): iba actor vie, ostatní majú unknown -> neúspešné kopnutie stav odhalí všetkým
    s.players[actor].items.push({ id: 'k1', type: 'key' }, { id: 'bt1', type: 'boot' });
    s = applyAction(s, { type: 'USE_KEY', itemId: 'k1', lock: true });
    expect(s.door).toBe('locked');
    expect(s.knowledge[actor].door).toBe('locked');
    expect(s.knowledge[other].door).toBe('unknown');

    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt1', target: other });
    expect(s.phase).toBe('main');
    expect(s.players[actor].items.length).toBe(0);
    expect(s.knowledge[other].door).toBe('locked');

    // Kľúč (odomknúť): iba actor vie, ostatní majú unknown
    s.players[actor].items.push({ id: 'k2', type: 'key' }, { id: 'bt2', type: 'boot' });
    s = applyAction(s, { type: 'USE_KEY', itemId: 'k2', lock: false });
    expect(s.door).toBe('unlocked');
    expect(s.knowledge[actor].door).toBe('unlocked');
    expect(s.knowledge[other].door).toBe('unknown');

    // Kopnutie pri odomknutých dverách a prázdnom okne s Baterkou obete -> 0 Sanity, kolo končí
    // Úspešné kopnutie odhalí odomknutý stav dverí všetkým preživším počas roundEnd
    s.windowCard = 'empty';
    s.players[other].items.push({ id: 'fl1', type: 'flashlight' });
    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt2', target: other });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('kick');
    expect(s.roundResult?.flashlightUsed).toBe(true);
    expect(s.roundResult?.sanityLoss).toBe(0);
    expect(s.players[other].sanity).toBe(7);
    expect(s.knowledge[actor].door).toBe('unlocked');
    expect(s.knowledge[other].door).toBe('unlocked');
    expect(s.knowledge[third].door).toBe('unlocked');

    // V novom kole sa dvere po úspešnom Kick Out automaticky znova zamknú pre všetkých preživších
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.door).toBe('locked');
    expect(s.knowledge[actor].door).toBe('locked');
    expect(s.knowledge[other].door).toBe('locked');
    expect(s.knowledge[third].door).toBe('locked');
  });

  it('re-locks door and updates surviving players knowledge when Boot eliminates the target', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 120 }));
    const actor = s.current;
    const victim = (actor + 1) % 3;
    const third = (actor + 2) % 3;

    s.players[actor].items.push({ id: 'k1', type: 'key' }, { id: 'bt1', type: 'boot' });
    s = applyAction(s, { type: 'USE_KEY', itemId: 'k1', lock: false });
    s.windowCard = 'monster';
    s.players[victim].sanity = 4;

    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt1', target: victim });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('kick');
    expect(s.players[victim].alive).toBe(false);
    expect(s.roundResult?.eliminated).toEqual([victim]);
    expect(s.knowledge[actor].door).toBe('unlocked');
    expect(s.knowledge[third].door).toBe('unlocked');

    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.door).toBe('locked');
    expect(s.knowledge[actor].door).toBe('locked');
    expect(s.knowledge[third].door).toBe('locked');
    expect(
      s.log.some((entry) => entry.text.includes('Dvere sa po vykopnutí znova zamkli')),
    ).toBe(true);
  });

  it('keeps other players door knowledge unknown across rounds after USE_KEY when no Boot is used', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 118 }));
    const actor = s.current;
    const other = (actor + 1) % 3;

    s.players[actor].items.push({ id: 'k1', type: 'key' });
    s = applyAction(s, { type: 'USE_KEY', itemId: 'k1', lock: false });
    expect(s.door).toBe('unlocked');
    expect(s.knowledge[actor].door).toBe('unlocked');
    expect(s.knowledge[other].door).toBe('unknown');

    s.deck = [];
    s.windowCard = 'empty';
    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('peek');

    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.door).toBe('unlocked');
    expect(s.knowledge[actor].door).toBe('unlocked');
    expect(s.knowledge[other].door).toBe('unknown');
  });

  it('trims excess hands to handLimit on Kick Out round end while conserving all 46 cards', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 119 }));
    const actor = s.current;
    const other = (actor + 1) % 3;
    const third = (actor + 2) % 3;

    // Rozdelíme 18 kariet ruky tak, aby boli všetky unikátne zo skutočného balíčka
    const pool = [...s.deck];
    const take = (n: number) => pool.splice(0, n);
    s.players[actor].hand = take(8).map((c, idx) =>
      c.kind === 'number' ? { ...c, value: (idx % 4) + 1 } : c,
    );
    s.players[other].hand = take(7);
    s.players[third].hand = take(3);
    s.deck = pool;
    s.discard = [];
    s.market = [];
    s.players[actor].table = [];
    s.players[other].table = [];
    s.players[third].table = [];
    s.door = 'unlocked';
    s.windowCard = 'empty';
    s.players[actor].items.push({ id: 'bt-trim', type: 'boot' });

    const actorExpectedTrim = [...s.players[actor].hand]
      .sort((a, b) => {
        const diff = cardPoints(a) - cardPoints(b);
        if (diff !== 0) return diff;
        const rank = (k: Card['kind']) => (k === 'number' ? 0 : k === 'universal' ? 2 : 1);
        return rank(a.kind) - rank(b.kind);
      })
      .slice(0, 2)
      .map((c) => c.id);

    const discardCountBefore = s.discard.length;
    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt-trim', target: other });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('kick');
    expect(s.players[actor].hand.length).toBe(s.config.handLimit);
    expect(s.players[other].hand.length).toBe(s.config.handLimit);
    expect(s.players[third].hand.length).toBe(3);
    expect(s.discard.length).toBe(discardCountBefore + 3);
    for (const id of actorExpectedTrim) {
      expect(s.discard.some((c) => c.id === id)).toBe(true);
      expect(s.players[actor].hand.some((c) => c.id === id)).toBe(false);
    }

    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.players[actor].hand.length).toBe(8);
    expect(s.players[other].hand.length).toBe(8);
    expect(s.players[third].hand.length).toBe(5);
    const allIds = new Set<string>([
      ...s.deck.map((c) => c.id),
      ...s.market.map((c) => c.id),
      ...s.discard.map((c) => c.id),
      ...s.players.flatMap((p) => [...p.hand, ...p.table].map((c) => c.id)),
    ]);
    expect(allIds.size).toBe(46);
  });

  it('bot does not waste Boot while doors are locked, and unlocks with Key first before kicking', () => {
    let s = drawDeckToMain(createGame({ playerCount: 4, seed: 77, allBots: true }));
    const bot = s.players[s.current];
    bot.items.push({ id: 'bt1', type: 'boot' });
    s.windowCard = 'monster';
    s.knowledge[bot.id].window = { card: 'monster', stale: false };
    s.deck = []; // ani v núdzi na konci kola nesmie plytvať Topánkou na zamknuté dvere

    const lockedView = getPlayerView(s, bot.id);
    const actionLocked = chooseBotAction(lockedView, makeRng(1));
    expect(actionLocked.type).not.toBe('USE_BOOT');

    // Keď bot dostane aj Kľúč, najprv odomkne dvere a v ďalšom kroku kopne
    bot.items.push({ id: 'k1', type: 'key' });
    const withKeyView = getPlayerView(s, bot.id);
    const actionUnlock = chooseBotAction(withKeyView, makeRng(2));
    expect(actionUnlock).toEqual({ type: 'USE_KEY', itemId: 'k1', lock: false });

    s = applyAction(s, actionUnlock);
    expect(s.door).toBe('unlocked');
    const afterUnlockView = getPlayerView(s, bot.id);
    const actionKick = chooseBotAction(afterUnlockView, makeRng(3));
    expect(actionKick.type).toBe('USE_BOOT');
  });

  it('Flashlight does NOT protect against Monster and is not consumed', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 12 }));
    const actor = s.current;
    const other = (actor + 1) % 3;
    s.door = 'unlocked';
    s.windowCard = 'monster';
    s.players[actor].items.push({ id: 'bt1', type: 'boot' });
    s.players[other].items.push({ id: 'fl1', type: 'flashlight' });

    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt1', target: other });
    expect(s.roundResult?.flashlightUsed).toBe(false);
    expect(s.roundResult?.sanityLoss).toBe(4);
    expect(s.players[other].sanity).toBe(3);
  });

  it('Axe equalize mode drops all higher sanity players to actor level (respecting axeFloor)', () => {
    let s = drawDeckToMain(createGame({ playerCount: 4, seed: 3 }));
    const actor = s.current;
    s.players[actor].sanity = 2;
    s.players[actor].items.push({ id: 'ax1', type: 'axe' });
    const lowId = (actor + 1) % 4;
    s.players[lowId].sanity = 1; // Nižšia než actor -> nesmie stúpnuť!

    s = applyAction(s, { type: 'USE_AXE', itemId: 'ax1', mode: 'equalize' });
    expect(s.players[actor].items.some((i) => i.id === 'ax1')).toBe(false);
    expect(s.players[lowId].sanity).toBe(1);
    for (const p of s.players) {
      if (p.id !== lowId) expect(p.sanity).toBe(2);
    }
  });

  it('Axe breakBarricade mode destroys target opponent Barricade until next round and validates target', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 13 }));
    const actor = s.current;
    const victim = (actor + 1) % 3;
    const third = (actor + 2) % 3;

    s.players[actor].sanity = 3;
    s.players[actor].items.push({ id: 'ax1', type: 'axe' });
    s.players[victim].sanity = 7;
    s.players[victim].items.push({ id: 'bar1', type: 'barricade' });
    s.availableItems = s.availableItems.filter((i) => i !== 'barricade' && i !== 'axe');

    // Nemôže zacieliť hráča bez Barikády ani samého seba
    expect(
      canPerformAction(s, { type: 'USE_AXE', itemId: 'ax1', mode: 'breakBarricade', target: third }),
    ).not.toBeNull();
    expect(
      canPerformAction(s, { type: 'USE_AXE', itemId: 'ax1', mode: 'breakBarricade', target: actor }),
    ).not.toBeNull();

    // Zničí súperovu Barikádu bez zmeny Sanity a mimo hry do konca noci
    s = applyAction(s, { type: 'USE_AXE', itemId: 'ax1', mode: 'breakBarricade', target: victim });
    expect(s.players[actor].items.some((i) => i.id === 'ax1')).toBe(false);
    expect(s.players[victim].items.some((i) => i.type === 'barricade')).toBe(false);
    expect(s.players[victim].sanity).toBe(7); // Sanity sa nezrovnala – vybrala sa iba akcia Rozbiť Barikádu
    expect(s.availableItems).not.toContain('barricade');

    // Na konci noci sa po rozbití Barikády už neuchráni pred Príšerou
    s.deck = [];
    s.windowCard = 'monster';
    s.players[victim].hand = [];
    s.players[victim].table = [cardN('v1', 'blue', 1)];
    s.players[actor].hand = [];
    s.players[actor].table = [cardN('a1', 'blue', 4), cardN('a2', 'red', 4)];
    s.players[third].hand = [];
    s.players[third].table = [cardN('t1', 'green', 4), cardN('t2', 'yellow', 4)];

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.roundResult?.kind).toBe('peek');
    expect(s.roundResult?.barricaded).toEqual([]);
    expect(s.roundResult?.victim).toBe(victim);
    expect(s.players[victim].sanity).toBe(3);

    // Na novej noci sa Barikáda opäť objaví v spoločnej ponuke
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.availableItems).toContain('barricade');
  });

  it('Barricade stays at full strength against Monster on Peek', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 27 }));
    s.deck = [];
    s.windowCard = 'monster';

    s.players[0].hand = [cardN('p0', 'blue', 1)];
    s.players[0].table = [];
    s.players[0].sanity = 7;
    s.players[0].items = [{ id: 'bar0', type: 'barricade' }];

    s.players[1].hand = [cardN('p1', 'red', 2)];
    s.players[1].table = [];
    s.players[1].sanity = 7;
    s.players[1].items = [];

    s.players[2].hand = [cardN('p2', 'green', 4), cardN('p2b', 'yellow', 4)];
    s.players[2].table = [];
    s.players[2].sanity = 7;
    s.players[2].items = [];

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.roundResult?.kind).toBe('peek');
    expect(s.roundResult?.barricaded).toEqual([0]);
    expect(s.roundResult?.victim).toBe(1);
    expect(s.players[0].sanity).toBe(7); // Barikáda zachránila pred Príšerou!
    expect(s.players[1].sanity).toBe(3); // Ďalší najnižší schytal −4 od Príšery
  });

  it('AI bot decides between breaking a Barricade and equalizing Sanity with Axe', () => {
    // Scenár A: bot má vysokú Sanity, súper s najnižším skóre drží Barikádu -> rozbije Barikádu
    const sBreak = drawDeckToMain(createGame({ playerCount: 4, seed: 61, allBots: true }));
    const botA = sBreak.players[sBreak.current];
    const barHolder = sBreak.players[(botA.id + 1) % 4];
    botA.sanity = 6;
    botA.items.push({ id: 'axA', type: 'axe' });
    botA.hand = [cardN('ba1', 'blue', 2)];
    botA.table = [];
    barHolder.sanity = 7;
    barHolder.items.push({ id: 'barA', type: 'barricade' });
    barHolder.hand = [];
    barHolder.table = [cardN('bh1', 'yellow', 1)];
    for (const p of sBreak.players) {
      if (p.id !== botA.id && p.id !== barHolder.id) {
        p.table = [cardN(`o${p.id}1`, 'red', 4), cardN(`o${p.id}2`, 'blue', 4)];
        p.hand = [cardN(`o${p.id}3`, 'green', 4)];
      }
    }
    sBreak.deck = sBreak.deck.slice(0, 3);
    const actBreak = chooseBotAction(getPlayerView(sBreak, botA.id), makeRng(5));
    expect(actBreak).toEqual({
      type: 'USE_AXE',
      itemId: 'axA',
      mode: 'breakBarricade',
      target: barHolder.id,
    });

    // Scenár B: bot má nízku Sanity (2) oproti zdravým súperom (7) a Barikádu má vedúci hráč -> zrovná Sanity
    const sEq = drawDeckToMain(createGame({ playerCount: 4, seed: 62, allBots: true }));
    const botB = sEq.players[sEq.current];
    const richHolder = sEq.players[(botB.id + 1) % 4];
    botB.sanity = 2;
    botB.items.push({ id: 'axB', type: 'axe' });
    botB.hand = [cardN('bb1', 'blue', 4), cardN('bb2', 'red', 4)];
    botB.table = [cardN('bb3', 'green', 4)];
    richHolder.sanity = 7;
    richHolder.items.push({ id: 'barB', type: 'barricade' });
    richHolder.table = [
      cardN('rh1', 'yellow', 4),
      cardN('rh2', 'red', 4),
      cardN('rh3', 'blue', 4),
    ];
    richHolder.hand = [cardN('rh4', 'green', 4), cardN('rh5', 'blue', 4)];
    for (const p of sEq.players) {
      if (p.id !== botB.id && p.id !== richHolder.id) {
        p.sanity = 7;
      }
    }
    const actEq = chooseBotAction(getPlayerView(sEq, botB.id), makeRng(6));
    expect(actEq).toEqual({ type: 'USE_AXE', itemId: 'axB', mode: 'equalize' });

    // Scenár C: bot vie o Príšere za oknom a rozbitie Barikády zachráni samotného bota pred Peekom
    const sMonster = drawDeckToMain(createGame({ playerCount: 4, seed: 63, allBots: true }));
    const botC = sMonster.players[sMonster.current];
    const lowHolder = sMonster.players[(botC.id + 1) % 4];
    botC.sanity = 4;
    botC.items.push({ id: 'axC', type: 'axe' });
    botC.hand = [cardN('bc1', 'blue', 2)];
    botC.table = [];
    lowHolder.sanity = 7;
    lowHolder.items.push({ id: 'barC', type: 'barricade' });
    lowHolder.hand = [];
    lowHolder.table = [cardN('lh1', 'yellow', 1)];
    for (const p of sMonster.players) {
      if (p.id !== botC.id && p.id !== lowHolder.id) {
        p.sanity = 6;
        p.table = [cardN(`m${p.id}1`, 'red', 4), cardN(`m${p.id}2`, 'blue', 4)];
        p.hand = [cardN(`m${p.id}3`, 'green', 4)];
      }
    }
    sMonster.windowCard = 'monster';
    sMonster.knowledge[botC.id].window = { card: 'monster', stale: false };
    sMonster.deck = sMonster.deck.slice(0, 3);
    const actMonster = chooseBotAction(getPlayerView(sMonster, botC.id), makeRng(7));
    expect(actMonster).toEqual({
      type: 'USE_AXE',
      itemId: 'axC',
      mode: 'breakBarricade',
      target: lowHolder.id,
    });
  });

  it('Peek tie-breaker deals full damage simultaneously to all tied players, Barricade skips only barricaded player, hands carry over', () => {
    // Scenár A: Hráč 0 a Hráč 1 sú na remíze 2 b., ale Hráč 1 má Barikádu -> Barikáda ochráni len Hráča 1, Hráč 0 schytá plnú stratu
    let s: GameState = drawDeckToMain(createGame({ playerCount: 3, seed: 5 }));
    s.deck = [];
    s.windowCard = 'empty';
    s.players[0].hand = [cardN('h0k', 'blue', 4)]; // karty v ruke sa do skóre nerátajú!
    s.players[0].table = [cardN('h0', 'blue', 2)];
    s.players[0].sanity = 6;
    s.players[0].items = [];

    s.players[1].hand = [cardN('h1k', 'red', 4)];
    s.players[1].table = [cardN('h1', 'red', 2)];
    s.players[1].sanity = 7;
    s.players[1].items = [{ id: 'bar1', type: 'barricade' }];

    s.players[2].hand = [cardN('h2k', 'green', 1)];
    s.players[2].table = [cardN('h2', 'green', 4)];
    s.players[2].sanity = 7;
    s.players[2].items = [];

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('peek');
    expect(s.roundResult?.barricaded).toEqual([1]);
    expect(s.roundResult?.victim).toBe(0);
    expect(s.roundResult?.victims).toEqual([0]);
    expect(s.roundResult?.triggeringScore).toBe(2);
    expect(s.players[0].sanity).toBe(5);
    expect(s.players[1].sanity).toBe(7);
    expect(s.roundResult?.playerSummaries).toHaveLength(3);
    expect(s.roundResult?.playerSummaries[0]).toMatchObject({
      playerId: 0,
      score: 2,
      damage: 1,
      sanityBefore: 6,
      sanityAfter: 5,
      isVictim: true,
    });
    expect(s.roundResult?.playerSummaries[1]).toMatchObject({
      playerId: 1,
      score: 2,
      damage: 0,
      barricaded: true,
      isVictim: false,
    });
    // Karty v ruke zostali zachované
    expect(s.players[0].hand.map((c) => c.id)).toEqual(['h0k']);
    expect(s.players[1].hand.map((c) => c.id)).toEqual(['h1k']);
    expect(s.players[2].hand.map((c) => c.id)).toEqual(['h2k']);

    // Ďalšie kolo rozdá 2 karty navyše a začne vo fáze draw s 3 kartami v ponuke
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.round).toBe(2);
    expect(s.phase).toBe('draw');
    expect(s.market.length).toBe(3);
    for (const p of s.players) {
      expect(p.hand.length).toBe(3);
    }
  });

  it('deals full simultaneous damage (NOT split) to all players tied for lowest score on Monster and Empty window', () => {
    // 1. Príšera (−4 Sanity): 2 hráči remizujú na najnižšom skóre (3 b.) -> obaja dostanú plných −4 Sanity!
    let sMonster = drawDeckToMain(createGame({ playerCount: 4, seed: 401 }));
    sMonster.deck = [];
    sMonster.windowCard = 'monster';

    sMonster.players[0].hand = [];
    sMonster.players[0].table = [cardN('m0', 'blue', 3)];
    sMonster.players[0].sanity = 7;
    sMonster.players[0].items = [];

    sMonster.players[1].hand = [];
    sMonster.players[1].table = [cardN('m1a', 'red', 1), cardN('m1b', 'green', 2)]; // 3 b. -> remíza!
    sMonster.players[1].sanity = 5;
    sMonster.players[1].items = [];

    sMonster.players[2].hand = [];
    sMonster.players[2].table = [cardN('m2', 'yellow', 4), cardN('m2b', 'blue', 4)]; // 8 b.
    sMonster.players[2].sanity = 7;
    sMonster.players[2].items = [];

    sMonster.players[3].hand = [];
    sMonster.players[3].table = [cardN('m3', 'red', 4)]; // 4 b.
    sMonster.players[3].sanity = 7;
    sMonster.players[3].items = [];

    sMonster = applyAction(sMonster, { type: 'END_TURN' });
    expect(sMonster.phase).toBe('roundEnd');
    expect(sMonster.roundResult?.kind).toBe('peek');
    expect(sMonster.roundResult?.triggeringScore).toBe(3);
    expect(sMonster.roundResult?.victims).toEqual([0, 1]);
    expect(sMonster.roundResult?.sanityLoss).toBe(4);
    expect(sMonster.players[0].sanity).toBe(3); // 7 - 4 (plné poškodenie)
    expect(sMonster.players[1].sanity).toBe(1); // 5 - 4 (plné poškodenie, nedelí sa!)
    expect(sMonster.players[2].sanity).toBe(7);
    expect(sMonster.players[3].sanity).toBe(7);

    const summaries = sMonster.roundResult!.playerSummaries;
    expect(summaries).toHaveLength(4);
    expect(summaries[0]).toMatchObject({ playerId: 0, score: 3, damage: 4, sanityBefore: 7, sanityAfter: 3, isVictim: true });
    expect(summaries[1]).toMatchObject({ playerId: 1, score: 3, damage: 4, sanityBefore: 5, sanityAfter: 1, isVictim: true });
    expect(summaries[2]).toMatchObject({ playerId: 2, score: 8, damage: 0, isVictim: false });
    expect(summaries[3]).toMatchObject({ playerId: 3, score: 4, damage: 0, isVictim: false });

    // 2. Prázdne okno (−1 Sanity): 3 hráči na remíze, z toho 1 má Baterku -> 2 schytajú plných −1, 1 má 0 vďaka Baterke
    let sEmpty = drawDeckToMain(createGame({ playerCount: 4, seed: 402 }));
    sEmpty.deck = [];
    sEmpty.windowCard = 'empty';
    sEmpty.players[0].hand = [];
    sEmpty.players[0].table = [cardN('e0', 'blue', 2)];
    sEmpty.players[0].items = [{ id: 'fl0', type: 'flashlight' }];

    sEmpty.players[1].hand = [];
    sEmpty.players[1].table = [{ id: 'sp1', kind: 'spy' }]; // Spy = 2 body! Remíza s hráčom 0 a 2
    sEmpty.players[1].items = [];

    sEmpty.players[2].hand = [];
    sEmpty.players[2].table = [cardN('e2', 'red', 2)];
    sEmpty.players[2].items = [];

    sEmpty.players[3].hand = [];
    sEmpty.players[3].table = [cardN('e3', 'green', 4)];
    sEmpty.players[3].items = [];

    sEmpty = applyAction(sEmpty, { type: 'END_TURN' });
    expect(sEmpty.roundResult?.victims).toEqual([0, 1, 2]);
    expect(sEmpty.roundResult?.flashlightUsers).toEqual([0]);
    expect(sEmpty.players[0].sanity).toBe(7); // Baterka zachránila
    expect(sEmpty.players[1].sanity).toBe(6); // Plných -1
    expect(sEmpty.players[2].sanity).toBe(6); // Plných -1
    expect(sEmpty.players[3].sanity).toBe(7);

    // 3. Ak jediný najnižší hráč má Barikádu a ďalší 2 sú v remíze -> obaja remizujúci schytajú plných −4 naraz (a môžu vypadnúť obaja)
    let sCascade = drawDeckToMain(createGame({ playerCount: 3, seed: 403 }));
    sCascade.deck = [];
    sCascade.windowCard = 'monster';
    sCascade.players[0].hand = [cardN('c0', 'blue', 1)];
    sCascade.players[0].table = [];
    sCascade.players[0].items = [{ id: 'bar0', type: 'barricade' }];
    sCascade.players[0].sanity = 7;

    sCascade.players[1].hand = [cardN('c1', 'red', 3)];
    sCascade.players[1].table = [];
    sCascade.players[1].items = [];
    sCascade.players[1].sanity = 3; // vypadne (3 - 4 = 0)

    sCascade.players[2].hand = [cardN('c2', 'green', 3)];
    sCascade.players[2].table = [];
    sCascade.players[2].items = [];
    sCascade.players[2].sanity = 4; // tiež vypadne (4 - 4 = 0)

    sCascade = applyAction(sCascade, { type: 'END_TURN' });
    expect(sCascade.phase).toBe('gameOver');
    expect(sCascade.winner).toBe(0);
    expect(sCascade.roundResult?.barricaded).toEqual([0]);
    expect(sCascade.roundResult?.victims).toEqual([1, 2]);
    expect(sCascade.roundResult?.eliminated).toEqual([1, 2]);
    expect(sCascade.players[1].alive).toBe(false);
    expect(sCascade.players[2].alive).toBe(false);
  });

  it('allows holding > handLimit during turn, transitions to discard phase on END_TURN, and discards chosen excess cards to discard pile', () => {
    let s = createGame({ playerCount: 3, seed: 19 });
    const starterId = s.current;
    const p = s.players[starterId];

    // Simulácia: hráč začína novú noc so 6 kartami + dostal 2 = 8, potom doberie 1 = 9 kariet
    p.hand = [
      cardN('a1', 'blue', 1),
      cardN('a2', 'blue', 2),
      cardN('a3', 'blue', 3),
      cardN('a4', 'blue', 4),
      cardN('a5', 'red', 1),
      cardN('a6', 'red', 2),
      cardN('a7', 'red', 3),
      cardN('a8', 'red', 4),
    ];
    s = applyAction(s, { type: 'DRAW_DECK' });
    expect(s.phase).toBe('main');
    expect(s.players[starterId].hand.length).toBe(9);

    // Počas ťahu nie je blokovaný – smie voľne vykladať / hrať karty bez auto-discardu
    s = applyAction(s, { type: 'LAY_DOWN', cardId: 'a8' });
    expect(s.phase).toBe('main');
    expect(s.players[starterId].hand.length).toBe(8);
    expect(s.players[starterId].table.map((c) => c.id)).toEqual(['a8']);

    // Pokus ukončiť ťah s 8 kartami (limit 6) prejde do fázy 'discard' a NEPOSUNIE ťah
    s.turnState.cardActions = 2; // aj pri vyčerpaných kartových akciách
    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('discard');
    expect(s.current).toBe(starterId);
    expect(s.players[starterId].hand.length).toBe(8);

    // Vo fáze 'discard' sú iné akcie aj nesprávny počet / duplicity / cudzie karty odmietnuté
    expect(canPerformAction(s, { type: 'LAY_DOWN', cardId: 'a7' })).not.toBeNull();
    expect(canPerformAction(s, { type: 'END_TURN' })).not.toBeNull();
    expect(canPerformAction(s, { type: 'DISCARD_EXCESS', cardIds: ['a1'] })).not.toBeNull();
    expect(canPerformAction(s, { type: 'DISCARD_EXCESS', cardIds: ['a1', 'a1'] })).not.toBeNull();
    expect(canPerformAction(s, { type: 'DISCARD_EXCESS', cardIds: ['a1', 'a2', 'a3'] })).not.toBeNull();
    expect(canPerformAction(s, { type: 'DISCARD_EXCESS', cardIds: ['a1', 'missing'] })).not.toBeNull();

    // Potvrdenie presne (8 - 6 = 2) kariet pošle karty na odhadzovací balíček (nie na stôl) a posunie ťah
    const discardBefore = s.discard.length;
    s = applyAction(s, { type: 'DISCARD_EXCESS', cardIds: ['a5', 'a6'] });
    expect(s.phase).toBe('draw');
    expect(s.current).not.toBe(starterId);
    expect(s.players[starterId].hand.length).toBe(6);
    expect(s.players[starterId].table.map((c) => c.id)).toEqual(['a8']); // stôl ostal bez a5, a6
    expect(s.discard.length).toBe(discardBefore + 2);
    expect(s.discard.slice(-2).map((c) => c.id)).toEqual(['a5', 'a6']);
    expect(s.events.some((e) => e.type === 'discardExcess' && e.player === starterId)).toBe(true);
  });

  it('requires discarding excess cards before resolving end-of-night Peek when deck is empty', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 29 }));
    const actor = s.current;
    const other1 = (actor + 1) % 3;
    const other2 = (actor + 2) % 3;

    s.deck = [];
    s.windowCard = 'empty';
    // Actor má 7 kariet (súčet 14, ale po odhodení red 4 ostane 10 < other1(12) a other2(12))
    s.players[actor].hand = [
      cardN('x1', 'blue', 1),
      cardN('x2', 'blue', 1),
      cardN('x3', 'blue', 2),
      cardN('x4', 'blue', 2),
      cardN('x5', 'blue', 2),
      cardN('x6', 'blue', 2),
      cardN('x7', 'red', 4),
    ];
    s.players[actor].table = [];
    s.players[other1].hand = [cardN('o1', 'green', 4), cardN('o2', 'green', 4), cardN('o3', 'yellow', 4)];
    s.players[other1].table = [];
    s.players[other2].hand = [cardN('p1', 'red', 4), cardN('p2', 'red', 4), cardN('p3', 'yellow', 4)];
    s.players[other2].table = [];

    // END_TURN najprv vyžiada odhodenie prebytku, ešte nevyhodnotí Peek
    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('discard');
    expect(s.roundResult).toBeNull();

    // Po odhodení x7 (4 b.) sa hneď vyhodnotí Peek s 6 kartami v ruke (10 b.)
    s = applyAction(s, { type: 'DISCARD_EXCESS', cardIds: ['x7'] });
    expect(s.phase).toBe('roundEnd');
    expect(s.players[actor].hand.length).toBe(6);
    expect(s.discard.some((c) => c.id === 'x7')).toBe(true);
    expect(s.roundResult?.kind).toBe('peek');
    expect(s.roundResult?.victim).toBe(actor);
  });

  it('PlayerView hides opponent hands and private logs, but exposes Market', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 23 }));
    const actor = s.current;
    const other = (actor + 1) % 3;
    s.players[actor].sanity = 5;
    s = applyAction(s, { type: 'SNEAK_PEEK' });

    const vActor = getPlayerView(s, actor);
    const vOther = getPlayerView(s, other);

    expect(vActor.me.hand).not.toBeNull();
    expect(vActor.players[other].hand).toBeNull();
    expect(vActor.knowledge.window).not.toBeNull();
    expect(vOther.knowledge.window).toBeNull();
    expect(vOther.market.length).toBe(3);
    expect(vOther.log.some((l) => l.text.includes('Tajne si videl'))).toBe(false);
  });

  it('no card has 0 points: Spy scores 2, Rotation/Steal score 4, and Universal scores 5', () => {
    const deck = createDeck();
    expect(deck.every((c) => cardPoints(c) > 0)).toBe(true);
    expect(cardPoints({ id: 'r', kind: 'rotation' })).toBe(4);
    expect(cardPoints({ id: 'st', kind: 'steal' })).toBe(4);
    expect(cardPoints({ id: 'sp', kind: 'spy' })).toBe(2);
    expect(cardPoints({ id: 'u', kind: 'universal' })).toBe(5);

    // Špeciálne karty a Universal sa počítajú do skóre pri Peeku (iba vyložené na stole)
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 31 }));
    s.deck = [];
    s.windowCard = 'empty';
    s.players[0].hand = [];
    s.players[0].table = [{ id: 'u1', kind: 'universal' }]; // 5 bodov
    s.players[1].hand = [];
    s.players[1].table = [{ id: 'sp1', kind: 'spy' }]; // 2 body -> najnižší!
    s.players[2].hand = [];
    s.players[2].table = [cardN('c1', 'blue', 3)]; // 3 body
    expect(sumPoints(s.players[0].table)).toBe(5);
    expect(sumPoints(s.players[1].table)).toBe(2);

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.roundResult?.victim).toBe(1);
    expect(s.roundResult?.victims).toEqual([1]);
    expect(s.roundResult?.triggeringScore).toBe(2);
  });

  it('shared item supply removes crafted item from board and resets on next round', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 44 }));
    expect(s.availableItems).toEqual(ALL_ITEMS);

    const p0 = s.players[s.current];
    p0.hand = [
      cardN('b1', 'blue', 1),
      cardN('b2', 'blue', 2),
      cardN('b3', 'blue', 3),
      cardN('b4', 'blue', 4),
    ];
    s = applyAction(s, { type: 'CRAFT', cardIds: ['b1', 'b2', 'b3', 'b4'], item: 'flashlight' });
    expect(s.availableItems).not.toContain('flashlight');
    expect(s.availableItems.length).toBe(4);

    // Ďalší hráč už nemôže vyrobiť Baterku, lebo zmizla z ponuky
    s = drawDeckToMain(applyAction(s, { type: 'END_TURN' }));
    const p1 = s.players[s.current];
    p1.hand = [
      cardN('b5', 'blue', 1),
      cardN('b6', 'blue', 2),
      cardN('b7', 'blue', 3),
      cardN('b8', 'blue', 4),
    ];
    expect(
      canPerformAction(s, { type: 'CRAFT', cardIds: ['b5', 'b6', 'b7', 'b8'], item: 'flashlight' }),
    ).not.toBeNull();

    // Na novej noci sa ponuka 5 predmetov obnoví
    s.deck = [];
    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('roundEnd');
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.availableItems).toEqual(ALL_ITEMS);
  });

  it('crafting works strictly from hand (table cards are ignored and rejected) and leaves table intact', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 51 }));
    const p = s.players[s.current];

    // 3 modré v ruke + 1 modrá na stole => NIE JE možné vyrobiť Baterku ani zvýrazniť „Máš karty!“
    p.hand = [cardN('b1', 'blue', 1), cardN('b2', 'blue', 2), cardN('b3', 'blue', 3)];
    p.table = [cardN('b4', 'blue', 4)];
    expect(getCraftableItems(p.hand, s.config.maxUniversalsPerCombo, s.availableItems).has('flashlight')).toBe(
      false,
    );
    expect(canCraft(s, ['b1', 'b2', 'b3', 'b4'], 'flashlight')).not.toBeNull();
    expect(
      canPerformAction(s, { type: 'CRAFT', cardIds: ['b1', 'b2', 'b3', 'b4'], item: 'flashlight' }),
    ).not.toBeNull();

    // 2 modré v ruke + 2 Universal na stole => Universal na stole sa tiež nedá použiť na crafting
    p.hand = [cardN('b1', 'blue', 1), cardN('b2', 'blue', 2)];
    p.table = [
      { id: 'u1', kind: 'universal' },
      { id: 'u2', kind: 'universal' },
    ];
    expect(getCraftableItems(p.hand, s.config.maxUniversalsPerCombo, s.availableItems).size).toBe(0);
    expect(canCraft(s, ['b1', 'b2', 'u1', 'u2'], 'flashlight')).not.toBeNull();

    // 2 modré + 2 Universal v ruke + ďalšia karta na stole => úspešná výroba, stôl ostáva nedotknutý
    p.hand = [
      cardN('b1', 'blue', 1),
      cardN('b2', 'blue', 2),
      { id: 'u1', kind: 'universal' },
      { id: 'u2', kind: 'universal' },
    ];
    p.table = [cardN('t1', 'red', 4)];
    expect(getCraftableItems(p.hand, s.config.maxUniversalsPerCombo, s.availableItems).has('flashlight')).toBe(
      true,
    );
    expect(canCraft(s, ['b1', 'b2', 'u1', 'u2'], 'flashlight')).toBeNull();
    s = craftItem(s, ['b1', 'b2', 'u1', 'u2'], 'flashlight');
    expect(s.players[s.current].items.map((i) => i.type)).toEqual(['flashlight']);
    expect(s.players[s.current].hand).toEqual([]);
    expect(s.players[s.current].table.map((c) => c.id)).toEqual(['t1']);
  });

  it('rejects special cards (Rotation, Spy, Steal Blind) in all recipes including Key with matching point values', () => {
    // Rotation a Steal Blind majú 4 body a Spy má 2 body, ale pre Kľúč neplatia ako čísla 4 ani 2
    expect(
      validRecipes(
        [
          cardN('n1', 'blue', 2),
          cardN('n2', 'red', 2),
          cardN('n3', 'green', 2),
          { id: 'spy', kind: 'spy' },
        ],
        2,
      ),
    ).toEqual([]);
    expect(
      validRecipes(
        [
          cardN('n1', 'blue', 4),
          cardN('n2', 'red', 4),
          cardN('n3', 'green', 4),
          { id: 'rot', kind: 'rotation' },
        ],
        2,
      ),
    ).toEqual([]);
    expect(
      validRecipes(
        [
          cardN('n1', 'blue', 4),
          cardN('n2', 'red', 4),
          { id: 'spy', kind: 'spy' },
          { id: 'stl', kind: 'steal' },
        ],
        2,
      ),
    ).toEqual([]);
    expect(
      validRecipes(
        [
          { id: 'r1', kind: 'rotation' },
          { id: 'r2', kind: 'spy' },
          { id: 'r3', kind: 'steal' },
          { id: 'r4', kind: 'rotation' },
        ],
        2,
      ),
    ).toEqual([]);
    expect(
      validRecipes(
        [
          cardN('n1', 'blue', 4),
          { id: 'spy', kind: 'spy' },
          { id: 'u1', kind: 'universal' },
          { id: 'u2', kind: 'universal' },
        ],
        2,
      ),
    ).toEqual([]);

    const s = drawDeckToMain(createGame({ playerCount: 3, seed: 52 }));
    const p = s.players[s.current];
    p.hand = [
      cardN('n1', 'blue', 4),
      cardN('n2', 'red', 4),
      { id: 'rot', kind: 'rotation' },
      { id: 'spy', kind: 'spy' },
      { id: 'stl', kind: 'steal' },
    ];
    expect(getCraftableItems(p.hand, s.config.maxUniversalsPerCombo, s.availableItems).size).toBe(0);
    expect(canCraft(s, ['n1', 'n2', 'rot', 'spy'], 'key')).not.toBeNull();
  });

  it('AI bot does not rely on table cards for crafting and keeps target recipe cards in hand', () => {
    // 1. Karty na stole bot nepočíta do receptu (neskúsi vyrobiť ani neberie Market kvôli kartám na stole)
    const sTable = drawDeckToMain(createGame({ playerCount: 4, seed: 81, allBots: true }));
    const bot1 = sTable.players[sTable.current];
    bot1.hand = [cardN('y1', 'yellow', 2)];
    bot1.table = [cardN('y2', 'yellow', 1), cardN('y3', 'yellow', 3), cardN('y4', 'yellow', 4)];
    const act1 = chooseBotAction(getPlayerView(sTable, bot1.id), makeRng(11));
    expect(act1.type).not.toBe('CRAFT');

    // 2. Keď bot cieli na Barikádu (2 žlté + Universal v ruke) a má aj inú vysokú kartu, nevykladá žlté ani Universal
    const sHold = drawDeckToMain(createGame({ playerCount: 4, seed: 82, allBots: true }));
    const bot2 = sHold.players[sHold.current];
    bot2.hand = [
      cardN('y4', 'yellow', 4),
      cardN('y3', 'yellow', 3),
      { id: 'u1', kind: 'universal' },
      cardN('b4', 'blue', 4),
      cardN('g3', 'green', 3),
    ];
    bot2.table = [];
    for (let seed = 1; seed <= 20; seed++) {
      const act = chooseBotAction(getPlayerView(sHold, bot2.id), makeRng(seed));
      if (act.type === 'LAY_DOWN') {
        expect(['y4', 'y3', 'u1']).not.toContain(act.cardId);
      }
    }

    // 3. Pri pretečení limitu ruky (discard) bot nevyhodí nízke žlté karty z 3/4 receptu na Barikádu
    const sOver = drawDeckToMain(createGame({ playerCount: 4, seed: 83, allBots: true }));
    const bot3 = sOver.players[sOver.current];
    sOver.phase = 'discard';
    bot3.hand = [
      cardN('y1', 'yellow', 1),
      cardN('y2', 'yellow', 2),
      cardN('y3', 'yellow', 3),
      cardN('b2', 'blue', 2),
      cardN('r3', 'red', 3),
      cardN('g3', 'green', 3),
      { id: 'sp1', kind: 'spy' },
    ];
    const actOver = chooseBotAction(getPlayerView(sOver, bot3.id), makeRng(17));
    expect(actOver).toEqual({ type: 'DISCARD_EXCESS', cardIds: ['b2'] });
  });

  it('findDefaultCraftIds selects lowest color cards, fills with Universals, and handles Key', () => {
    const colorHand: Card[] = [
      cardN('b4', 'blue', 4),
      cardN('b1', 'blue', 1),
      cardN('b3', 'blue', 3),
      cardN('b2', 'blue', 2),
      cardN('b4b', 'blue', 4),
      { id: 'u1', kind: 'universal' },
    ];
    expect(findDefaultCraftIds(colorHand, 'flashlight', 2)).toEqual(['b1', 'b2', 'b3', 'b4']);

    const uniHand: Card[] = [
      cardN('r4', 'red', 4),
      cardN('r2', 'red', 2),
      { id: 'u1', kind: 'universal' },
      { id: 'u2', kind: 'universal' },
      { id: 'u3', kind: 'universal' },
    ];
    expect(findDefaultCraftIds(uniHand, 'boot', 2)).toEqual(['r2', 'r4', 'u1', 'u2']);

    const keyHand: Card[] = [
      cardN('g1', 'green', 1),
      cardN('b3', 'blue', 3),
      cardN('r3', 'red', 3),
      cardN('y3', 'yellow', 3),
      { id: 'u1', kind: 'universal' },
      { id: 'sp1', kind: 'spy' },
    ];
    expect(findDefaultCraftIds(keyHand, 'key', 2)).toEqual(['b3', 'r3', 'y3', 'u1']);
    expect(findDefaultCraftIds(keyHand, 'axe', 2)).toEqual([]);
  });

  it('assigns random unique role/character identities to all players at game start', () => {
    const s = createGame({ playerCount: 4, seed: 99 });
    const portraits = s.players.map((p) => p.portrait);
    expect(new Set(portraits).size).toBe(4);
    for (const p of s.players) {
      expect(PORTRAIT_IDS).toContain(p.portrait);
      expect(p.name).toBe(getRoleName(p.portrait));
    }

    const sAlt = createGame({ playerCount: 4, seed: 2026 });
    expect(new Set(sAlt.players.map((p) => p.portrait)).size).toBe(4);
    expect(sAlt.players.map((p) => p.portrait)).not.toEqual(portraits);
  });

  it('Steal Blind performs a blind swap, never returns the given card, conserves all 46 cards, and scopes private events', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 303 }));
    const actor = s.current;
    const target = (actor + 1) % 3;
    const third = (actor + 2) % 3;

    // Presunieme reálne karty z balíčka, aby sme overili konzerváciu všetkých 46 kariet
    const pool = [...s.deck, ...s.market, ...s.discard, ...s.players.flatMap((p) => [...p.hand, ...p.table])];
    const stealCard = pool.find((c) => c.kind === 'steal')!;
    const rest = pool.filter((c) => c.id !== stealCard.id);
    const giveCard = rest[0];
    const actorKeep = rest[1];
    const targetCard1 = rest[2];
    const targetCard2 = rest[3];
    const thirdCard = rest[4];
    s.players[actor].hand = [stealCard, giveCard, actorKeep];
    s.players[actor].table = [];
    s.players[target].hand = [targetCard1, targetCard2];
    s.players[target].table = [];
    s.players[third].hand = [thirdCard];
    s.players[third].table = [];
    s.market = rest.slice(5, 8);
    s.deck = rest.slice(8);
    s.discard = [];

    // Overíme viacero seedov RNG, aby sme vylúčili vrátenie práve odovzdanej karty
    for (let rngSeed = 1; rngSeed <= 20; rngSeed++) {
      const trial = { ...s, rng: rngSeed };
      const after = applyAction(trial, {
        type: 'PLAY_STEAL',
        cardId: stealCard.id,
        target,
        giveCardId: giveCard.id,
      });
      expect(after.turnState.cardActions).toBe(1);
      expect(after.discard.map((c) => c.id)).toEqual([stealCard.id]);
      expect(after.players[actor].hand.length).toBe(2);
      expect(after.players[target].hand.length).toBe(2);
      expect(after.players[actor].hand.some((c) => c.id === giveCard.id)).toBe(false);
      expect(after.players[actor].hand.some((c) => c.id === actorKeep.id)).toBe(true);
      expect(after.players[target].hand.some((c) => c.id === giveCard.id)).toBe(true);

      const received = after.players[actor].hand.find((c) => c.id !== actorKeep.id)!;
      expect([targetCard1.id, targetCard2.id]).toContain(received.id);

      const allIds = new Set<string>([
        ...after.deck.map((c) => c.id),
        ...after.market.map((c) => c.id),
        ...after.discard.map((c) => c.id),
        ...after.players.flatMap((p) => [...p.hand, ...p.table].map((c) => c.id)),
      ]);
      expect(allIds.size).toBe(46);

      // Viditeľnosť súkromného eventu stealResult: iba aktér a cieľ
      const vActor = getPlayerView(after, actor);
      const vTarget = getPlayerView(after, target);
      const vThird = getPlayerView(after, third);
      const evActor = vActor.events.find((e) => e.type === 'stealResult');
      const evTarget = vTarget.events.find((e) => e.type === 'stealResult');
      expect(evActor).toMatchObject({
        type: 'stealResult',
        player: actor,
        target,
        card: { id: received.id },
        givenCard: { id: giveCard.id },
      });
      expect(evTarget).toMatchObject({
        type: 'stealResult',
        player: actor,
        target,
        card: { id: received.id },
        givenCard: { id: giveCard.id },
      });
      expect(vThird.events.some((e) => e.type === 'stealResult')).toBe(false);
      expect(vThird.events.some((e) => e.type === 'steal')).toBe(true);
      expect(vThird.log.some((l) => l.text.includes('Vymenil si') || l.text.includes('ti vymenil kartu'))).toBe(
        false,
      );
    }
  });

  it('Steal Blind rejects solo card in hand (still allows LAY_DOWN), invalid giveCardId, and empty target hand', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 304 }));
    const actor = s.current;
    const target = (actor + 1) % 3;

    // Len samotný Steal Blind v ruke -> efekt je zablokovaný, ale vyloženie na stôl pre 4 b. funguje
    s.players[actor].hand = [{ id: 'st-only', kind: 'steal' }];
    s.players[target].hand = [cardN('t1', 'blue', 2)];
    expect(
      canPerformAction(s, { type: 'PLAY_STEAL', cardId: 'st-only', target, giveCardId: 'st-only' }),
    ).not.toBeNull();
    expect(
      canPerformAction(s, { type: 'PLAY_STEAL', cardId: 'st-only', target, giveCardId: 'missing' }),
    ).not.toBeNull();
    expect(canPerformAction(s, { type: 'LAY_DOWN', cardId: 'st-only' })).toBeNull();
    const laid = applyAction(s, { type: 'LAY_DOWN', cardId: 'st-only' });
    expect(laid.players[actor].table.map((c) => c.id)).toEqual(['st-only']);
    expect(sumPoints(laid.players[actor].table)).toBe(4);

    // S druhou kartou v ruke: odmietne giveCardId === cardId, neexistujúcu kartu aj prázdnu ruku súpera
    s.players[actor].hand = [{ id: 'st-1', kind: 'steal' }, cardN('g1', 'red', 1)];
    expect(
      canPerformAction(s, { type: 'PLAY_STEAL', cardId: 'st-1', target, giveCardId: 'st-1' }),
    ).not.toBeNull();
    expect(
      canPerformAction(s, { type: 'PLAY_STEAL', cardId: 'st-1', target, giveCardId: 'nope' }),
    ).not.toBeNull();
    s.players[target].hand = [];
    expect(
      canPerformAction(s, { type: 'PLAY_STEAL', cardId: 'st-1', target, giveCardId: 'g1' }),
    ).not.toBeNull();
  });

  it('AI bot picks lowest-value unprotected card for Steal Blind and skips effect when alone in hand', () => {
    const s = drawDeckToMain(createGame({ playerCount: 4, seed: 305, allBots: true }));
    const bot = s.players[s.current];
    const opp = s.players[(bot.id + 1) % 4];
    bot.sanity = 2; // bez Sneak Peeku
    bot.table = [];
    for (const p of s.players) {
      if (p.id !== bot.id) {
        p.table = [];
        p.hand = [cardN(`o${p.id}a`, 'green', 3)];
      }
    }
    opp.hand = [cardN('opp1', 'blue', 4), cardN('opp2', 'red', 4)];

    // 1. V ruke je chránený pár žltých (1, 2 na Barikádu), nechránená modrá 2 a červená 4 -> bot odovzdá modrú 2
    bot.hand = [
      { id: 'st-bot', kind: 'steal' },
      cardN('y1', 'yellow', 1),
      cardN('y2', 'yellow', 2),
      cardN('b2', 'blue', 2),
      cardN('r4', 'red', 4),
    ];
    const act = chooseBotAction(getPlayerView(s, bot.id), makeRng(10));
    expect(act).toEqual({
      type: 'PLAY_STEAL',
      cardId: 'st-bot',
      target: opp.id,
      giveCardId: 'b2',
    });

    // 2. Keď je Steal Blind jediná karta v ruke, bot nesmie zahrať PLAY_STEAL
    bot.hand = [{ id: 'st-solo', kind: 'steal' }];
    const actSolo = chooseBotAction(getPlayerView(s, bot.id), makeRng(11));
    expect(actSolo.type).not.toBe('PLAY_STEAL');
  });
});
