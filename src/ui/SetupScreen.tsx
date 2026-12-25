import React, { useState } from 'react';
import { sound } from '../audio/sound';
import { BOT_PRESETS } from '../engine/engine';
import { ASSETS, PortraitIcon } from './art';

interface SetupScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onStart: (playerCount: number, humanName: string) => void;
  onBack: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  muted,
  onToggleMute,
  onStart,
  onBack,
}) => {
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [humanName, setHumanName] = useState<string>('Detektív');

  const bots = BOT_PRESETS.slice(0, playerCount - 1);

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

        <label className="setup-field">
          <span>Tvoje meno</span>
          <input
            type="text"
            maxLength={22}
            value={humanName}
            onChange={(e) => setHumanName(e.target.value)}
            placeholder="Detektív"
          />
        </label>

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
          <span>Tvoji súperi (AI)</span>
          <div className="setup-bots">
            {bots.map((b) => (
              <div key={b.name} className="setup-bot-chip">
                <PortraitIcon id={b.portrait} alive={true} size={40} />
                <span>{b.name}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-xl"
          style={{ width: '100%', marginTop: 14 }}
          onClick={() => {
            sound.unlock();
            sound.playLock();
            onStart(playerCount, humanName);
          }}
        >
          Vstúpiť do domu (Noc 1)
        </button>
      </div>
    </div>
  );
};
