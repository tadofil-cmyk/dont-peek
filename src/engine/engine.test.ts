import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../ai/bot';
import {
  ALL_ITEMS,
  cardPoints,
  createDeck,
  getCraftableItems,
  sumPoints,
  validRecipes,
} from './cards';
import { applyAction, canCraft, canPerformAction, craftItem, createGame } from './engine';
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
  it('deck has 48 cards (32 colored + 16 special)', () => {
    const deck = createDeck();
    expect(deck.length).toBe(48);
    expect(deck.filter((c) => c.kind === 'number').length).toBe(32);
    expect(deck.filter((c) => c.kind === 'rotation').length).toBe(4);
    expect(deck.filter((c) => c.kind === 'steal').length).toBe(4);
    expect(deck.filter((c) => c.kind === 'spy').length).toBe(4);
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
    expect(s.deck.length).toBe(48 - 8 - 3);
  });

  it('open Market draw gives chosen card, immediately refills slot from deck, and conserves all 48 cards', () => {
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

    // Konzervácia všetkých 48 kariet
    const allIds = new Set<string>([
      ...s.deck.map((c) => c.id),
      ...s.market.map((c) => c.id),
      ...s.discard.map((c) => c.id),
      ...s.players.flatMap((p) => [...p.hand, ...p.table].map((c) => c.id)),
    ]);
    expect(allIds.size).toBe(48);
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

  it('starts every round with locked doors, hides state after Key, and handles Boot failure vs success', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 11 }));
    const actor = s.current;
    const other = (actor + 1) % 3;

    // Na začiatku kola sú dvere zamknuté a všetci to vedia
    expect(s.door).toBe('locked');
    expect(s.knowledge[actor].door).toBe('locked');
    expect(s.knowledge[other].door).toBe('locked');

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
    s.windowCard = 'empty';
    s.players[other].items.push({ id: 'fl1', type: 'flashlight' });
    s = applyAction(s, { type: 'USE_BOOT', itemId: 'bt2', target: other });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('kick');
    expect(s.roundResult?.flashlightUsed).toBe(true);
    expect(s.roundResult?.sanityLoss).toBe(0);
    expect(s.players[other].sanity).toBe(7);

    // V novom kole sú dvere opäť zamknuté a všetci to vedia
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.door).toBe('locked');
    expect(s.players.every((p) => s.knowledge[p.id].door === 'locked')).toBe(true);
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
    s.players[victim].hand = [cardN('v1', 'blue', 1)];
    s.players[victim].table = [];
    s.players[actor].hand = [cardN('a1', 'blue', 4), cardN('a2', 'red', 4)];
    s.players[actor].table = [];
    s.players[third].hand = [cardN('t1', 'green', 4), cardN('t2', 'yellow', 4)];
    s.players[third].table = [];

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

  it('Peek tie-breaker prefers higher sanity, Barricade passes to next lowest, hands carry over', () => {
    let s: GameState = drawDeckToMain(createGame({ playerCount: 3, seed: 5 }));
    s.deck = [];
    s.windowCard = 'empty';
    s.players[0].hand = [cardN('h0', 'blue', 2)];
    s.players[0].table = [];
    s.players[0].sanity = 6;
    s.players[0].items = [];

    s.players[1].hand = [cardN('h1', 'red', 2)];
    s.players[1].table = [];
    s.players[1].sanity = 7;
    s.players[1].items = [{ id: 'bar1', type: 'barricade' }];

    s.players[2].hand = [cardN('h2', 'green', 4)];
    s.players[2].table = [];
    s.players[2].sanity = 7;
    s.players[2].items = [];

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('roundEnd');
    expect(s.roundResult?.kind).toBe('peek');
    expect(s.roundResult?.barricaded).toEqual([1]);
    expect(s.roundResult?.victim).toBe(0);
    expect(s.players[0].sanity).toBe(5);
    // Karty v ruke zostali zachované
    expect(s.players[0].hand.map((c) => c.id)).toEqual(['h0']);
    expect(s.players[1].hand.map((c) => c.id)).toEqual(['h1']);
    expect(s.players[2].hand.map((c) => c.id)).toEqual(['h2']);

    // Ďalšie kolo rozdá 2 karty navyše a začne vo fáze draw s 3 kartami v ponuke
    s = applyAction(s, { type: 'NEXT_ROUND' });
    expect(s.round).toBe(2);
    expect(s.phase).toBe('draw');
    expect(s.market.length).toBe(3);
    for (const p of s.players) {
      expect(p.hand.length).toBe(3);
    }
  });

  it('hand limit overflow forces laying down cards without consuming cardActions', () => {
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 19 }));
    const p = s.players[s.current];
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
    s.turnState.cardActions = 2; // už vyčerpané
    s = applyAction(s, { type: 'END_TURN' });
    expect(s.phase).toBe('overflow');

    s = applyAction(s, { type: 'LAY_DOWN', cardId: 'a7' });
    expect(s.phase).toBe('overflow');
    s = applyAction(s, { type: 'LAY_DOWN', cardId: 'a8' });
    expect(s.phase).toBe('draw');
    expect(s.players[p.id].hand.length).toBe(6);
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

  it('no card has 0 points: special cards score 4 and Universal scores 5', () => {
    const deck = createDeck();
    expect(deck.every((c) => cardPoints(c) > 0)).toBe(true);
    expect(cardPoints({ id: 'r', kind: 'rotation' })).toBe(4);
    expect(cardPoints({ id: 'st', kind: 'steal' })).toBe(4);
    expect(cardPoints({ id: 'sp', kind: 'spy' })).toBe(4);
    expect(cardPoints({ id: 'u', kind: 'universal' })).toBe(5);

    // Špeciálne karty a Universal sa počítajú do skóre pri Peeku (stôl + ruka)
    let s = drawDeckToMain(createGame({ playerCount: 3, seed: 31 }));
    s.deck = [];
    s.windowCard = 'empty';
    s.players[0].hand = [{ id: 'u1', kind: 'universal' }]; // 5 bodov
    s.players[0].table = [];
    s.players[1].hand = [];
    s.players[1].table = [{ id: 'sp1', kind: 'spy' }]; // 4 body
    s.players[2].hand = [cardN('c1', 'blue', 3)]; // 3 body -> najnižší!
    s.players[2].table = [];
    expect(sumPoints(s.players[0].hand)).toBe(5);
    expect(sumPoints(s.players[1].table)).toBe(4);

    s = applyAction(s, { type: 'END_TURN' });
    expect(s.roundResult?.victim).toBe(2);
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

  it('rejects special cards (Rotation, Spy, Steal Blind) in all recipes including Key with 4-point specials', () => {
    // Rotation, Spy a Steal Blind majú hodnotu 4 body, ale pre Kľúč neplatia ako číslo 4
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

    // 3. Pri pretečení limitu ruky (overflow) bot nevyhodí nízke žlté karty z 3/4 receptu na Barikádu
    const sOver = drawDeckToMain(createGame({ playerCount: 4, seed: 83, allBots: true }));
    const bot3 = sOver.players[sOver.current];
    sOver.phase = 'overflow';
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
    expect(actOver).toEqual({ type: 'LAY_DOWN', cardId: 'b2' });
  });
});
