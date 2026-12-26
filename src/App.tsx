import React, { useEffect, useState } from 'react';
import { sound } from './audio/sound';
import { APP_VERSION } from './engine/config';
import { createGame } from './engine/engine';
import { randomSeed } from './engine/rng';
import type { GameState } from './engine/types';
import { clearRoomCodeFromUrl, readRoomCodeFromUrl } from './multiplayer/roomCode';
import { useMultiplayerRoom } from './multiplayer/useMultiplayerRoom';
import { GameScreen } from './ui/GameScreen';
import { LobbyScreen, type LobbyEntryMode } from './ui/LobbyScreen';
import { MenuScreen } from './ui/MenuScreen';
import { RulesModal, SettingsModal } from './ui/Modals';
import { useFullscreen } from './ui/fullscreen';
import { loadSettings, saveSettings, type UserSettings } from './ui/settings';
import { SetupScreen } from './ui/SetupScreen';
import { TutorialModal } from './ui/TutorialModal';

type Screen = 'menu' | 'setup' | 'lobby' | 'game';

export const App: React.FC = () => {
  const [urlRoomCode] = useState<string | null>(() => readRoomCodeFromUrl());
  const [screen, setScreen] = useState<Screen>(() => (urlRoomCode ? 'lobby' : 'menu'));
  const [lobbyEntryMode, setLobbyEntryMode] = useState<LobbyEntryMode>(() =>
    urlRoomCode ? 'join' : 'create',
  );
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [showRules, setShowRules] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  const fullscreen = useFullscreen();

  // Lokálny Singleplayer (proti AI)
  const [lastSetup, setLastSetup] = useState<{ count: number; name: string }>({
    count: 4,
    name: 'Detektív',
  });
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [gameKey, setGameKey] = useState(1);

  // Online Multiplayer (Supabase Realtime)
  const mp = useMultiplayerRoom(settings.botSpeed);
  const isOnlinePlaying =
    mp.state.role !== null && mp.state.lobby?.status === 'playing' && mp.state.view !== null;

  useEffect(() => {
    sound.applySettings(settings);
    saveSettings(settings);
  }, [settings]);

  // Spustí temný ambientný soundscape po prvej interakcii používateľa
  useEffect(() => {
    const wake = () => {
      sound.unlock();
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  function toggleMute() {
    setSettings((prev) => {
      const nextMuted = !prev.muted;
      if (!nextMuted) {
        sound.unlock();
        sound.playClick();
      }
      return { ...prev, muted: nextMuted };
    });
  }

  function toggleMusic() {
    setSettings((prev) => {
      const nextMusic = !prev.musicEnabled;
      if (nextMusic && !prev.muted) {
        sound.unlock();
      }
      return { ...prev, musicEnabled: nextMusic };
    });
  }

  function changeAmbientVolume(volume: number) {
    setSettings((prev) => ({
      ...prev,
      ambientVolume: Math.max(0, Math.min(1, volume)),
      musicEnabled: volume > 0 ? true : prev.musicEnabled,
    }));
  }

  function startNewGame(playerCount: number, humanName: string) {
    setLastSetup({ count: playerCount, name: humanName });
    const next = createGame({
      playerCount,
      humanName,
      seed: randomSeed(),
    });
    setGameState(next);
    setGameKey((k) => k + 1);
    setScreen('game');
  }

  function openOnlineLobby(mode: LobbyEntryMode) {
    setLobbyEntryMode(mode);
    setScreen('lobby');
  }

  async function handleExitOnlineToMenu() {
    await mp.leaveRoom();
    setScreen('menu');
  }

  return (
    <div className="app-root">
      {/* Online multiplayer hra (autoritatívny Host + filtrovaný PlayerView pre každého hráča) */}
      {isOnlinePlaying && mp.state.lobby && mp.state.view && mp.state.roomCode && mp.state.role ? (
        <GameScreen
          key={`mp-${mp.state.roomCode}-${mp.state.view.viewerId}`}
          remoteView={mp.state.view}
          multiplayer={{
            roomCode: mp.state.roomCode,
            role: mp.state.role,
            clientId: mp.state.clientId,
            lobby: mp.state.lobby,
            hostDisconnected: mp.state.hostDisconnected,
            actionError: mp.state.actionError,
            onAction: mp.sendAction,
            onRoundReady: mp.sendRoundReady,
            onAiTakeover:
              mp.state.role === 'host' ? mp.aiTakeoverDisconnectedTurn : undefined,
            onReturnToLobby: mp.state.role === 'host' ? mp.returnToLobby : undefined,
          }}
          settings={settings}
          isFullscreen={fullscreen.isFullscreen}
          fullscreenSupported={fullscreen.supported}
          onToggleFullscreen={fullscreen.toggleFullscreen}
          onToggleMute={toggleMute}
          onToggleMusic={toggleMusic}
          onChangeAmbientVolume={changeAmbientVolume}
          onPlayAgain={mp.playAgainOnline}
          onMenu={() => void handleExitOnlineToMenu()}
          onOpenRules={() => setShowRules(true)}
          onOpenTutorial={() => setShowTutorial(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      ) : (
        <>
          {screen === 'menu' && (
            <MenuScreen
              muted={settings.muted}
              musicEnabled={settings.musicEnabled}
              isFullscreen={fullscreen.isFullscreen}
              fullscreenSupported={fullscreen.supported}
              onToggleFullscreen={fullscreen.toggleFullscreen}
              onToggleMute={toggleMute}
              onToggleMusic={toggleMusic}
              onNewGame={() => setScreen('setup')}
              onOpenTutorial={() => setShowTutorial(true)}
              onCreateRoom={() => openOnlineLobby('create')}
              onJoinRoom={() => openOnlineLobby('join')}
              onOpenRules={() => setShowRules(true)}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}

          {screen === 'setup' && (
            <SetupScreen
              muted={settings.muted}
              onToggleMute={toggleMute}
              onStart={startNewGame}
              onBack={() => setScreen('menu')}
            />
          )}

          {screen === 'lobby' && (
            <LobbyScreen
              entryMode={lobbyEntryMode}
              initialRoomCode={urlRoomCode ?? ''}
              muted={settings.muted}
              session={mp.state}
              onToggleMute={toggleMute}
              onSwitchMode={setLobbyEntryMode}
              onCreateRoom={mp.createRoom}
              onJoinRoom={mp.joinRoom}
              onLeaveRoom={mp.leaveRoom}
              onSetBotCount={mp.setBotCount}
              onStartGame={mp.startOnlineGame}
              onBackToMenu={() => {
                clearRoomCodeFromUrl();
                setScreen('menu');
              }}
            />
          )}

          {screen === 'game' && gameState && (
            <GameScreen
              key={gameKey}
              initialState={gameState}
              settings={settings}
              isFullscreen={fullscreen.isFullscreen}
              fullscreenSupported={fullscreen.supported}
              onToggleFullscreen={fullscreen.toggleFullscreen}
              onToggleMute={toggleMute}
              onToggleMusic={toggleMusic}
              onChangeAmbientVolume={changeAmbientVolume}
              onPlayAgain={() => startNewGame(lastSetup.count, lastSetup.name)}
              onMenu={() => setScreen('menu')}
              onOpenRules={() => setShowRules(true)}
              onOpenTutorial={() => setShowTutorial(true)}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}
        </>
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showTutorial && (
        <TutorialModal
          onClose={() => setShowTutorial(false)}
          onStartGame={screen === 'menu' ? () => setScreen('setup') : undefined}
        />
      )}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {!rotateHintDismissed && (
        <div className="rotate-hint-overlay" role="status" aria-live="polite">
          <span className="rotate-hint-icon" aria-hidden="true">
            📱↻
          </span>
          <span className="rotate-hint-text">
            Otoč mobil na šírku pre najlepší zážitok
          </span>
          <button
            type="button"
            className="rotate-hint-close"
            aria-label="Zavrieť upozornenie"
            onClick={() => setRotateHintDismissed(true)}
          >
            ✕
          </button>
        </div>
      )}

      <div className="app-version-badge" aria-label="App version">
        v{APP_VERSION}
      </div>
    </div>
  );
};
