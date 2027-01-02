import React, { useMemo, useState } from 'react';
import { sound } from '../audio/sound';
import { useLanguage } from '../i18n';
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
import { ASSETS } from './art';

export type LobbyEntryMode = 'create' | 'join';

interface LobbyScreenProps {
  entryMode: LobbyEntryMode;
  initialRoomCode?: string;
  muted: boolean;
  session: MultiplayerSessionState;
  onToggleMute: () => void;
  onSwitchMode: (mode: LobbyEntryMode) => void;
  onCreateRoom: () => Promise<boolean>;
  onJoinRoom: (code: string) => Promise<boolean>;
  onLeaveRoom: () => Promise<void>;
  onSetBotCount: (count: number) => void;
  onStartGame: () => { ok: boolean; reason?: string };
  onBackToMenu: () => void;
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
  const { t, translateErr } = useLanguage();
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
      window.prompt(t.lobby.promptCopy, text);
    }
  }

  async function handleShareLink() {
    if (!session.roomCode) return;
    const url = buildRoomShareUrl(session.roomCode);
    sound.playClick();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.lobby.shareTitle,
          text: t.lobby.shareText(session.roomCode),
          url,
        });
        return;
      } catch {
        // Fallback to copying link
      }
    }
    await copyText(url, t.lobby.linkCopied);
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
      await onCreateRoom();
    } else {
      const clean = normalizeRoomCode(codeInput);
      if (!isValidRoomCode(clean)) return;
      await onJoinRoom(clean);
    }
  }

  const humanCount = lobby?.players.length ?? 0;
  const botCount = lobby?.botCount ?? 0;
  const totalSeats = humanCount + botCount;
  const maxBots = Math.max(0, 5 - humanCount);
  const canStart = isHost && totalSeats >= 3 && totalSeats <= 5;

  return (
    <div className="menu-screen" style={{ backgroundImage: `url(${ASSETS.menuBg})` }}>
      <div className="rain-layer" />
      <div className="menu-vignette" />
      <button
        type="button"
        className={`btn btn-sm mute-floating ${muted ? 'btn-danger' : 'btn-secondary'}`}
        onClick={onToggleMute}
        title={muted ? t.menu.unmuteTitle : t.menu.muteTitle}
      >
        {muted ? `🔇 ${t.menu.muted}` : `🔊 ${t.menu.sound}`}
      </button>

      <div className="setup-panel lobby-panel comic-box">
        <div className="modal-header">
          <h2>
            {inRoom
              ? t.lobby.roomTitle(session.roomCode ?? '')
              : entryMode === 'create'
                ? t.lobby.createTitle
                : t.lobby.joinTitle}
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
            {inRoom ? t.lobby.leave : t.lobby.menu}
          </button>
        </div>

        {/* Supabase konfigurácia (ak chýbajú VITE_SUPABASE_* env premenné) */}
        {!inRoom && (!configured || showConfigForm) && (
          <div className="supabase-config-box">
            <div className="supabase-config-head">
              <strong>
                {configured ? t.lobby.supabaseTitle : t.lobby.supabaseMissing}
              </strong>
              {configured && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowConfigForm(false)}
                >
                  {t.lobby.hide}
                </button>
              )}
            </div>
            {!configured && (
              <p className="muted" style={{ margin: '4px 0 10px' }}>
                {t.lobby.supabaseHelp}
              </p>
            )}
            <form onSubmit={handleSaveConfig} className="supabase-config-form">
              <input
                type="url"
                placeholder={t.lobby.supabaseUrlPlaceholder}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder={t.lobby.supabaseKeyPlaceholder}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                required
              />
              <div className="btn-group">
                <button type="submit" className="btn btn-safe btn-sm">
                  {t.lobby.saveKeys}
                </button>
                {supaConfig.source === 'localStorage' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleClearConfig}
                  >
                    {t.lobby.clearKeys}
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
                {t.lobby.createTab}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${entryMode === 'join' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  sound.playClick();
                  onSwitchMode('join');
                }}
              >
                {t.lobby.joinTab}
              </button>
            </div>

            {entryMode === 'join' && (
              <label className="setup-field">
                <span>{t.lobby.codeLabel}</span>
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

            <p className="muted setup-anon-note">
              {t.lobby.anonNote}
            </p>

            <button
              type="submit"
              className="btn btn-primary btn-xl"
              style={{ width: '100%', marginTop: 10 }}
              disabled={
                !configured ||
                (entryMode === 'join' && !isValidRoomCode(codeInput))
              }
            >
              {entryMode === 'create' ? t.lobby.createBtn : t.lobby.joinBtn}
            </button>

            {configured && supaConfig.source === 'localStorage' && !showConfigForm && (
              <div style={{ textAlign: 'center', marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowConfigForm(true)}
                >
                  {t.lobby.editKeys}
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
                ? t.lobby.creatingRoom(session.roomCode ?? '')
                : t.lobby.joiningRoom(session.roomCode ?? '')}
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => void onLeaveRoom()}>
              {t.common.cancel}
            </button>
          </div>
        )}

        {inRoom && session.connectionStatus === 'error' && (
          <div className="lobby-status-box">
            <p className="txt-danger" style={{ fontWeight: 700 }}>
              ⚠ {translateErr(session.connectionError ?? t.lobby.connectError)}
            </p>
            <div className="btn-group" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={() => void onLeaveRoom()}>
                {t.lobby.tryAgain}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  await onLeaveRoom();
                  onBackToMenu();
                }}
              >
                {t.lobby.mainMenu}
              </button>
            </div>
          </div>
        )}

        {/* 3) Aktívna čakáreň (Lobby) */}
        {inRoom && session.connectionStatus === 'connected' && lobby && (
          <div className="lobby-room-body">
            {session.hostDisconnected && (
              <div className="lobby-alert-danger">
                {t.lobby.hostLost}
              </div>
            )}

            <div className="room-code-banner">
              <div>
                <div className="room-code-caption">{t.lobby.roomCodeCaption}</div>
                <div className="room-code-value">{lobby.roomCode}</div>
              </div>
              <div className="room-share-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void copyText(lobby.roomCode, t.lobby.codeCopied)}
                >
                  {t.lobby.copyCode}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleShareLink()}
                >
                  {t.lobby.shareLink}
                </button>
              </div>
            </div>
            {copyFeedback && <div className="copy-feedback-pill">✓ {copyFeedback}</div>}

            <div className="setup-field" style={{ marginTop: 12 }}>
              <span>{t.lobby.playersInRoom(totalSeats)}</span>
              <div className="lobby-roster">
                {lobby.players.map((p, idx) => {
                  const isMe = p.clientId === session.clientId;
                  return (
                    <div key={p.clientId} className="lobby-player-row">
                      <div className="lobby-player-left">
                        <span className="anon-avatar" aria-hidden="true">?</span>
                        <span className="lobby-player-name">{t.common.playerNum(idx + 1)}</span>
                        {p.isHost && <span className="lobby-badge badge-host">{t.common.host}</span>}
                        {isMe && <span className="lobby-badge badge-me">{t.common.youCap}</span>}
                      </div>
                      <span className={`online-dot ${p.online ? 'dot-on' : 'dot-off'}`}>
                        {p.online ? t.common.online : t.common.offline}
                      </span>
                    </div>
                  );
                })}

                {Array.from({ length: botCount }, (_, idx) => (
                  <div key={`bot-${idx}`} className="lobby-player-row lobby-bot-row">
                    <div className="lobby-player-left">
                      <span className="anon-avatar" aria-hidden="true">🤖</span>
                      <span className="lobby-player-name">{t.common.aiBotNum(idx + 1)}</span>
                      <span className="lobby-badge badge-bot">{t.common.aiBot}</span>
                    </div>
                    <span className="muted">{t.lobby.hostedByHost}</span>
                  </div>
                ))}
              </div>
              <p className="muted setup-anon-note">
                {t.lobby.rolesAssignedNote}
              </p>
            </div>

            {isHost && (
              <div className="setup-field">
                <span>{t.lobby.fillWithBots}</span>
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
                        {n === 0 ? t.lobby.noBots : t.lobby.addBots(n)}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {startError && <div className="lobby-alert-danger">⚠ {translateErr(startError)}</div>}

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
                  if (!res.ok) setStartError(res.reason ?? t.lobby.startError);
                }}
              >
                {canStart ? t.lobby.startGame(totalSeats) : t.lobby.waitingPlayers(totalSeats)}
              </button>
            ) : (
              <div className="guest-waiting-box">
                <span>{t.lobby.waitingHostStart}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
