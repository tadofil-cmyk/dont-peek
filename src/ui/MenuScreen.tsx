import React, { useState } from 'react';
import { sound } from '../audio/sound';
import { ASSETS } from './art';

interface MenuScreenProps {
  muted: boolean;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
  onToggleMute: () => void;
  onNewGame: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
}

export const MenuScreen: React.FC<MenuScreenProps> = ({
  muted,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
  onToggleMute,
  onNewGame,
  onCreateRoom,
  onJoinRoom,
  onOpenRules,
  onOpenSettings,
}) => {
  const [confirmExit, setConfirmExit] = useState(false);
  const [exited, setExited] = useState(false);

  const act = (fn: () => void) => () => {
    sound.unlock();
    sound.playClick();
    fn();
  };

  function handleConfirmExit() {
    sound.playClick();
    if (!muted) onToggleMute();
    setConfirmExit(false);
    setExited(true);
    try {
      window.close();
    } catch {
      // Prehliadač nedovolil programaticky zavrieť kartu – ostane zobrazená obrazovka ukončenia.
    }
  }

  return (
    <div className="menu-screen menu-screen-fullscreen">
      {/* 16:9 vrstva presne zarovnaná s cover mierkou, aby hotspoty vždy sedeli na tlačidlách v obrázku */}
      <div className="menu-stage">
        <img
          src={ASSETS.menuBg}
          alt="Don't Peek – hlavné menu"
          className="menu-bg-img"
          draggable={false}
        />

        <button
          type="button"
          className="menu-hotspot menu-hotspot-new"
          aria-label="Nová hra"
          title="Nová hra"
          onClick={act(onNewGame)}
        >
          <span className="sr-only">Nová hra</span>
        </button>

        <button
          type="button"
          className="menu-hotspot menu-hotspot-settings"
          aria-label="Nastavenia"
          title="Nastavenia"
          onClick={act(onOpenSettings)}
        >
          <span className="sr-only">Nastavenia</span>
        </button>

        <button
          type="button"
          className="menu-hotspot menu-hotspot-exit"
          aria-label="Koniec"
          title="Koniec"
          onClick={act(() => setConfirmExit(true))}
        >
          <span className="sr-only">Koniec</span>
        </button>
      </div>

      <div className="rain-layer menu-rain" />

      {/* Desktop online multiplayer dock (v spodnej časti obrazovky, neprekrýva 16:9 hotspoty) */}
      <div className="menu-online-dock comic-box">
        <span className="menu-online-label">🌐 ONLINE MULTIPLAYER</span>
        <div className="menu-online-actions">
          <button type="button" className="btn btn-safe" onClick={act(onCreateRoom)}>
            🏠 Vytvoriť miestnosť
          </button>
          <button type="button" className="btn btn-primary" onClick={act(onJoinRoom)}>
            🔑 Pripojiť sa kódom
          </button>
        </div>
      </div>

      {/* Mobilné dotykové menu pre portrét / úzke obrazovky, kde sa 16:9 hotspoty orezávajú */}
      <div className="menu-mobile-overlay">
        <div className="menu-mobile-card comic-box">
          <div className="menu-tagline">NEPOZERAJ Z OKNA</div>
          <h1 className="game-title">DON&apos;T PEEK</h1>
          <div className="menu-buttons">
            <button type="button" className="btn btn-primary btn-xl" onClick={act(onNewGame)}>
              Nová hra (proti AI)
            </button>
            <div className="menu-mobile-divider">ONLINE MULTIPLAYER</div>
            <button type="button" className="btn btn-safe btn-lg" onClick={act(onCreateRoom)}>
              🏠 Vytvoriť miestnosť
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={act(onJoinRoom)}>
              🔑 Pripojiť sa kódom
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={act(onOpenSettings)}>
              ⚙ Nastavenia
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={act(onOpenRules)}>
              ? Pravidlá
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={act(() => setConfirmExit(true))}
            >
              Koniec
            </button>
          </div>
        </div>
      </div>

      <div className="menu-floating-bar">
        {fullscreenSupported && onToggleFullscreen && (
          <button
            type="button"
            className={`btn btn-sm ${isFullscreen ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              sound.unlock();
              sound.playClick();
              onToggleFullscreen();
            }}
            title={isFullscreen ? 'Ukončiť celú obrazovku' : 'Celá obrazovka (Fullscreen)'}
            aria-label={isFullscreen ? 'Ukončiť celú obrazovku' : 'Celá obrazovka'}
          >
            {isFullscreen ? '🗗' : '⛶'}
            <span className="btn-label"> {isFullscreen ? 'Okno' : 'Celá obr.'}</span>
          </button>
        )}
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={act(onOpenRules)}
          title="Zobraziť pravidlá hry"
        >
          ? Pravidlá
        </button>
        <button
          type="button"
          className={`btn btn-sm ${muted ? 'btn-danger' : 'btn-secondary'}`}
          onClick={onToggleMute}
          title={muted ? 'Zapnúť zvuk a hudbu' : 'Stíšiť zvuk (Mute)'}
        >
          {muted ? '🔇 Stíšené' : '🔊 Zvuk'}
        </button>
      </div>

      {confirmExit && (
        <div className="modal-backdrop" onClick={() => setConfirmExit(false)}>
          <div className="modal-box comic-box modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>OPUSTIŤ DOM?</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmExit(false)}>
                ✕
              </button>
            </div>
            <p className="muted" style={{ marginBottom: 16 }}>
              Naozaj chceš ukončiť hru Don&apos;t Peek?
            </p>
            <div className="btn-group" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-danger" onClick={handleConfirmExit}>
                Áno, ukončiť
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={act(() => setConfirmExit(false))}
              >
                Zostať v menu
              </button>
            </div>
          </div>
        </div>
      )}

      {exited && (
        <div className="modal-backdrop">
          <div className="modal-box comic-box modal-sm">
            <h2 style={{ marginBottom: 10 }}>HRA UKONČENÁ</h2>
            <p className="muted" style={{ marginBottom: 18 }}>
              Žalúzie zostali zatiahnuté. Teraz môžeš bezpečne zavrieť túto kartu prehliadača, alebo
              sa vrátiť späť do hry.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setExited(false);
                if (muted) onToggleMute();
              }}
            >
              Vrátiť sa do menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
