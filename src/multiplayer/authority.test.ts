import { describe, expect, it } from 'vitest';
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
  it('manages lobby seats up to 5 players, rejects overflow and late joiners, allows reconnect', () => {
    const auth = new HostAuthority('K7MP', 'host-1', 'Alice', 'player');
    expect(auth.canStartGame().ok).toBe(false);

    expect(auth.upsertGuest('g2', 'Bob', 'detective').accepted).toBe(true);
    expect(auth.upsertGuest('g3', 'Cyril', 'widow').accepted).toBe(true);
    expect(auth.canStartGame().ok).toBe(true);

    expect(auth.upsertGuest('g4', 'Dana', 'priest').accepted).toBe(true);
    expect(auth.upsertGuest('g5', 'Emil', 'guard').accepted).toBe(true);
    // 6. hráč musí byť odmietnutý
    const sixth = auth.upsertGuest('g6', 'Fero', 'player');
    expect(sixth.accepted).toBe(false);

    const started = auth.startGame(42);
    expect(started.ok).toBe(true);

    // Nový hráč po štarte hry musí byť odmietnutý
    const late = auth.upsertGuest('g7', 'Gregor', 'player');
    expect(late.accepted).toBe(false);

    // Reconnect existujúceho hráča musí prejsť
    auth.removeGuest('g3');
    expect(auth.getLobbySnapshot().players.find((p) => p.clientId === 'g3')?.online).toBe(false);
    const reconnected = auth.upsertGuest('g3', 'Cyril', 'widow');
    expect(reconnected.accepted).toBe(true);
    expect(reconnected.reconnected).toBe(true);
    expect(auth.getLobbySnapshot().players.find((p) => p.clientId === 'g3')?.online).toBe(true);
  });

  it('rejects out-of-turn actions and deduplicates repeated requestIds', () => {
    const auth = new HostAuthority('ABCD', 'c0', 'Alice');
    auth.upsertGuest('c1', 'Bob');
    auth.upsertGuest('c2', 'Cyril');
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
    const auth = new HostAuthority('ZXCV', 'c0', 'Alice');
    auth.upsertGuest('c1', 'Bob');
    auth.upsertGuest('c2', 'Cyril');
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
    const auth = new HostAuthority('BOTS', 'c0', 'Alice');
    auth.upsertGuest('c1', 'Bob');
    auth.setBotCount(1);
    expect(auth.getTotalSeatCount()).toBe(3);
    expect(auth.startGame(123).ok).toBe(true);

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
});
