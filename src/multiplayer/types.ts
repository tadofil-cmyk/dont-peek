import type { Action } from '../engine/types';
import type { PlayerView } from '../engine/view';

export type MultiplayerRole = 'host' | 'guest';

export interface LobbyPlayer {
  clientId: string;
  name: string;
  portrait: string;
  isHost: boolean;
  online: boolean;
  /** Index hráča v engine.ts (0..4) po spustení hry, v lobby je null. */
  playerId: number | null;
}

export interface LobbySnapshot {
  roomCode: string;
  hostClientId: string;
  status: 'lobby' | 'playing';
  players: LobbyPlayer[];
  botCount: number;
  /** Ktorí ľudskí hráči už potvrdili prechod na ďalšiu noc (v phase === 'roundEnd'). */
  readyClientIds: string[];
  /** Aktuálna verzia autoritatívneho herného stavu (pre detekciu zmeškaných view broadcastov). */
  stateVersion: number;
  version: number;
}

export interface PresenceMeta {
  clientId: string;
  name: string;
  portrait: string;
  role: MultiplayerRole;
  inboxId: string;
  joinedAt: number;
}

export interface LobbySyncReqPayload {
  clientId: string;
  name: string;
  portrait: string;
  inboxId: string;
}

export interface JoinRejectedPayload {
  targetClientId: string;
  reason: string;
}

export interface PlayerActionPayload {
  clientId: string;
  requestId: string;
  action: Action;
}

export interface RoundReadyPayload {
  clientId: string;
  round: number;
}

export interface ActionErrorPayload {
  targetClientId: string;
  message: string;
}

export interface HostClosedPayload {
  reason: string;
}

export interface PrivateViewPayload {
  view: PlayerView;
  stateVersion: number;
}

export const ROOM_EVENTS = {
  LOBBY_SYNC_REQ: 'lobby_sync_req',
  LOBBY_STATE: 'lobby_state',
  JOIN_REJECTED: 'join_rejected',
  PLAYER_ACTION: 'player_action',
  ROUND_READY: 'round_ready',
  ACTION_ERROR: 'action_error',
  HOST_CLOSED: 'host_closed',
  PLAYER_VIEW: 'player_view',
} as const;
