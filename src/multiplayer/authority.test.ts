import { describe, expect, it } from 'vitest';
import { getRoleName, PORTRAIT_IDS } from '../engine/engine';
import { makeRng } from '../engine/rng';
import { HostAuthority } from './authority';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from './roomCode';

describe('Room codes', () => {
  it('generates valid 4-char uppercase codes and normalizes user input', () => {
    for (let i = 0; i < 30; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(4);
      expect(isValidRoomCode(code)).toBe(true);
    }
    expect(normalizeRoomCode(' k7-m p 9 ')).toBe('K7MP');
    expect(isValidRoomCode('K7MP')).toBe(true);
    expect(isValidRoomCode('K7M')).toBe(false);
  });
});

describe('HostAuthority (authoritative multiplayer engine & filtering)', () => {
  it('keeps lobby anonymous until game start, assigns unique random roles at start, rejects overflow/late joiners, allows reconnect', () => {
    const auth = new HostAuthority('K7MP', 'host-1');
    expect(auth.canStartGame().ok).toBe(false);
    expect(auth.getLobbySnapshot().players[0]).toMatchObject({
      portrait: null,
      name: 'Hráč 1',
    });

    expect(auth.upsertGuest('g2').accepted).toBe(true);
    expect(auth.upsertGuest('g3').accepted).toBe(true);
    expect(auth.canStartGame().ok).toBe(true);

    expect(auth.upsertGuest('g4').accepted).toBe(true);
    expect(auth.upsertGuest('g5').accepted).toBe(true);
    // V lobby sú všetci hráči neutrálni bez pridelených rolí
    expect(auth.getLobbySnapshot().players.map((p) => p.name)).toEqual([
      'Hráč 1',
      'Hráč 2',
      'Hráč 3',
      'Hráč 4',
      'Hráč 5',
    ]);
    expect(auth.getLobbySnapshot().players.every((p) => p.portrait === null)).toBe(true);

    // 6. hráč musí byť odmietnutý
    const sixth = auth.upsertGuest('g6');
    expect(sixth.accepted).toBe(false);

    const started = auth.startGame(42);
    expect(started.ok).toBe(true);

    // Po štarte hry má každý hráč náhodne pridelenú unikátnu rolu a meno podľa roly
    const assignedPortraits = auth.getLobbySnapshot().players.map((p) => p.portrait);
    expect(new Set(assignedPortraits).size).toBe(5);
    for (const lp of auth.getLobbySnapshot().players) {
      expect(PORTRAIT_IDS).toContain(lp.portrait);
      expect(lp.name).toBe(getRoleName(lp.portrait!));
    }

    // Nový hráč po štarte hry musí byť odmietnutý
    const late = auth.upsertGuest('g7');
    expect(late.accepted).toBe(false);

    // Reconnect existujúceho hráča musí prejsť a zachovať mu rolu
    auth.removeGuest('g3');
    expect(auth.getLobbySnapshot().players.find((p) => p.clientId === 'g3')?.online).toBe(false);
    const reconnected = auth.upsertGuest('g3');
    expect(reconnected.accepted).toBe(true);
    expect(reconnected.reconnected).toBe(true);
    expect(auth.getLobbySnapshot().players.find((p) => p.clientId === 'g3')?.online).toBe(true);

    // Návrat do lobby znova skryje roly a vráti neutrálne sloty
    auth.returnToLobby();
    expect(auth.getLobbySnapshot().players.every((p) => p.portrait === null)).toBe(true);
    expect(auth.getLobbySnapshot().players.map((p) => p.name)).toEqual([
      'Hráč 1',
      'Hráč 2',
      'Hráč 3',
      'Hráč 4',
      'Hráč 5',
    ]);
  });

  it('rejects out-of-turn actions and deduplicates repeated requestIds', () => {
    const auth = new HostAuthority('ABCD', 'c0');
    auth.upsertGuest('c1');
    auth.upsertGuest('c2');
    expect(auth.startGame(100).ok).toBe(true);

    const state = auth.getGameState()!;
    const currentId = state.current;
    const allClients = ['c0', 'c1', 'c2'];
    const activeClient = allClients.find((c) => auth.getPlayerIdForClient(c) === currentId)!;
    const otherClient = allClients.find((c) => c !== activeClient)!;

    // Hráč mimo ťahu nesmie potiahnuť kartu
    const bad = auth.handleAction(otherClient, { type: 'DRAW_DECK' }, 'req-bad');
    expect(bad.ok).toBe(false);
    expect(auth.getGameState()!.phase).toBe('draw');

    // Aktívny hráč potiahne z balíčka
    const ok = auth.handleAction(activeClient, { type: 'DRAW_DECK' }, 'req-1');
    expect(ok.ok).toBe(true);
    expect(ok.stateChanged).toBe(true);
    expect(auth.getGameState()!.phase).toBe('main');

    // Duplicitný requestId sa ignoruje bez chyby aj bez zmeny stavu
    const dup = auth.handleAction(activeClient, { type: 'DRAW_DECK' }, 'req-1');
    expect(dup.ok).toBe(true);
    expect(dup.duplicate).toBe(true);
    expect(dup.stateChanged).toBe(false);
  });

  it('strictly filters hidden hands, sneak peek window knowledge, and private logs/events per player', () => {
    const auth = new HostAuthority('ZXCV', 'c0');
    auth.upsertGuest('c1');
    auth.upsertGuest('c2');
    auth.startGame(77);

    const state = auth.getGameState()!;
    const clients = ['c0', 'c1', 'c2'];
    const activeClient = clients.find((c) => auth.getPlayerIdForClient(c) === state.current)!;
    const otherClients = clients.filter((c) => c !== activeClient);

    // Aktívny hráč doberie z balíčka a urobí Sneak Peek
    expect(auth.handleAction(activeClient, { type: 'DRAW_DECK' }).ok).toBe(true);
    expect(auth.handleAction(activeClient, { type: 'SNEAK_PEEK' }).ok).toBe(true);

    const activeView = auth.getFilteredViewForClient(activeClient)!;
    expect(activeView.me.hand).not.toBeNull();
    expect(activeView.knowledge.window).not.toBeNull();
    expect(activeView.events.some((e) => e.type === 'sneakPeekResult')).toBe(true);
    // Ruky súperov sú vždy null
    for (const p of activeView.players) {
      if (p.id === activeView.viewerId) {
        expect(p.hand).not.toBeNull();
      } else {
        expect(p.hand).toBeNull();
      }
    }

    // Ostatní hráči NESMÚ vidieť ruku aktívneho hráča ani kartu za oknom
    for (const other of otherClients) {
      const otherView = auth.getFilteredViewForClient(other)!;
      expect(otherView.knowledge.window).toBeNull();
      expect(otherView.events.some((e) => e.type === 'sneakPeekResult')).toBe(false);
      expect(otherView.log.some((l) => l.text.includes('Tajne si videl za oknom'))).toBe(false);
      for (const p of otherView.players) {
        if (p.id === otherView.viewerId) {
          expect(p.hand).not.toBeNull();
        } else {
          expect(p.hand).toBeNull();
        }
      }
    }
  });

  it('supports mixing human players with AI bots and Host AI takeover for disconnected players', () => {
    const auth = new HostAuthority('BOTS', 'c0');
    auth.upsertGuest('c1');
    auth.setBotCount(1);
    expect(auth.getTotalSeatCount()).toBe(3);
    expect(auth.startGame(123).ok).toBe(true);
    // Všetci ľudia aj AI bot majú po štarte unikátne roly bez duplicít
    const gamePlayers = auth.getGameState()!.players;
    expect(new Set(gamePlayers.map((p) => p.portrait)).size).toBe(3);
    const botPlayer = gamePlayers.find((p) => !p.isHuman)!;
    const humanPortraits = gamePlayers.filter((p) => p.isHuman).map((p) => p.portrait);
    expect(humanPortraits).not.toContain(botPlayer.portrait);

    const rand = makeRng(999);
    // Ak je na ťahu bot, stepBotTurn posunie stav
    let safety = 0;
    while (auth.getGameState()!.players[auth.getGameState()!.current].isHuman && safety < 20) {
      const curId = auth.getGameState()!.current;
      const cid = curId === 0 ? 'c0' : 'c1';
      if (auth.getGameState()!.phase === 'draw') {
        auth.handleAction(cid, { type: 'DRAW_DECK' });
      } else {
        auth.handleAction(cid, { type: 'END_TURN' });
      }
      safety++;
    }
    expect(auth.getGameState()!.players[auth.getGameState()!.current].isHuman).toBe(false);
    expect(auth.stepBotTurn(rand, false)).toBe(true);

    // Keď sa Bob odpojí a je na ťahu, Host vie urobiť AI takeover
    auth.removeGuest('c1');
    safety = 0;
    while (auth.getGameState()!.current !== 1 && safety < 30) {
      const s = auth.getGameState()!;
      if (!s.players[s.current].isHuman) {
        auth.stepBotTurn(rand, false);
      } else {
        const cid = s.current === 0 ? 'c0' : 'c1';
        if (s.phase === 'draw') auth.handleAction(cid, { type: 'DRAW_DECK' });
        else auth.handleAction(cid, { type: 'END_TURN' });
      }
      safety++;
    }
    if (auth.getGameState()!.current === 1) {
      expect(auth.stepBotTurn(rand, false)).toBe(false);
      expect(auth.stepBotTurn(rand, true)).toBe(true);
    }
  });

  it('syncs end-of-turn discard phase and discarded cards across authoritative host views and supports AI takeover', () => {
    const auth = new HostAuthority('DISC', 'c0');
    auth.upsertGuest('c1');
    auth.upsertGuest('c2');
    expect(auth.startGame(202).ok).toBe(true);

    const clients = ['c0', 'c1', 'c2'];
    const state = auth.getGameState()!;
    const activeId = state.current;
    const activeClient = clients.find((c) => auth.getPlayerIdForClient(c) === activeId)!;
    const otherClient = clients.find((c) => c !== activeClient)!;

    // Dobratie karty
    expect(auth.handleAction(activeClient, { type: 'DRAW_DECK' }, 'd-1').ok).toBe(true);

    // Nastavíme aktívnemu hráčovi 9 kariet v ruke (6 + 2 + 1)
    const gs = auth.getGameState()!;
    const extraCards = gs.deck.splice(0, 6);
    gs.players[activeId].hand.push(...extraCards);
    expect(gs.players[activeId].hand.length).toBe(9);

    const versionBeforeEnd = auth.getStateVersion();
    const endRes = auth.handleAction(activeClient, { type: 'END_TURN' }, 'd-2');
    expect(endRes.ok).toBe(true);
    expect(endRes.stateChanged).toBe(true);
    expect(auth.getStateVersion()).toBe(versionBeforeEnd + 1);
    expect(auth.getGameState()!.phase).toBe('discard');

    // Ostatní hráči vidia fázu 'discard' a počet kariet 9, ale NIE obsah ruky
    const otherDuringDiscard = auth.getFilteredViewForClient(otherClient)!;
    expect(otherDuringDiscard.phase).toBe('discard');
    expect(otherDuringDiscard.players[activeId].handCount).toBe(9);
    expect(otherDuringDiscard.players[activeId].hand).toBeNull();

    // Nesprávny hráč ani nesprávny počet kariet neprejde
    const handIds = auth.getGameState()!.players[activeId].hand.map((c) => c.id);
    expect(
      auth.handleAction(otherClient, { type: 'DISCARD_EXCESS', cardIds: handIds.slice(0, 3) }, 'd-bad1').ok,
    ).toBe(false);
    expect(
      auth.handleAction(activeClient, { type: 'DISCARD_EXCESS', cardIds: handIds.slice(0, 2) }, 'd-bad2').ok,
    ).toBe(false);

    // Aktívny hráč potvrdí 3 karty na odhodenie -> karty idú do discard pile a ťah prejde ďalšiemu
    const toDiscard = handIds.slice(0, 3);
    const discRes = auth.handleAction(activeClient, { type: 'DISCARD_EXCESS', cardIds: toDiscard }, 'd-3');
    expect(discRes.ok).toBe(true);
    expect(discRes.stateChanged).toBe(true);
    expect(auth.getGameState()!.phase).toBe('draw');
    expect(auth.getGameState()!.current).not.toBe(activeId);

    const activeAfter = auth.getFilteredViewForClient(activeClient)!;
    const otherAfter = auth.getFilteredViewForClient(otherClient)!;
    expect(activeAfter.me.hand?.length).toBe(6);
    expect(otherAfter.players[activeId].handCount).toBe(6);
    expect(otherAfter.discardCount).toBe(3);
    expect(otherAfter.discardTop?.id).toBe(toDiscard[2]);

    // Overíme aj AI takeover, ak by odpojený hráč ostal visieť vo fáze 'discard'
    const nextId = auth.getGameState()!.current;
    const nextClient = clients.find((c) => auth.getPlayerIdForClient(c) === nextId)!;
    if (nextClient !== 'c0') {
      expect(auth.handleAction(nextClient, { type: 'DRAW_DECK' }, 'd-4').ok).toBe(true);
      const gs2 = auth.getGameState()!;
      gs2.players[nextId].hand.push(...gs2.deck.splice(0, 5));
      expect(auth.handleAction(nextClient, { type: 'END_TURN' }, 'd-5').ok).toBe(true);
      expect(auth.getGameState()!.phase).toBe('discard');
      auth.removeGuest(nextClient);
      expect(auth.stepBotTurn(makeRng(77), true)).toBe(true);
      expect(auth.getGameState()!.players[nextId].hand.length).toBe(6);
      expect(auth.getGameState()!.phase).toBe('draw');
    }
  });

  it('broadcasts identical simultaneous tie-breaking damage and round summaries to all clients and waits for explicit ready', () => {
    const auth = new HostAuthority('TIES', 'c0');
    auth.upsertGuest('c1');
    auth.upsertGuest('c2');
    expect(auth.startGame(303).ok).toBe(true);

    const clients = ['c0', 'c1', 'c2'];
    const gs = auth.getGameState()!;
    const activeId = gs.current;
    const activeClient = clients.find((c) => auth.getPlayerIdForClient(c) === activeId)!;

    expect(auth.handleAction(activeClient, { type: 'DRAW_DECK' }, 't-draw').ok).toBe(true);

    // Nastavíme prázdny balíček, Príšeru za oknom a remízu medzi hráčmi 0 a 1 (obaja 2 body: blue 2 vs Spy)
    const state = auth.getGameState()!;
    state.deck = [];
    state.windowCard = 'monster';
    state.players[0].hand = [];
    state.players[0].table = [{ id: 'b2', kind: 'number', color: 'blue', value: 2 }];
    state.players[0].sanity = 7;
    state.players[0].items = [];

    state.players[1].hand = [];
    state.players[1].table = [{ id: 'spy2', kind: 'spy' }]; // Spy = 2 body -> remíza s hráčom 0!
    state.players[1].sanity = 6;
    state.players[1].items = [];

    state.players[2].hand = [];
    state.players[2].table = [{ id: 'r4', kind: 'number', color: 'red', value: 4 }];
    state.players[2].sanity = 7;
    state.players[2].items = [];

    const versionBefore = auth.getStateVersion();
    const endRes = auth.handleAction(activeClient, { type: 'END_TURN' }, 't-end');
    expect(endRes.ok).toBe(true);
    expect(endRes.stateChanged).toBe(true);
    expect(auth.getStateVersion()).toBe(versionBefore + 1);
    expect(auth.getLobbySnapshot().stateVersion).toBe(auth.getStateVersion());
    expect(auth.getLobbySnapshot().readyClientIds).toEqual([]);

    // Všetci klienti dostanú rovnaký roundResult s oboma remizujúcimi obeťami a plným poškodením −4 pre oboch
    for (const cid of clients) {
      const view = auth.getFilteredViewForClient(cid)!;
      expect(view.phase).toBe('roundEnd');
      expect(view.roundResult?.kind).toBe('peek');
      expect(view.roundResult?.victims).toEqual([0, 1]);
      expect(view.roundResult?.triggeringScore).toBe(2);
      expect(view.roundResult?.sanityLoss).toBe(4);
      expect(view.players[0].sanity).toBe(3); // 7 - 4
      expect(view.players[1].sanity).toBe(2); // 6 - 4
      expect(view.players[2].sanity).toBe(7);
      expect(view.roundResult?.playerSummaries).toEqual([
        expect.objectContaining({ playerId: 0, name: state.players[0].name, score: 2, damage: 4, sanityBefore: 7, sanityAfter: 3, isVictim: true }),
        expect.objectContaining({ playerId: 1, name: state.players[1].name, score: 2, damage: 4, sanityBefore: 6, sanityAfter: 2, isVictim: true }),
        expect.objectContaining({ playerId: 2, name: state.players[2].name, score: 4, damage: 0, sanityBefore: 7, sanityAfter: 7, isVictim: false }),
      ]);
      // Tajné ruky súperov ostávajú aj pri súhrne skryté
      for (const p of view.players) {
        if (p.id !== view.viewerId) expect(p.hand).toBeNull();
      }
    }

    // Kolo sa nesmie samo posunúť, kým všetci online hráči nekliknú "Pripravený"
    expect(auth.markRoundReady('c0', 1).stateChanged).toBe(false);
    expect(auth.getGameState()!.phase).toBe('roundEnd');
    expect(auth.markRoundReady('c1', 1).stateChanged).toBe(false);
    expect(auth.getGameState()!.phase).toBe('roundEnd');
    const lastReady = auth.markRoundReady('c2', 1);
    expect(lastReady.stateChanged).toBe(true);
    expect(auth.getGameState()!.round).toBe(2);
    expect(auth.getGameState()!.phase).toBe('draw');
  });
});
