import React, { useMemo, useState } from 'react';
import { sound } from '../audio/sound';
import { BOT_PRESETS, PORTRAIT_IDS } from '../engine/engine';
import {
  buildRoomShareUrl,
  isValidRoomCode,
  normalizeRoomCode,
} from '../multiplayer/roomCode';
import {
  clearSupabaseOverride,
  getSupabaseConfig,
  saveSupabaseOverride,
} from '../multiplayer/supabaseClient';
import type { MultiplayerSessionState } from '../multiplayer/useMultiplayerRoom';
import { ASSETS, PortraitIcon } from './art';

export type LobbyEntryMode = 'create' | 'join';

interface LobbyScreenProps {
  entryMode: LobbyEntryMode;
  initialRoomCode?: string;
  muted: boolean;
  session: MultiplayerSessionState;
  onToggleMute: () => void;
  onSwitchMode: (mode: LobbyEntryMode) => void;
  onCreateRoom: (name: string, portrait: string) => Promise<boolean>;
  onJoinRoom: (code: string, name: string, portrait: string) => Promise<boolean>;
  onLeaveRoom: () => Promise<void>;
  onSetBotCount: (count: number) => void;
  onStartGame: () => { ok: boolean; reason?: string };
  onBackToMenu: () => void;
}

const NAME_STORAGE_KEY = 'dont-peek-player-name-v1';

const PORTRAIT_LABELS: Record<string, string> = {
  player: 'Detektív',
  detective: 'Inšpektor',
  widow: 'Vdova',
  priest: 'Kňaz',
  guard: 'Strážnik',
};

function loadSavedName(): string {
  try {
    return localStorage.getItem(NAME_STORAGE_KEY) || 'Detektív';
  } catch {
    return 'Detektív';
  }
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  entryMode,
  initialRoomCode = '',
  muted,
  session,
  onToggleMute,
  onSwitchMode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSetBotCount,
  onStartGame,
  onBackToMenu,
}) => {
  const [playerName, setPlayerName] = useState<string>(() => loadSavedName());
  const [portrait, setPortrait] = useState<string>(entryMode === 'create' ? 'player' : 'detective');
  const [codeInput, setCodeInput] = useState<string>(() => normalizeRoomCode(initialRoomCode));
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const [configVersion, setConfigVersion] = useState(0);
  const supaConfig = useMemo(() => {
    void configVersion;
    return getSupabaseConfig();
  }, [configVersion]);
  const [showConfigForm, setShowConfigForm] = useState<boolean>(supaConfig.source === 'none');
  const [urlInput, setUrlInput] = useState<string>(supaConfig.url);
  const [keyInput, setKeyInput] = useState<string>(supaConfig.anonKey);

  const inRoom = session.role !== null;
  const lobby = session.lobby;
  const isHost = session.role === 'host';
  const configured = supaConfig.source !== 'none';

  function persistName(next: string) {
    setPlayerName(next);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  function flashCopy(msg: string) {
    setCopyFeedback(msg);
    window.setTimeout(() => setCopyFeedback(null), 2200);
  }

  async function copyText(text: string, label: string) {
    sound.playClick();
    try {
      await navigator.clipboard.writeText(text);
      flashCopy(label);
    } catch {
      // Fallback pre staršie mobilné prehliadače bez clipboard API
      window.prompt('Skopíruj tento text:', text);
    }
  }

  async function handleShareLink() {
    if (!session.roomCode) return;
    const url = buildRoomShareUrl(session.roomCode);
    sound.playClick();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: "Don't Peek – Pozvánka do hry",
          text: `Pripoj sa do mojej miestnosti v Don't Peek! Kód: ${session.roomCode}`,
          url,
        });
        return;
      } catch {
        // Ak používateľ zdieľanie zrušil, skúsime skopírovať link
      }
    }
    await copyText(url, 'Pozvánka (link) skopírovaná!');
  }

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim() || !keyInput.trim()) return;
    sound.playClick();
    saveSupabaseOverride(urlInput, keyInput);
    setConfigVersion((v) => v + 1);
    setShowConfigForm(false);
  }

  function handleClearConfig() {
    sound.playClick();
    clearSupabaseOverride();
    setUrlInput('');
    setKeyInput('');
    setConfigVersion((v) => v + 1);
    setShowConfigForm(true);
  }

  async function handleSubmitEntry(e: React.FormEvent) {
    e.preventDefault();
    sound.unlock();
    sound.playLock();
    setStartError(null);
    if (entryMode === 'create') {
      await onCreateRoom(playerName, portrait);
    } else {
      const clean = normalizeRoomCode(codeInput);
      if (!isValidRoomCode(clean)) return;
      await onJoinRoom(clean, playerName, portrait);
    }
  }

  const humanCount = lobby?.players.length ?? 0;
  const botCount = lobby?.botCount ?? 0;
  const totalSeats = humanCount + botCount;
  const maxBots = Math.max(0, 5 - humanCount);
  const canStart = isHost && totalSeats >= 3 && totalSeats <= 5;
  const previewBots = BOT_PRESETS.slice(0, botCount);

  return (
    <div className="menu-screen" style={{ backgroundImage: `url(${ASSETS.menuBg})` }}>
      <div className="rain-layer" />
      <div className="menu-vignette" />
      <button
        type="button"
        className={`btn btn-sm mute-floating ${muted ? 'btn-danger' : 'btn-secondary'}`}
        onClick={onToggleMute}
        title={muted ? 'Zapnúť zvuk a hudbu' : 'Stíšiť zvuk (Mute)'}
      >
        {muted ? '🔇 Stíšené' : '🔊 Zvuk'}
      </button>

      <div className="setup-panel lobby-panel comic-box">
        <div className="modal-header">
          <h2>
            {inRoom
              ? `MIESTNOSŤ ${session.roomCode}`
              : entryMode === 'create'
                ? 'VYTVORIŤ MIESTNOSŤ'
                : 'PRIPOJIŤ SA KÓDOM'}
          </h2>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              sound.playClick();
              if (inRoom) {
                await onLeaveRoom();
              } else {
                onBackToMenu();
              }
            }}
          >
            {inRoom ? '✕ Opustiť' : '← Menu'}
          </button>
        </div>

        {/* Supabase konfigurácia (ak chýbajú VITE_SUPABASE_* env premenné) */}
        {!inRoom && (!configured || showConfigForm) && (
          <div className="supabase-config-box">
            <div className="supabase-config-head">
              <strong>
                {configured ? '⚙ Supabase pripojenie' : '⚠ Chýba Supabase konfigurácia'}
              </strong>
              {configured && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowConfigForm(false)}
                >
                  Skryť
                </button>
              )}
            </div>
            {!configured && (
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                Online multiplayer beží cez Supabase Realtime (Broadcast + Presence). Nastav{' '}
                <code>VITE_SUPABASE_URL</code> a <code>VITE_SUPABASE_ANON_KEY</code> v prostredí,
                alebo ich vlož priamo nižšie (uložia sa len do tohto prehliadača):
              </p>
            )}
            <form onSubmit={handleSaveConfig} className="supabase-config-form">
              <input
                type="url"
                placeholder="https://tvoj-projekt.supabase.co"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Supabase Anon (public) Key"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                required
              />
              <div className="btn-group">
                <button type="submit" className="btn btn-safe btn-sm">
                  Uložiť kľúče
                </button>
                {supaConfig.source === 'localStorage' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleClearConfig}
                  >
                    Zmazať lokálne kľúče
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* 1) Vstupný formulár pred pripojením */}
        {!inRoom && (
          <form onSubmit={handleSubmitEntry}>
            <div className="lobby-mode-tabs">
              <button
                type="button"
                className={`btn btn-sm ${entryMode === 'create' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  sound.playClick();
                  onSwitchMode('create');
                }}
              >
                🏠 Vytvoriť miestnosť
              </button>
              <button
                type="button"
                className={`btn btn-sm ${entryMode === 'join' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  sound.playClick();
                  onSwitchMode('join');
                }}
              >
                🔑 Pripojiť sa kódom
              </button>
            </div>

            {entryMode === 'join' && (
              <label className="setup-field">
                <span>4-znakový kód miestnosti</span>
                <input
                  type="text"
                  className="room-code-input"
                  maxLength={4}
                  value={codeInput}
                  onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
                  placeholder="K7MP"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
              </label>
            )}

            <label className="setup-field">
              <span>Tvoje meno</span>
              <input
                type="text"
                maxLength={22}
                value={playerName}
                onChange={(e) => persistName(e.target.value)}
                placeholder="Detektív"
                required
              />
            </label>

            <div className="setup-field">
              <span>Vyber si postavu</span>
              <div className="portrait-picker">
                {PORTRAIT_IDS.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    className={`portrait-option ${portrait === pid ? 'portrait-selected' : ''}`}
                    onClick={() => {
                      sound.playCard();
                      setPortrait(pid);
                    }}
                    title={PORTRAIT_LABELS[pid]}
                  >
                    <PortraitIcon id={pid} alive={true} size={40} />
                    <span>{PORTRAIT_LABELS[pid]}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-xl"
              style={{ width: '100%', marginTop: 10 }}
              disabled={
                !configured ||
                !playerName.trim() ||
                (entryMode === 'join' && !isValidRoomCode(codeInput))
              }
            >
              {entryMode === 'create' ? 'Vytvoriť online miestnosť' : 'Pripojiť sa do domu'}
            </button>

            {configured && supaConfig.source === 'localStorage' && !showConfigForm && (
              <div style={{ textAlign: 'center', marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowConfigForm(true)}
                >
                  ⚙ Upraviť Supabase kľúče
                </button>
              </div>
            )}
          </form>
        )}

        {/* 2) Stav pripájania alebo chyby */}
        {inRoom && session.connectionStatus === 'connecting' && (
          <div className="lobby-status-box">
            <div className="lobby-spinner" />
            <p>
              {isHost
                ? `Vytváram miestnosť ${session.roomCode} cez Supabase Realtime...`
                : `Pripájam sa do miestnosti ${session.roomCode}...`}
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => void onLeaveRoom()}>
              Zrušiť
            </button>
          </div>
        )}

        {inRoom && session.connectionStatus === 'error' && (
          <div className="lobby-status-box">
            <p className="txt-danger" style={{ fontWeight: 700 }}>
              ⚠ {session.connectionError ?? 'Nepodarilo sa pripojiť do miestnosti.'}
            </p>
            <div className="btn-group" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={() => void onLeaveRoom()}>
                Skúsiť znova
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  await onLeaveRoom();
                  onBackToMenu();
                }}
              >
                Hlavné menu
              </button>
            </div>
          </div>
        )}

        {/* 3) Aktívna čakáreň (Lobby) */}
        {inRoom && session.connectionStatus === 'connected' && lobby && (
          <div className="lobby-room-body">
            {session.hostDisconnected && (
              <div className="lobby-alert-danger">
                ⚠ Hostiteľ stratil pripojenie alebo opustil miestnosť.
              </div>
            )}

            <div className="room-code-banner">
              <div>
                <div className="room-code-caption">KÓD MIESTNOSTI</div>
                <div className="room-code-value">{lobby.roomCode}</div>
              </div>
              <div className="room-share-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void copyText(lobby.roomCode, 'Kód miestnosti skopírovaný!')}
                >
                  📋 Kopírovať kód
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleShareLink()}
                >
                  🔗 Zdieľať link
                </button>
              </div>
            </div>
            {copyFeedback && <div className="copy-feedback-pill">✓ {copyFeedback}</div>}

            <div className="setup-field" style={{ marginTop: 12 }}>
              <span>Hráči v miestnosti ({totalSeats}/5 • min 3)</span>
              <div className="lobby-roster">
                {lobby.players.map((p) => {
                  const isMe = p.clientId === session.clientId;
                  return (
                    <div key={p.clientId} className="lobby-player-row">
                      <div className="lobby-player-left">
                        <PortraitIcon id={p.portrait} alive={true} size={36} />
                        <span className="lobby-player-name">{p.name}</span>
                        {p.isHost && <span className="lobby-badge badge-host">HOST</span>}
                        {isMe && <span className="lobby-badge badge-me">TY</span>}
                      </div>
                      <span className={`online-dot ${p.online ? 'dot-on' : 'dot-off'}`}>
                        {p.online ? 'online' : 'offline'}
                      </span>
                    </div>
                  );
                })}

                {previewBots.map((b, idx) => (
                  <div key={`bot-${idx}`} className="lobby-player-row lobby-bot-row">
                    <div className="lobby-player-left">
                      <PortraitIcon id={b.portrait} alive={true} size={36} />
                      <span className="lobby-player-name">{b.name}</span>
                      <span className="lobby-badge badge-bot">AI BOT</span>
                    </div>
                    <span className="muted">riadi Host</span>
                  </div>
                ))}
              </div>
            </div>

            {isHost && (
              <div className="setup-field">
                <span>Doplniť prázdne miesta AI botmi (voliteľné)</span>
                <div className="btn-group">
                  {[0, 1, 2, 3]
                    .filter((n) => n <= maxBots)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`btn btn-sm ${botCount === n ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => {
                          sound.playCard();
                          onSetBotCount(n);
                        }}
                      >
                        {n === 0 ? 'Bez botov' : `+${n} AI`}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {startError && <div className="lobby-alert-danger">⚠ {startError}</div>}

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-xl"
                style={{ width: '100%', marginTop: 10 }}
                disabled={!canStart}
                onClick={() => {
                  sound.unlock();
                  sound.playLock();
                  const res = onStartGame();
                  if (!res.ok) setStartError(res.reason ?? 'Nepodarilo sa spustiť hru.');
                }}
              >
                {canStart
                  ? `Spustiť hru (${totalSeats} hráči • Noc 1)`
                  : `Čaká sa na hráčov (${totalSeats}/3 minimum)`}
              </button>
            ) : (
              <div className="guest-waiting-box">
                <span>⏳ Čakáš, kým Hostiteľ spustí hru...</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
