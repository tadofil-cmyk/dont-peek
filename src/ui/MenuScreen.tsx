import React, { useState } from 'react';
import { sound } from '../audio/sound';
import { ASSETS } from './art';

interface MenuScreenProps {
  muted: boolean;
  musicEnabled: boolean;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onNewGame: () => void;
  onOpenTutorial: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
}

const DUST_PARTICLES = Array.from({ length: 9 }, (_, i) => i + 1);

export const MenuScreen: React.FC<MenuScreenProps> = ({
  muted,
  musicEnabled,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
  onToggleMute,
  onToggleMusic,
  onNewGame,
  onOpenTutorial,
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
      {/* Atmosférické pozadie s jemnou animáciou */}
      <div className="menu-backdrop-art" aria-hidden="true">
        <img
          src={ASSETS.menuBg}
          alt=""
          className="menu-backdrop-img"
          draggable={false}
        />
      </div>
      <div className="menu-vignette-pulse" aria-hidden="true" />
      <div className="menu-lamp-flicker" aria-hidden="true" />
      <div className="rain-layer menu-rain" aria-hidden="true" />
      <div className="menu-dust-layer" aria-hidden="true">
        {DUST_PARTICLES.map((idx) => (
          <span key={idx} className={`menu-dust menu-dust-${idx}`} />
        ))}
      </div>

      {/* Horné kompaktné ovládanie audia a fullscreen */}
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
          className={`btn btn-sm ${!musicEnabled || muted ? 'btn-secondary' : 'btn-safe'}`}
          onClick={() => {
            sound.unlock();
            sound.playClick();
            onToggleMusic();
          }}
          title={musicEnabled ? 'Vypnúť atmosférickú hudbu' : 'Zapnúť atmosférickú hudbu'}
        >
          {musicEnabled ? '🎵' : '🎶'}
          <span className="btn-label"> {musicEnabled ? 'Hudba' : 'Hudba vyp.'}</span>
        </button>
        <button
          type="button"
          className={`btn btn-sm ${muted ? 'btn-danger' : 'btn-secondary'}`}
          onClick={() => {
            sound.unlock();
            onToggleMute();
          }}
          title={muted ? 'Zapnúť zvuk a hudbu' : 'Stíšiť zvuk (Mute)'}
        >
          {muted ? '🔇' : '🔊'}
          <span className="btn-label"> {muted ? 'Stíšené' : 'Zvuk'}</span>
        </button>
      </div>

      {/* Hlavný landing panel */}
      <main className="menu-landing">
        <div className="menu-card comic-box">
          <div className="menu-card-head">
            <div className="menu-eyebrow">HOROROVÁ KARTOVÁ HRA • NEPOZERAJ Z OKNA</div>
            <h1 className="menu-hero-title">DON&apos;T PEEK</h1>
            <p className="menu-blurb">
              Zatiahni žalúzie, zbieraj body na stole, vyrábaj nástroje a preži noc — keď
              dohorí posledná sviečka Sanity, je koniec.
            </p>
          </div>

          <div className="menu-primary-actions">
            <button
              type="button"
              className="btn btn-primary btn-xl menu-cta-play"
              onClick={act(onNewGame)}
            >
              <span>▶ Nová hra</span>
              <span className="menu-cta-sub">Proti AI</span>
            </button>

            <div className="menu-secondary-grid">
              <button
                type="button"
                className="btn btn-safe menu-sec-btn"
                onClick={act(onOpenTutorial)}
              >
                🎓 Tutoriál
              </button>
              <button
                type="button"
                className="btn btn-secondary menu-sec-btn"
                onClick={act(onOpenSettings)}
              >
                ⚙ Nastavenia
              </button>
              <button
                type="button"
                className="btn btn-secondary menu-sec-btn"
                onClick={act(onOpenRules)}
              >
                ? Pravidlá
              </button>
            </div>
          </div>

          <div className="menu-online-section">
            <div className="menu-online-divider">
              <span>🌐 ONLINE MULTIPLAYER</span>
            </div>
            <div className="menu-online-btns">
              <button type="button" className="btn btn-safe menu-online-btn" onClick={act(onCreateRoom)}>
                🏠 Vytvoriť miestnosť
              </button>
              <button
                type="button"
                className="btn btn-secondary menu-online-btn"
                onClick={act(onJoinRoom)}
              >
                🔑 Pripojiť sa kódom
              </button>
            </div>
          </div>

          <div className="menu-card-footer">
            <button
              type="button"
              className="btn btn-ghost btn-sm menu-exit-btn"
              onClick={act(() => setConfirmExit(true))}
            >
              Koniec
            </button>
          </div>
        </div>
      </main>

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
