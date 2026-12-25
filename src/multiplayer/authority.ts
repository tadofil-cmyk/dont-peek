import { chooseBotAction } from '../ai/bot';
import { BOT_PRESETS, canPlayerPerformAction, createGame, applyAction, PORTRAIT_IDS } from '../engine/engine';
import { randomSeed } from '../engine/rng';
import type { Action, GameState } from '../engine/types';
import { getPlayerView, type PlayerView } from '../engine/view';
import type { LobbyPlayer, LobbySnapshot } from './types';

export interface ActionResult {
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  stateChanged?: boolean;
}

export interface UpsertGuestResult {
  accepted: boolean;
  reason?: string;
  reconnected?: boolean;
}

export class HostAuthority {
  readonly roomCode: string;
  readonly hostClientId: string;

  private status: 'lobby' | 'playing' = 'lobby';
  private players: LobbyPlayer[] = [];
  private botCount = 0;
  private gameState: GameState | null = null;
  private clientToPlayerId = new Map<string, number>();
  private readyClientIds = new Set<string>();
  private processedRequests: string[] = [];
  private processedRequestSet = new Set<string>();
  private lobbyVersion = 1;
  private stateVersion = 0;

  constructor(roomCode: string, hostClientId: string, hostName: string, hostPortrait = 'player') {
    this.roomCode = roomCode;
    this.hostClientId = hostClientId;
    this.players = [
      {
        clientId: hostClientId,
        name: hostName.trim() || 'Host',
        portrait: hostPortrait,
        isHost: true,
        online: true,
        playerId: null,
      },
    ];
  }

  getStatus(): 'lobby' | 'playing' {
    return this.status;
  }

  getGameState(): GameState | null {
    return this.gameState;
  }

  getStateVersion(): number {
    return this.stateVersion;
  }

  getPlayerIdForClient(clientId: string): number | null {
    return this.clientToPlayerId.get(clientId) ?? null;
  }

  getLobbySnapshot(): LobbySnapshot {
    return {
      roomCode: this.roomCode,
      hostClientId: this.hostClientId,
      status: this.status,
      players: this.players.map((p) => ({ ...p })),
      botCount: this.botCount,
      readyClientIds: Array.from(this.readyClientIds),
      stateVersion: this.stateVersion,
      version: this.lobbyVersion,
    };
  }

  private bumpLobby(): void {
    this.lobbyVersion += 1;
  }

  private pickFreePortrait(preferred?: string): string {
    const used = new Set(this.players.map((p) => p.portrait));
    if (preferred && PORTRAIT_IDS.includes(preferred as (typeof PORTRAIT_IDS)[number]) && !used.has(preferred)) {
      return preferred;
    }
    const free = PORTRAIT_IDS.find((id) => !used.has(id));
    return free ?? PORTRAIT_IDS[this.players.length % PORTRAIT_IDS.length];
  }

  upsertGuest(clientId: string, name: string, portrait?: string): UpsertGuestResult {
    const cleanName = name.trim().slice(0, 22) || 'Hráč';
    const existing = this.players.find((p) => p.clientId === clientId);
    if (existing) {
      const wasOffline = !existing.online;
      existing.online = true;
      if (this.status === 'lobby') {
        existing.name = cleanName;
        if (portrait && PORTRAIT_IDS.includes(portrait as (typeof PORTRAIT_IDS)[number])) {
          existing.portrait = portrait;
        }
      }
      this.bumpLobby();
      return { accepted: true, reconnected: wasOffline || this.status === 'playing' };
    }

    if (this.status === 'playing') {
      return { accepted: false, reason: 'Hra v tejto miestnosti už prebieha.' };
    }

    if (this.players.length >= 5) {
      return { accepted: false, reason: 'Miestnosť je už plná (max 5 hráčov).' };
    }

    this.players.push({
      clientId,
      name: cleanName,
      portrait: this.pickFreePortrait(portrait),
      isHost: false,
      online: true,
      playerId: null,
    });

    // Znížime počet AI botov, ak by celkový počet presiahol 5
    const maxBots = Math.max(0, 5 - this.players.length);
    if (this.botCount > maxBots) {
      this.botCount = maxBots;
    }

    this.bumpLobby();
    return { accepted: true };
  }

  removeGuest(clientId: string): boolean {
    if (clientId === this.hostClientId) return false;
    if (this.status === 'playing') {
      const target = this.players.find((p) => p.clientId === clientId);
      if (target && target.online) {
        target.online = false;
        this.bumpLobby();
        return true;
      }
      return false;
    }
    const idx = this.players.findIndex((p) => p.clientId === clientId);
    if (idx === -1) return false;
    this.players.splice(idx, 1);
    this.bumpLobby();
    return true;
  }

  syncOnlineClients(onlineClientIds: Set<string>): boolean {
    let changed = false;
    if (this.status === 'lobby') {
      const before = this.players.length;
      this.players = this.players.filter(
        (p) => p.isHost || onlineClientIds.has(p.clientId),
      );
      if (this.players.length !== before) changed = true;
    }
    for (const p of this.players) {
      const nextOnline = p.isHost ? true : onlineClientIds.has(p.clientId);
      if (p.online !== nextOnline) {
        p.online = nextOnline;
        changed = true;
      }
    }
    if (changed) this.bumpLobby();
    return changed;
  }

  updateHostProfile(name: string, portrait?: string): void {
    const host = this.players.find((p) => p.isHost);
    if (!host) return;
    host.name = name.trim().slice(0, 22) || 'Host';
    if (portrait && PORTRAIT_IDS.includes(portrait as (typeof PORTRAIT_IDS)[number])) {
      host.portrait = portrait;
    }
    this.bumpLobby();
  }

  setBotCount(nextBots: number): void {
    if (this.status !== 'lobby') return;
    const maxBots = Math.max(0, 5 - this.players.length);
    const clamped = Math.max(0, Math.min(maxBots, Math.floor(nextBots)));
    if (clamped !== this.botCount) {
      this.botCount = clamped;
      this.bumpLobby();
    }
  }

  getTotalSeatCount(): number {
    return this.players.length + this.botCount;
  }

  canStartGame(): { ok: boolean; reason?: string } {
    if (this.status !== 'lobby') {
      return { ok: false, reason: 'Hra už beží.' };
    }
    const total = this.getTotalSeatCount();
    if (total < 3) {
      return {
        ok: false,
        reason: `Na spustenie hry treba aspoň 3 hráčov (teraz ${total}). Pozvi kamarátov alebo doplň AI botov.`,
      };
    }
    if (total > 5) {
      return { ok: false, reason: 'Maximum je 5 hráčov.' };
    }
    return { ok: true };
  }

  startGame(seed: number = randomSeed()): { ok: boolean; reason?: string } {
    const check = this.canStartGame();
    if (!check.ok) return check;

    this.clientToPlayerId.clear();
    this.readyClientIds.clear();
    this.processedRequests = [];
    this.processedRequestSet.clear();

    const slots: Array<{ name: string; isHuman: boolean; portrait: string }> = [];
    this.players.forEach((lp, idx) => {
      lp.playerId = idx;
      this.clientToPlayerId.set(lp.clientId, idx);
      slots.push({
        name: lp.name,
        isHuman: true,
        portrait: lp.portrait,
      });
    });

    for (let i = 0; i < this.botCount; i++) {
      const preset = BOT_PRESETS[i % BOT_PRESETS.length];
      slots.push({
        name: preset.name,
        isHuman: false,
        portrait: preset.portrait,
      });
    }

    this.gameState = createGame({
      players: slots,
      seed,
    });
    this.status = 'playing';
    this.stateVersion += 1;
    this.bumpLobby();
    return { ok: true };
  }

  returnToLobby(): void {
    this.status = 'lobby';
    this.gameState = null;
    this.clientToPlayerId.clear();
    this.readyClientIds.clear();
    this.processedRequests = [];
    this.processedRequestSet.clear();
    // V lobby odstránime hráčov, ktorí sa počas hry odpojili
    this.players = this.players
      .filter((p) => p.isHost || p.online)
      .map((p) => ({ ...p, playerId: null }));
    const maxBots = Math.max(0, 5 - this.players.length);
    if (this.botCount > maxBots) this.botCount = maxBots;
    this.bumpLobby();
  }

  private rememberRequest(requestId?: string): boolean {
    if (!requestId) return false;
    if (this.processedRequestSet.has(requestId)) return true;
    this.processedRequestSet.add(requestId);
    this.processedRequests.push(requestId);
    if (this.processedRequests.length > 120) {
      const oldest = this.processedRequests.shift();
      if (oldest) this.processedRequestSet.delete(oldest);
    }
    return false;
  }

  handleAction(clientId: string, action: Action, requestId?: string): ActionResult {
    if (this.status !== 'playing' || !this.gameState) {
      return { ok: false, error: 'Hra ešte nebeží.' };
    }
    if (this.rememberRequest(requestId)) {
      return { ok: true, duplicate: true, stateChanged: false };
    }

    const playerId = this.clientToPlayerId.get(clientId);
    if (playerId === undefined) {
      return { ok: false, error: 'Nie si účastníkom tejto hry.' };
    }

    if (action.type === 'NEXT_ROUND') {
      if (this.gameState.phase !== 'roundEnd') {
        return { ok: false, error: 'Kolo ešte neskončilo.' };
      }
      // Host smie posunúť na ďalšiu noc priamo; hosť len označí pripravenosť
      if (clientId !== this.hostClientId) {
        return this.markRoundReady(clientId, this.gameState.round);
      }
      this.gameState = applyAction(this.gameState, action);
      this.readyClientIds.clear();
      this.stateVersion += 1;
      this.bumpLobby();
      return { ok: true, stateChanged: true };
    }

    const err = canPlayerPerformAction(this.gameState, playerId, action);
    if (err) {
      return { ok: false, error: err };
    }

    this.gameState = applyAction(this.gameState, action);
    this.readyClientIds.clear();
    this.stateVersion += 1;
    if (this.gameState.phase === 'roundEnd' || this.gameState.phase === 'gameOver') {
      this.bumpLobby();
    }
    return { ok: true, stateChanged: true };
  }

  markRoundReady(clientId: string, round: number): ActionResult {
    if (this.status !== 'playing' || !this.gameState) {
      return { ok: false, error: 'Hra nebeží.' };
    }
    if (this.gameState.phase !== 'roundEnd' || this.gameState.round !== round) {
      return { ok: true, stateChanged: false };
    }
    if (!this.clientToPlayerId.has(clientId)) {
      return { ok: false, error: 'Nie si účastníkom tejto hry.' };
    }

    this.readyClientIds.add(clientId);
    this.bumpLobby();

    const onlineHumans = this.players.filter((p) => p.online);
    const allReady =
      onlineHumans.length > 0 && onlineHumans.every((p) => this.readyClientIds.has(p.clientId));

    if (allReady) {
      this.gameState = applyAction(this.gameState, { type: 'NEXT_ROUND' });
      this.readyClientIds.clear();
      this.stateVersion += 1;
      this.bumpLobby();
      return { ok: true, stateChanged: true };
    }

    return { ok: true, stateChanged: false };
  }

  /**
   * Ak je na ťahu AI bot, vykoná 1 akciu cez chooseBotAction.
   * Tiež umožňuje Hostovi prevziať ťah za odpojeného ľudského hráča (allowDisconnectedHuman).
   */
  stepBotTurn(rand: () => number, allowDisconnectedHuman = false): boolean {
    if (this.status !== 'playing' || !this.gameState) return false;
    const s = this.gameState;
    if (s.phase !== 'draw' && s.phase !== 'main' && s.phase !== 'discard') return false;
    const active = s.players[s.current];
    if (!active || !active.alive) return false;

    if (active.isHuman) {
      if (!allowDisconnectedHuman) return false;
      const lobbyEntry = this.players.find((p) => p.playerId === active.id);
      if (!lobbyEntry || lobbyEntry.online) return false;
    }

    const botView = getPlayerView(s, active.id);
    const action = chooseBotAction(botView, rand);
    this.gameState = applyAction(s, action);
    this.readyClientIds.clear();
    this.stateVersion += 1;
    if (this.gameState.phase === 'roundEnd' || this.gameState.phase === 'gameOver') {
      this.bumpLobby();
    }
    return true;
  }

  /**
   * Vráti prísne filtrovaný PlayerView pre konkrétneho klienta:
   * obsahuje iba vlastnú ruku, vlastné tajné znalosti a verejné informácie stola.
   * Nikdy neodhalí tajné ruky súperov, kartu okna ani neznámy stav dverí.
   */
  getFilteredViewForClient(clientId: string): PlayerView | null {
    if (!this.gameState) return null;
    const playerId = this.clientToPlayerId.get(clientId);
    if (playerId === undefined) return null;
    return getPlayerView(this.gameState, playerId);
  }
}
