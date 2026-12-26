import React, { useState } from 'react';
import { sound } from '../audio/sound';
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
  const [playerCount, setPlayerCount] = useState<number>(4);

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
      <div className="setup-panel comic-box">
        <div className="modal-header">
          <h2>PRÍPRAVA NOCI</h2>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              sound.playClick();
              onBack();
            }}
          >
            ← Späť
          </button>
        </div>

        <div className="setup-field">
          <span>Počet hráčov v dome</span>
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
                {n} hráči {n === 4 ? '(odporúčané)' : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="setup-field">
          <span>Účastníci noci</span>
          <div className="setup-bots">
            <div className="setup-bot-chip setup-anon-chip">
              <span className="anon-avatar" aria-hidden="true">?</span>
              <span>Hráč 1 (Ty)</span>
            </div>
            {Array.from({ length: playerCount - 1 }, (_, i) => (
              <div key={i} className="setup-bot-chip setup-anon-chip">
                <span className="anon-avatar" aria-hidden="true">🤖</span>
                <span>AI Bot {i + 1}</span>
              </div>
            ))}
          </div>
          <p className="muted setup-anon-note">
            Postavy sa pridelia náhodne a tajne až pri štarte hry.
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
          Vstúpiť do domu (Noc 1)
        </button>
      </div>
    </div>
  );
};
