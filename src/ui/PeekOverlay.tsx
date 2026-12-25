import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import type { RoundResult } from '../engine/types';
import type { PublicPlayerView } from '../engine/view';
import { ASSETS, EmptyStreetArt, MonsterArt } from './art';

interface PeekOverlayProps {
  result: RoundResult;
  players: PublicPlayerView[];
  isGameOver: boolean;
  disableJumpscare: boolean;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  secondaryAction?: { label: string; onClick: () => void };
}

type PeekStage = 'waiting' | 'raising' | 'open' | 'closing' | 'closedAfter';

export const PeekOverlay: React.FC<PeekOverlayProps> = ({
  result,
  players,
  isGameOver,
  disableJumpscare,
  onContinue,
  continueLabel,
  continueDisabled = false,
  secondaryAction,
}) => {
  const [stage, setStage] = useState<PeekStage>('waiting');
  const [hasRevealed, setHasRevealed] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    clearTimers();
    setStage('waiting');
    setHasRevealed(false);
    sound.playPeekTension();
    return () => clearTimers();
  }, [result, clearTimers]);

  const closeBlindBack = useCallback(() => {
    clearTimers();
    sound.playBlindPullDown();
    setStage('closing');
    const tDone = window.setTimeout(() => {
      setStage('closedAfter');
    }, 760);
    timersRef.current.push(tDone);
  }, [clearTimers]);

  const handleBlindClick = useCallback(() => {
    sound.unlock();
    if (stage === 'open') {
      closeBlindBack();
      return;
    }
    if (stage === 'raising' || stage === 'closing') return;

    clearTimers();
    const isFirstReveal = !hasRevealed;
    sound.playBlindPullUp();
    setStage('raising');

    const tOpen = window.setTimeout(() => {
      setStage('open');
      setHasRevealed(true);
      if (isFirstReveal) {
        if (result.window === 'monster') {
          sound.playMonsterReveal();
        } else {
          sound.playEmptyRelief();
        }
      }
    }, 820);

    const tClose = window.setTimeout(() => {
      closeBlindBack();
    }, 3900);

    timersRef.current.push(tOpen, tClose);
  }, [stage, hasRevealed, result.window, clearTimers, closeBlindBack]);

  const blindRaised = stage === 'raising' || stage === 'open';
  const showOpenResult = stage === 'open';
  const canClickBlind = stage === 'waiting' || stage === 'open' || stage === 'closedAfter';

  const victimName = result.victim !== null ? players[result.victim]?.name ?? 'Hráč' : null;
  const kickerName = result.kicker !== null ? players[result.kicker]?.name ?? 'Hráč' : null;
  const barricadedNames = result.barricaded.map((id) => players[id]?.name).filter(Boolean);
  const eliminatedNames = result.eliminated.map((id) => players[id]?.name).filter(Boolean);

  const isMonster = result.window === 'monster';

  return (
    <div
      className={`peek-overlay ${
        showOpenResult && isMonster && !disableJumpscare ? 'peek-jumpscare' : ''
      }`}
    >
      <div className="peek-panel comic-box">
        <div className="peek-header">
          <span className="peek-night-tag">KONIEC NOCI {result.round}</span>
          <h2>
            {result.kind === 'kick'
              ? `${kickerName} vykopol ${victimName} von!`
              : result.kind === 'nobody'
                ? 'Všetci sa zabarikádovali!'
                : `${victimName} má najmenej bodov a ide k oknu...`}
          </h2>
          {barricadedNames.length > 0 && (
            <p className="peek-sub">
              Barikáda ochránila: <strong>{barricadedNames.join(', ')}</strong>
            </p>
          )}
        </div>

        <div
          role="button"
          tabIndex={canClickBlind ? 0 : -1}
          aria-label={
            stage === 'open'
              ? 'Zatiahnuť roletu nadol'
              : 'Klikni na roletu a vytiahni ju nahor'
          }
          className={`peek-viewport ${
            canClickBlind ? 'peek-viewport-interactive' : ''
          } ${showOpenResult ? 'peek-revealed' : 'peek-suspense'}`}
          onClick={handleBlindClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleBlindClick();
            }
          }}
        >
          <div className={`peek-result-art ${isMonster ? 'peek-monster' : 'peek-empty'}`}>
            {isMonster ? (
              <MonsterArt className="peek-svg" />
            ) : (
              <EmptyStreetArt className="peek-svg" />
            )}
            {showOpenResult && (
              <div className={`comic-shout ${isMonster ? 'shout-danger' : 'shout-safe'}`}>
                {isMonster ? 'PRÍŠERA!' : 'PRÁZDNA ULICA'}
              </div>
            )}
          </div>

          <div className={`peek-blind-curtain ${blindRaised ? 'peek-blind-up' : ''}`}>
            <img src={ASSETS.window} alt="Zatiahnutá roleta na okne" className="window-img" />
            <div className="rain-layer" />
            <div className="blind-bottom-bar" />
            {stage === 'waiting' && (
              <div className="blind-cord-wrap cord-ready peek-cord-wrap">
                <div className="blind-cord-line" />
                <div className="blind-cord-ring" />
                <span className="blind-pull-hint">Klikni na roletu a odhrň ju!</span>
              </div>
            )}
            {stage === 'closedAfter' && (
              <div className="peek-suspense-caption">
                Roleta sa zatiahla (klikni pre opätovné nahliadnutie)
              </div>
            )}
          </div>
        </div>

        {!hasRevealed && (
          <p className="peek-prompt-hint">
            {stage === 'raising'
              ? 'Roleta sa pomaly vyťahuje nahor...'
              : 'Klikni priamo na zatiahnutú roletu vyššie, aby si zistil, čo je za oknom.'}
          </p>
        )}

        {hasRevealed && (
          <div className="peek-summary">
            {result.kind === 'nobody' ? (
              <p>
                Nikto sa nepozrel von. Za oknom bolo:{' '}
                <strong className={isMonster ? 'txt-danger' : 'txt-safe'}>
                  {isMonster ? 'PRÍŠERA' : 'prázdno'}
                </strong>
                .
              </p>
            ) : isMonster ? (
              <p className="txt-danger">
                <strong>{victimName}</strong> stratil <strong>−{result.sanityLoss} Sanity</strong>!
              </p>
            ) : result.flashlightUsed ? (
              <p className="txt-safe">
                <strong>{victimName}</strong> zasvietil <strong>Baterkou</strong> do prázdnej tmy –{' '}
                <strong>0 straty Sanity!</strong>
              </p>
            ) : (
              <p>
                Tma a dážď nahlodali nervy. <strong>{victimName}</strong> stratil{' '}
                <strong>−{result.sanityLoss} Sanity</strong>.
              </p>
            )}

            {eliminatedNames.length > 0 && (
              <div className="peek-elim-banner">
                ☠ {eliminatedNames.join(', ')} prišiel o rozum a definitívne vypadáva!
              </div>
            )}

            <p className="peek-reset-note">
              Vyložené karty a predmety zanikajú. Karty v ruke si prenášaš do ďalšej noci.
            </p>

            <div className="btn-group" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={continueDisabled}
                onClick={() => {
                  clearTimers();
                  onContinue();
                }}
              >
                {continueLabel ??
                  (isGameOver ? 'Zobraziť víťaza' : `Pokračovať na Noc ${result.round + 1}`)}
              </button>
              {secondaryAction && (
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => {
                    clearTimers();
                    secondaryAction.onClick();
                  }}
                >
                  {secondaryAction.label}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
