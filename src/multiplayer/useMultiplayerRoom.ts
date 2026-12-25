import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { makeRng, randomSeed } from '../engine/rng';
import type { Action } from '../engine/types';
import type { PlayerView } from '../engine/view';
import { BOT_DELAY_MS, type BotSpeed } from '../ui/settings';
import { HostAuthority } from './authority';
import {
  clearRoomCodeFromUrl,
  generateRoomCode,
  getOrCreateClientId,
  getOrCreateInboxId,
  inboxChannelName,
  normalizeRoomCode,
  roomChannelName,
} from './roomCode';
import { getSupabaseClient } from './supabaseClient';
import {
  ROOM_EVENTS,
  type ActionErrorPayload,
  type HostClosedPayload,
  type JoinRejectedPayload,
  type LobbySnapshot,
  type LobbySyncReqPayload,
  type MultiplayerRole,
  type PlayerActionPayload,
  type PresenceMeta,
  type PrivateViewPayload,
  type RoundReadyPayload,
} from './types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface MultiplayerSessionState {
  role: MultiplayerRole | null;
  roomCode: string | null;
  clientId: string;
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  hostDisconnected: boolean;
  lobby: LobbySnapshot | null;
  view: PlayerView | null;
  actionError: { id: number; message: string } | null;
}

interface GuestInboxEntry {
  inboxId: string;
  channel: RealtimeChannel;
  subscribed: boolean;
  pendingPayload: PrivateViewPayload | null;
}

export function useMultiplayerRoom(botSpeed: BotSpeed) {
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const inboxIdRef = useRef<string>(getOrCreateInboxId());

  const [role, setRole] = useState<MultiplayerRole | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [hostDisconnected, setHostDisconnected] = useState(false);
  const [lobby, setLobby] = useState<LobbySnapshot | null>(null);
  const [view, setView] = useState<PlayerView | null>(null);
  const [actionError, setActionError] = useState<{ id: number; message: string } | null>(null);

  const authorityRef = useRef<HostAuthority | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const guestOwnInboxRef = useRef<RealtimeChannel | null>(null);
  const hostGuestInboxesRef = useRef<Map<string, GuestInboxEntry>>(new Map());
  const lastStateVersionRef = useRef<number>(0);
  const lobbyReceivedRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);
  const aiRandRef = useRef<() => number>(makeRng(randomSeed()));
  const botTimerRef = useRef<number | null>(null);
  const roleRef = useRef<MultiplayerRole | null>(null);
  const botSpeedRef = useRef<BotSpeed>(botSpeed);
  botSpeedRef.current = botSpeed;

  const pushActionError = useCallback((message: string) => {
    setActionError({ id: Date.now() + Math.random(), message });
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const cleanupChannels = useCallback(async (notifyHostClose: boolean) => {
    clearTimers();
    const supabase = getSupabaseClient();

    if (notifyHostClose && roleRef.current === 'host' && roomChannelRef.current) {
      try {
        await roomChannelRef.current.send({
          type: 'broadcast',
          event: ROOM_EVENTS.HOST_CLOSED,
          payload: { reason: 'Hostiteľ opustil miestnosť.' } satisfies HostClosedPayload,
        });
      } catch {
        // ignore
      }
    }

    if (supabase) {
      for (const entry of hostGuestInboxesRef.current.values()) {
        try {
          await supabase.removeChannel(entry.channel);
        } catch {
          // ignore
        }
      }
      if (guestOwnInboxRef.current) {
        try {
          await supabase.removeChannel(guestOwnInboxRef.current);
        } catch {
          // ignore
        }
      }
      if (roomChannelRef.current) {
        try {
          await supabase.removeChannel(roomChannelRef.current);
        } catch {
          // ignore
        }
      }
    }

    hostGuestInboxesRef.current.clear();
    guestOwnInboxRef.current = null;
    roomChannelRef.current = null;
    authorityRef.current = null;
    roleRef.current = null;
    lastStateVersionRef.current = 0;
    lobbyReceivedRef.current = false;
  }, [clearTimers]);

  const leaveRoom = useCallback(async () => {
    await cleanupChannels(true);
    clearRoomCodeFromUrl();
    setRole(null);
    setRoomCode(null);
    setConnectionStatus('idle');
    setConnectionError(null);
    setHostDisconnected(false);
    setLobby(null);
    setView(null);
    setActionError(null);
  }, [cleanupChannels]);

  // Host: odošle aktuálny stav lobby na spoločný kanál
  const broadcastLobbyState = useCallback(() => {
    const auth = authorityRef.current;
    const ch = roomChannelRef.current;
    if (!auth || !ch) return;
    const snap = auth.getLobbySnapshot();
    setLobby(snap);
    void ch.send({
      type: 'broadcast',
      event: ROOM_EVENTS.LOBBY_STATE,
      payload: snap,
    });
  }, []);

  // Host: zabezpečí súkromný inbox kanál pre konkrétneho hosťa
  const ensureGuestInbox = useCallback((guestClientId: string, guestInboxId: string) => {
    const supabase = getSupabaseClient();
    const auth = authorityRef.current;
    if (!supabase || !auth || guestClientId === auth.hostClientId) return;

    const existing = hostGuestInboxesRef.current.get(guestClientId);
    if (existing && existing.inboxId === guestInboxId) {
      return;
    }
    if (existing) {
      void supabase.removeChannel(existing.channel);
      hostGuestInboxesRef.current.delete(guestClientId);
    }

    const chName = inboxChannelName(auth.roomCode, guestInboxId);
    const ch = supabase.channel(chName, {
      config: { broadcast: { self: false, ack: false } },
    });

    const entry: GuestInboxEntry = {
      inboxId: guestInboxId,
      channel: ch,
      subscribed: false,
      pendingPayload: null,
    };
    hostGuestInboxesRef.current.set(guestClientId, entry);

    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        entry.subscribed = true;
        if (entry.pendingPayload) {
          const toSend = entry.pendingPayload;
          entry.pendingPayload = null;
          void ch.send({
            type: 'broadcast',
            event: ROOM_EVENTS.PLAYER_VIEW,
            payload: toSend,
          });
        }
      }
    });
  }, []);

  // Host: odošle filtrovaný PlayerView jednému hosťovi na jeho súkromný inbox kanál
  const sendFilteredViewToGuest = useCallback((guestClientId: string) => {
    const auth = authorityRef.current;
    if (!auth) return;
    const filtered = auth.getFilteredViewForClient(guestClientId);
    if (!filtered) return;
    const entry = hostGuestInboxesRef.current.get(guestClientId);
    if (!entry) return;

    const payload: PrivateViewPayload = {
      view: filtered,
      stateVersion: auth.getStateVersion(),
    };
    if (entry.subscribed) {
      void entry.channel.send({
        type: 'broadcast',
        event: ROOM_EVENTS.PLAYER_VIEW,
        payload,
      });
    } else {
      entry.pendingPayload = payload;
    }
  }, []);

  // Host: aktualizuje vlastný pohľad a rozošle každému hosťovi jeho prísne filtrovaný PlayerView
  const fanOutFilteredViews = useCallback(() => {
    const auth = authorityRef.current;
    if (!auth) return;

    const hostView = auth.getFilteredViewForClient(auth.hostClientId);
    setView(hostView);

    const snap = auth.getLobbySnapshot();
    for (const lp of snap.players) {
      if (!lp.isHost && lp.playerId !== null) {
        sendFilteredViewToGuest(lp.clientId);
      }
    }
  }, [sendFilteredViewToGuest]);

  // Host: naplánuje ťah AI bota, ak je práve na ťahu AI
  const scheduleHostBotIfNeeded = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    const auth = authorityRef.current;
    if (!auth || roleRef.current !== 'host') return;
    const gs = auth.getGameState();
    if (!gs) return;
    if (gs.phase !== 'draw' && gs.phase !== 'main' && gs.phase !== 'discard') return;
    const active = gs.players[gs.current];
    if (!active || !active.alive || active.isHuman) return;

    const [minD, maxD] = BOT_DELAY_MS[botSpeedRef.current];
    const delay = minD + Math.random() * (maxD - minD);

    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const curAuth = authorityRef.current;
      if (!curAuth || roleRef.current !== 'host') return;
      const stepped = curAuth.stepBotTurn(aiRandRef.current, false);
      if (stepped) {
        fanOutFilteredViews();
        broadcastLobbyState();
        scheduleHostBotIfNeeded();
      }
    }, delay);
  }, [broadcastLobbyState, fanOutFilteredViews]);

  // Vytvoriť novú miestnosť ako Host
  const createRoom = useCallback(
    async (hostName: string, hostPortrait = 'player') => {
      await cleanupChannels(true);
      const supabase = getSupabaseClient();
      if (!supabase) {
        setConnectionStatus('error');
        setConnectionError('Supabase nie je nakonfigurovaný. Doplň URL a Anon Key.');
        return false;
      }

      const code = generateRoomCode();
      const myClientId = clientIdRef.current;
      const myInboxId = inboxIdRef.current;
      const auth = new HostAuthority(code, myClientId, hostName, hostPortrait);
      authorityRef.current = auth;
      roleRef.current = 'host';

      setRole('host');
      setRoomCode(code);
      setConnectionStatus('connecting');
      setConnectionError(null);
      setHostDisconnected(false);
      setLobby(auth.getLobbySnapshot());
      setView(null);

      const ch = supabase.channel(roomChannelName(code), {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: myClientId },
        },
      });
      roomChannelRef.current = ch;

      const syncFromPresence = () => {
        const state = ch.presenceState<PresenceMeta>();
        const onlineIds = new Set<string>();
        const rejoinedDuringPlay: string[] = [];
        let changed = false;
        const prevPlayers = auth.getLobbySnapshot().players;
        for (const metas of Object.values(state)) {
          for (const meta of metas) {
            if (!meta?.clientId) continue;
            onlineIds.add(meta.clientId);
            if (meta.clientId !== myClientId) {
              const hadInbox = hostGuestInboxesRef.current.has(meta.clientId);
              if (meta.inboxId) {
                ensureGuestInbox(meta.clientId, meta.inboxId);
              }
              if (auth.getStatus() === 'lobby') {
                const exists = prevPlayers.some((p) => p.clientId === meta.clientId);
                if (!exists) {
                  const res = auth.upsertGuest(meta.clientId, meta.name || 'Hráč', meta.portrait);
                  if (res.accepted) changed = true;
                }
              } else {
                const prev = prevPlayers.find((p) => p.clientId === meta.clientId);
                if (prev && (!prev.online || !hadInbox)) {
                  rejoinedDuringPlay.push(meta.clientId);
                }
              }
            }
          }
        }
        if (auth.syncOnlineClients(onlineIds) || changed) {
          broadcastLobbyState();
        }
        for (const cid of rejoinedDuringPlay) {
          sendFilteredViewToGuest(cid);
        }
      };

      ch.on('presence', { event: 'sync' }, syncFromPresence);
      ch.on('presence', { event: 'join' }, syncFromPresence);
      ch.on('presence', { event: 'leave' }, syncFromPresence);

      ch.on('broadcast', { event: ROOM_EVENTS.LOBBY_SYNC_REQ }, ({ payload }) => {
        const req = payload as LobbySyncReqPayload | undefined;
        if (!req || !req.clientId || req.clientId === myClientId) return;

        const res = auth.upsertGuest(req.clientId, req.name, req.portrait);
        if (!res.accepted) {
          void ch.send({
            type: 'broadcast',
            event: ROOM_EVENTS.JOIN_REJECTED,
            payload: {
              targetClientId: req.clientId,
              reason: res.reason ?? 'Nepodarilo sa pripojiť do miestnosti.',
            } satisfies JoinRejectedPayload,
          });
          return;
        }

        if (req.inboxId) {
          ensureGuestInbox(req.clientId, req.inboxId);
        }
        broadcastLobbyState();
        if (auth.getStatus() === 'playing') {
          sendFilteredViewToGuest(req.clientId);
        }
      });

      ch.on('broadcast', { event: ROOM_EVENTS.PLAYER_ACTION }, ({ payload }) => {
        const msg = payload as PlayerActionPayload | undefined;
        if (!msg || !msg.clientId || !msg.action) return;

        const res = auth.handleAction(msg.clientId, msg.action, msg.requestId);
        if (!res.ok) {
          void ch.send({
            type: 'broadcast',
            event: ROOM_EVENTS.ACTION_ERROR,
            payload: {
              targetClientId: msg.clientId,
              message: res.error ?? 'Neplatná akcia.',
            } satisfies ActionErrorPayload,
          });
          return;
        }
        if (res.stateChanged) {
          fanOutFilteredViews();
          broadcastLobbyState();
          scheduleHostBotIfNeeded();
        }
      });

      ch.on('broadcast', { event: ROOM_EVENTS.ROUND_READY }, ({ payload }) => {
        const msg = payload as RoundReadyPayload | undefined;
        if (!msg || !msg.clientId) return;
        const res = auth.markRoundReady(msg.clientId, msg.round);
        broadcastLobbyState();
        if (res.stateChanged) {
          fanOutFilteredViews();
          scheduleHostBotIfNeeded();
        }
      });

      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await ch.track({
              clientId: myClientId,
              name: hostName.trim() || 'Host',
              portrait: hostPortrait,
              role: 'host',
              inboxId: myInboxId,
              joinedAt: Date.now(),
            } satisfies PresenceMeta);
            setConnectionStatus('connected');
            broadcastLobbyState();
          } catch (err) {
            setConnectionStatus('error');
            setConnectionError(
              err instanceof Error ? err.message : 'Nepodarilo sa zaregistrovať v miestnosti.',
            );
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('error');
          setConnectionError('Nepodarilo sa pripojiť k Supabase Realtime. Skontroluj URL a kľúč.');
        }
      });

      return true;
    },
    [
      broadcastLobbyState,
      cleanupChannels,
      ensureGuestInbox,
      fanOutFilteredViews,
      scheduleHostBotIfNeeded,
      sendFilteredViewToGuest,
    ],
  );

  // Pripojiť sa do existujúcej miestnosti kódom ako Guest
  const joinRoom = useCallback(
    async (rawCode: string, playerName: string, portrait = 'detective') => {
      await cleanupChannels(true);
      const supabase = getSupabaseClient();
      if (!supabase) {
        setConnectionStatus('error');
        setConnectionError('Supabase nie je nakonfigurovaný. Doplň URL a Anon Key.');
        return false;
      }

      const code = normalizeRoomCode(rawCode);
      const myClientId = clientIdRef.current;
      const myInboxId = inboxIdRef.current;
      const cleanName = playerName.trim().slice(0, 22) || 'Hráč';

      roleRef.current = 'guest';
      lobbyReceivedRef.current = false;
      lastStateVersionRef.current = 0;

      setRole('guest');
      setRoomCode(code);
      setConnectionStatus('connecting');
      setConnectionError(null);
      setHostDisconnected(false);
      setLobby(null);
      setView(null);

      // 1) Súkromný inbox kanál len pre tohto klienta – sem Host posiela prísne filtrovaný PlayerView
      const inboxCh = supabase.channel(inboxChannelName(code, myInboxId), {
        config: { broadcast: { self: false, ack: false } },
      });
      guestOwnInboxRef.current = inboxCh;

      inboxCh.on('broadcast', { event: ROOM_EVENTS.PLAYER_VIEW }, ({ payload }) => {
        const msg = payload as PrivateViewPayload | undefined;
        if (!msg || !msg.view) return;
        if (msg.stateVersion < lastStateVersionRef.current) return;
        lastStateVersionRef.current = msg.stateVersion;
        setView(msg.view);
      });

      // 2) Spoločný kanál miestnosti (Presence + Lobby + odosielanie vlastných akcií Hostovi)
      const ch = supabase.channel(roomChannelName(code), {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: myClientId },
        },
      });
      roomChannelRef.current = ch;

      const sendSyncReq = () => {
        void ch.send({
          type: 'broadcast',
          event: ROOM_EVENTS.LOBBY_SYNC_REQ,
          payload: {
            clientId: myClientId,
            name: cleanName,
            portrait,
            inboxId: myInboxId,
          } satisfies LobbySyncReqPayload,
        });
      };

      ch.on('broadcast', { event: ROOM_EVENTS.LOBBY_STATE }, ({ payload }) => {
        const snap = payload as LobbySnapshot | undefined;
        if (!snap || snap.roomCode !== code) return;
        lobbyReceivedRef.current = true;
        setConnectionStatus('connected');
        setHostDisconnected(false);
        setLobby(snap);
        if (snap.status === 'lobby') {
          setView(null);
          lastStateVersionRef.current = 0;
        } else if (snap.stateVersion > lastStateVersionRef.current) {
          const expectedVersion = snap.stateVersion;
          const tResync = window.setTimeout(() => {
            if (lastStateVersionRef.current < expectedVersion) {
              sendSyncReq();
            }
          }, 550);
          timersRef.current.push(tResync);
        }
      });

      ch.on('broadcast', { event: ROOM_EVENTS.JOIN_REJECTED }, ({ payload }) => {
        const msg = payload as JoinRejectedPayload | undefined;
        if (!msg || msg.targetClientId !== myClientId) return;
        setConnectionStatus('error');
        setConnectionError(msg.reason);
      });

      ch.on('broadcast', { event: ROOM_EVENTS.ACTION_ERROR }, ({ payload }) => {
        const msg = payload as ActionErrorPayload | undefined;
        if (!msg || msg.targetClientId !== myClientId) return;
        pushActionError(msg.message);
      });

      ch.on('broadcast', { event: ROOM_EVENTS.HOST_CLOSED }, ({ payload }) => {
        const msg = payload as HostClosedPayload | undefined;
        setHostDisconnected(true);
        setConnectionError(msg?.reason ?? 'Hostiteľ ukončil miestnosť.');
      });

      ch.on('presence', { event: 'leave' }, () => {
        if (!lobbyReceivedRef.current) return;
        const state = ch.presenceState<PresenceMeta>();
        const hasHost = Object.values(state).some((metas) =>
          metas.some((m) => m?.role === 'host'),
        );
        if (!hasHost) {
          setHostDisconnected(true);
        }
      });

      ch.on('presence', { event: 'join' }, () => {
        const state = ch.presenceState<PresenceMeta>();
        const hasHost = Object.values(state).some((metas) =>
          metas.some((m) => m?.role === 'host'),
        );
        if (hasHost) {
          setHostDisconnected(false);
          if (!lobbyReceivedRef.current) sendSyncReq();
        }
      });

      // Najprv subscribneme súkromný inbox, až potom spoločný kanál miestnosti
      inboxCh.subscribe((inboxStatus) => {
        if (inboxStatus === 'CHANNEL_ERROR' || inboxStatus === 'TIMED_OUT') {
          setConnectionStatus('error');
          setConnectionError('Nepodarilo sa otvoriť súkromný kanál hráča.');
          return;
        }
        if (inboxStatus !== 'SUBSCRIBED') return;

        ch.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            try {
              await ch.track({
                clientId: myClientId,
                name: cleanName,
                portrait,
                role: 'guest',
                inboxId: myInboxId,
                joinedAt: Date.now(),
              } satisfies PresenceMeta);
              sendSyncReq();

              // Opakovaný sync pre prípad chvíľkového oneskorenia
              const t1 = window.setTimeout(() => {
                if (!lobbyReceivedRef.current) sendSyncReq();
              }, 1500);
              const t2 = window.setTimeout(() => {
                if (!lobbyReceivedRef.current) sendSyncReq();
              }, 3500);
              const tTimeout = window.setTimeout(() => {
                if (!lobbyReceivedRef.current) {
                  setConnectionStatus('error');
                  setConnectionError(
                    `Miestnosť ${code} nebola nájdená alebo Hostiteľ nie je pripojený.`,
                  );
                }
              }, 9500);
              timersRef.current.push(t1, t2, tTimeout);
            } catch (err) {
              setConnectionStatus('error');
              setConnectionError(
                err instanceof Error ? err.message : 'Nepodarilo sa pripojiť do miestnosti.',
              );
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setConnectionStatus('error');
            setConnectionError('Chyba pripojenia k Supabase Realtime.');
          }
        });
      });

      return true;
    },
    [cleanupChannels, pushActionError],
  );

  // Host: zmena počtu AI botov v lobby
  const setBotCount = useCallback(
    (count: number) => {
      const auth = authorityRef.current;
      if (!auth || roleRef.current !== 'host') return;
      auth.setBotCount(count);
      broadcastLobbyState();
    },
    [broadcastLobbyState],
  );

  // Host: spustenie hry
  const startOnlineGame = useCallback((): { ok: boolean; reason?: string } => {
    const auth = authorityRef.current;
    if (!auth || roleRef.current !== 'host') {
      return { ok: false, reason: 'Len Hostiteľ môže spustiť hru.' };
    }
    const res = auth.startGame(randomSeed());
    if (!res.ok) return res;
    broadcastLobbyState();
    fanOutFilteredViews();
    scheduleHostBotIfNeeded();
    return { ok: true };
  }, [broadcastLobbyState, fanOutFilteredViews, scheduleHostBotIfNeeded]);

  // Host: návrat všetkých do lobby (po skončení hry alebo reštarte)
  const returnToLobby = useCallback(() => {
    const auth = authorityRef.current;
    if (!auth || roleRef.current !== 'host') return;
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    auth.returnToLobby();
    setView(null);
    broadcastLobbyState();
  }, [broadcastLobbyState]);

  // Host: nová hra v rovnakej miestnosti (Hrať znova z GameOverModal)
  const playAgainOnline = useCallback(() => {
    const auth = authorityRef.current;
    if (!auth || roleRef.current !== 'host') return;
    auth.returnToLobby();
    const res = auth.startGame(randomSeed());
    if (res.ok) {
      broadcastLobbyState();
      fanOutFilteredViews();
      scheduleHostBotIfNeeded();
    } else {
      setView(null);
      broadcastLobbyState();
    }
  }, [broadcastLobbyState, fanOutFilteredViews, scheduleHostBotIfNeeded]);

  // Host: prevzatie ťahu odpojeného hráča AI botom, aby hra nezamrzla
  const aiTakeoverDisconnectedTurn = useCallback(() => {
    const auth = authorityRef.current;
    if (!auth || roleRef.current !== 'host') return;
    const stepped = auth.stepBotTurn(aiRandRef.current, true);
    if (stepped) {
      fanOutFilteredViews();
      broadcastLobbyState();
      scheduleHostBotIfNeeded();
    }
  }, [broadcastLobbyState, fanOutFilteredViews, scheduleHostBotIfNeeded]);

  // Odoslanie hernej akcie (Host spracuje lokálne, Guest pošle Hostovi cez Broadcast)
  const sendAction = useCallback(
    (action: Action) => {
      const myClientId = clientIdRef.current;

      if (roleRef.current === 'host') {
        const auth = authorityRef.current;
        if (!auth) return;
        const res = auth.handleAction(myClientId, action);
        if (!res.ok) {
          pushActionError(res.error ?? 'Neplatná akcia.');
          return;
        }
        if (res.stateChanged) {
          fanOutFilteredViews();
          broadcastLobbyState();
          scheduleHostBotIfNeeded();
        }
        return;
      }

      if (roleRef.current === 'guest') {
        const ch = roomChannelRef.current;
        if (!ch) return;
        const requestId = `${myClientId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        void ch.send({
          type: 'broadcast',
          event: ROOM_EVENTS.PLAYER_ACTION,
          payload: {
            clientId: myClientId,
            requestId,
            action,
          } satisfies PlayerActionPayload,
        });
      }
    },
    [broadcastLobbyState, fanOutFilteredViews, pushActionError, scheduleHostBotIfNeeded],
  );

  // Potvrdenie pripravenosti na ďalšiu noc počas roundEnd
  const sendRoundReady = useCallback(
    (round: number, forceHostStart = false) => {
      const myClientId = clientIdRef.current;
      if (roleRef.current === 'host') {
        const auth = authorityRef.current;
        if (!auth) return;
        if (forceHostStart) {
          const res = auth.handleAction(myClientId, { type: 'NEXT_ROUND' });
          if (res.stateChanged) {
            fanOutFilteredViews();
            broadcastLobbyState();
            scheduleHostBotIfNeeded();
          }
          return;
        }
        const res = auth.markRoundReady(myClientId, round);
        broadcastLobbyState();
        if (res.stateChanged) {
          fanOutFilteredViews();
          scheduleHostBotIfNeeded();
        }
        return;
      }

      if (roleRef.current === 'guest') {
        const ch = roomChannelRef.current;
        if (!ch) return;
        void ch.send({
          type: 'broadcast',
          event: ROOM_EVENTS.ROUND_READY,
          payload: {
            clientId: myClientId,
            round,
          } satisfies RoundReadyPayload,
        });
      }
    },
    [broadcastLobbyState, fanOutFilteredViews, scheduleHostBotIfNeeded],
  );

  // Cleanup pri zatvorení aplikácie
  useEffect(() => {
    const onBeforeUnload = () => {
      if (roleRef.current === 'host' && roomChannelRef.current) {
        void roomChannelRef.current.send({
          type: 'broadcast',
          event: ROOM_EVENTS.HOST_CLOSED,
          payload: { reason: 'Hostiteľ zatvoril hru.' } satisfies HostClosedPayload,
        });
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      void cleanupChannels(false);
    };
  }, [cleanupChannels]);

  return {
    state: {
      role,
      roomCode,
      clientId: clientIdRef.current,
      connectionStatus,
      connectionError,
      hostDisconnected,
      lobby,
      view,
      actionError,
    } satisfies MultiplayerSessionState,
    createRoom,
    joinRoom,
    leaveRoom,
    setBotCount,
    startOnlineGame,
    returnToLobby,
    playAgainOnline,
    aiTakeoverDisconnectedTurn,
    sendAction,
    sendRoundReady,
  };
}
