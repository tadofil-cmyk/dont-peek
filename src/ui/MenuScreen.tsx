import React from 'react';
import { sound } from '../audio/sound';
import { LanguageToggle, useLanguage } from '../i18n';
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
  const { t } = useLanguage();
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

      {/* Horné minimálne ovládanie audia, jazyka a fullscreen */}
      <div className="menu-floating-bar">
        <LanguageToggle compact />
        {fullscreenSupported && onToggleFullscreen && (
          <button
            type="button"
            className={`btn btn-sm menu-top-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => {
              sound.unlock();
              sound.playClick();
              onToggleFullscreen();
            }}
            title={isFullscreen ? t.menu.fullscreenExitTitle : t.menu.fullscreenEnterTitle}
            aria-label={isFullscreen ? t.menu.fullscreenExit : t.menu.fullscreenEnter}
          >
            {isFullscreen ? '🗗' : '⛶'}
            <span className="btn-label"> {isFullscreen ? t.menu.windowShort : t.menu.fullscreenShort}</span>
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
          title={musicEnabled ? t.menu.musicDisableTitle : t.menu.musicEnableTitle}
        >
          {musicEnabled ? '🎵' : '🎶'}
          <span className="btn-label"> {musicEnabled ? t.menu.musicOn : t.menu.musicOff}</span>
        </button>
        <button
          type="button"
          className={`btn btn-sm menu-top-btn ${muted ? 'is-muted' : ''}`}
          onClick={() => {
            sound.unlock();
            onToggleMute();
          }}
          title={muted ? t.menu.unmuteTitle : t.menu.muteTitle}
        >
          {muted ? '🔇' : '🔊'}
          <span className="btn-label"> {muted ? t.menu.muted : t.menu.sound}</span>
        </button>
      </div>

      {/* Horný názov hry + spodný kompaktný panel tlačidiel */}
      <h1 className="menu-title">{t.game.brand}</h1>

      <main className="menu-landing">
        <div className="menu-dock">
          <div className="menu-play-row">
            <button
              type="button"
              className="btn menu-cta-play"
              onClick={act(onNewGame)}
            >
              <span>▶ {t.menu.newGame}</span>
              <span className="menu-cta-sub">{t.menu.vsAi}</span>
            </button>

            <div className="menu-online-btns">
              <button type="button" className="btn menu-online-btn" onClick={act(onCreateRoom)}>
                {t.menu.createRoom}
              </button>
              <button
                type="button"
                className="btn menu-online-btn"
                onClick={act(onJoinRoom)}
              >
                {t.menu.joinRoom}
              </button>
            </div>
          </div>

          <div className="menu-secondary-grid">
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenTutorial)}
            >
              {t.menu.tutorial}
            </button>
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenSettings)}
            >
              {t.menu.settings}
            </button>
            <button
              type="button"
              className="btn menu-sec-btn"
              onClick={act(onOpenRules)}
            >
              {t.menu.rules}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
