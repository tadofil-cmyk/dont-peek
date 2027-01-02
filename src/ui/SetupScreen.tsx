import React, { useState } from 'react';
import { sound } from '../audio/sound';
import { useLanguage } from '../i18n';
import { ASSETS } from './art';

interface SetupScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onStart: (playerCount: number) => void;
  onBack: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  muted,
  onToggleMute,
  onStart,
  onBack,
}) => {
  const { t } = useLanguage();
  const [playerCount, setPlayerCount] = useState<number>(4);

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
      <div className="setup-panel comic-box">
        <div className="modal-header">
          <h2>{t.setup.title}</h2>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              sound.playClick();
              onBack();
            }}
          >
            {t.common.back}
          </button>
        </div>

        <div className="setup-field">
          <span>{t.setup.playerCount}</span>
          <div className="btn-group">
            {[3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`btn ${playerCount === n ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  sound.playCard();
                  setPlayerCount(n);
                }}
              >
                {t.setup.playersBtn(n, n === 4)}
              </button>
            ))}
          </div>
        </div>

        <div className="setup-field">
          <span>{t.setup.participants}</span>
          <div className="setup-bots">
            <div className="setup-bot-chip setup-anon-chip">
              <span className="anon-avatar" aria-hidden="true">?</span>
              <span>{t.common.playerNum(1)} {t.setup.youSuffix}</span>
            </div>
            {Array.from({ length: playerCount - 1 }, (_, i) => (
              <div key={i} className="setup-bot-chip setup-anon-chip">
                <span className="anon-avatar" aria-hidden="true">🤖</span>
                <span>{t.common.aiBotNum(i + 1)}</span>
              </div>
            ))}
          </div>
          <p className="muted setup-anon-note">
            {t.setup.anonNote}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-xl"
          style={{ width: '100%', marginTop: 14 }}
          onClick={() => {
            sound.unlock();
            sound.playLock();
            onStart(playerCount);
          }}
        >
          {t.setup.enterHouse}
        </button>
      </div>
    </div>
  );
};
