import React from 'react';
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
  const act = (fn: () => void) => () => {
    sound.unlock();
    sound.playClick();
    fn();
  };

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

      {/* Horné minimálne ovládanie audia a fullscreen */}
      <div className="menu-floating-bar">
        {fullscreenSupported && onToggleFullscreen && (
          <button
            type="button"
            className={`btn btn-sm menu-top-btn ${isFullscreen ? 'is-active' : ''}`}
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
          className={`btn btn-sm menu-top-btn ${musicEnabled && !muted ? 'is-active' : ''}`}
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
          className={`btn btn-sm menu-top-btn ${muted ? 'is-muted' : ''}`}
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

      {/* Horný názov hry + spodný kompaktný panel tlačidiel */}
      <h1 className="menu-title">DON&apos;T PEEK</h1>

      <main className="menu-landing">
        <div className="menu-dock">
          <div className="menu-play-row">
            <button
              type="button"
              className="btn menu-cta-play"
              onClick={act(onNewGame)}
            >
              <span>▶ Nová hra</span>
              <span className="menu-cta-sub">PROTI AI</span>
            </button>

            <div className="menu-online-btns">
              <button type="button" className="btn menu-online-btn" onClick={act(onCreateRoom)}>
                🏠 Vytvoriť miestnosť
              </button>
              <button
                type="button"
                className="btn menu-online-btn"
                onClick={act(onJoinRoom)}
              >
                🔑 Pripojiť sa kódom
              </button>
            </div>
          </div>

          <div className="menu-secondary-grid">
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenTutorial)}
            >
              🎓 Tutoriál
            </button>
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenSettings)}
            >
              ⚙ Nastavenia
            </button>
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenRules)}
            >
              ? Pravidlá
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
