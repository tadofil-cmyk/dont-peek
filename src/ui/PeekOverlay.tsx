import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import type { RoundPlayerSummary, RoundResult } from '../engine/types';
import type { PublicPlayerView } from '../engine/view';
import { ASSETS, EmptyStreetArt, MonsterArt, PortraitIcon } from './art';

interface PeekOverlayProps {
  result: RoundResult;
  players: PublicPlayerView[];
  viewerId: number;
  maxSanity: number;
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
  viewerId,
  maxSanity,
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
  }, [result.round, result.kind, clearTimers]);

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

  const victimIds = useMemo(
    () =>
      result.victims.length > 0
        ? result.victims
        : result.victim !== null
          ? [result.victim]
          : [],
    [result.victims, result.victim],
  );
  const victimNames = victimIds.map((id) => players[id]?.name ?? 'Hráč');
  const primaryVictimName = victimNames[0] ?? 'Hráč';
  const isTie = result.kind === 'peek' && victimIds.length > 1;
  const kickerName = result.kicker !== null ? players[result.kicker]?.name ?? 'Hráč' : null;
  const barricadedNames = result.barricaded.map((id) => players[id]?.name).filter(Boolean);
  const eliminatedNames = result.eliminated.map((id) => players[id]?.name).filter(Boolean);

  const sortedSummaries = useMemo<RoundPlayerSummary[]>(() => {
    const list =
      result.playerSummaries && result.playerSummaries.length > 0
        ? result.playerSummaries
        : players.map((p) => ({
            playerId: p.id,
            name: p.name,
            wasAlive: p.alive || result.eliminated.includes(p.id),
            score: 0,
            sanityBefore: p.sanity,
            sanityAfter: p.sanity,
            damage: victimIds.includes(p.id) ? result.sanityLoss : 0,
            isVictim: victimIds.includes(p.id),
            barricaded: result.barricaded.includes(p.id),
            flashlightUsed: result.flashlightUsers?.includes(p.id) ?? false,
            eliminated: result.eliminated.includes(p.id),
          }));

    return [...list].sort((a, b) => {
      if (a.wasAlive !== b.wasAlive) return a.wasAlive ? -1 : 1;
      if (a.score !== b.score) return a.score - b.score;
      return a.playerId - b.playerId;
    });
  }, [result, players, victimIds]);

  const damagedPlayers = sortedSummaries.filter((ps) => ps.damage > 0);
  const flashlightPlayers = sortedSummaries.filter((ps) => ps.flashlightUsed);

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
              ? `${kickerName} vykopol ${primaryVictimName} von!`
              : result.kind === 'nobody'
                ? 'Všetci sa zabarikádovali!'
                : isTie
                  ? `Remíza (${result.triggeringScore} b.)! ${victimNames.join(', ')} idú k oknu...`
                  : `${primaryVictimName} má najmenej bodov${
                      result.triggeringScore !== null ? ` (${result.triggeringScore} b.)` : ''
                    } a ide k oknu...`}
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
          className={`peek-viewport ${hasRevealed ? 'peek-viewport-compact' : ''} ${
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
          <div className="peek-reveal-cta">
            <p className="peek-prompt-hint">
              {stage === 'raising'
                ? 'Roleta sa pomaly vyťahuje nahor...'
                : 'Klikni na roletu vyššie (alebo na tlačidlo nižšie) pre odhalenie výsledkov kola.'}
            </p>
            {stage === 'waiting' && (
              <button type="button" className="btn btn-primary" onClick={handleBlindClick}>
                👁 Odhrnúť roletu
              </button>
            )}
          </div>
        )}

        {hasRevealed && (
          <div className="peek-summary">
            <div className="peek-outcome-headline">
              {result.kind === 'nobody' ? (
                <p>
                  Nikto sa nepozrel von. Za oknom bolo:{' '}
                  <strong className={isMonster ? 'txt-danger' : 'txt-safe'}>
                    {isMonster ? 'PRÍŠERA' : 'prázdno'}
                  </strong>
                  .
                </p>
              ) : isTie ? (
                isMonster ? (
                  <p className="txt-danger">
                    <strong>Remíza na najnižšom skóre ({result.triggeringScore} b.)!</strong>{' '}
                    <strong>{victimNames.join(', ')}</strong> uvideli PRÍŠERU — každý stratil plných{' '}
                    <strong>−{result.sanityLoss} Sanity</strong>!
                  </p>
                ) : damagedPlayers.length > 0 && flashlightPlayers.length > 0 ? (
                  <p>
                    <strong>Remíza ({result.triggeringScore} b.):</strong>{' '}
                    <strong className="txt-danger">
                      {damagedPlayers.map((p) => p.name).join(', ')}
                    </strong>{' '}
                    stratili <strong className="txt-danger">−{result.sanityLoss} Sanity</strong>;{' '}
                    <strong className="txt-safe">
                      {flashlightPlayers.map((p) => p.name).join(', ')}
                    </strong>{' '}
                    zachránila <strong>Baterka (0)</strong>.
                  </p>
                ) : damagedPlayers.length > 0 ? (
                  <p>
                    <strong>Remíza ({result.triggeringScore} b.):</strong> Tma a dážď nahlodali nervy.{' '}
                    <strong className="txt-danger">
                      {damagedPlayers.map((p) => p.name).join(', ')}
                    </strong>{' '}
                    — každý stratil <strong className="txt-danger">−{result.sanityLoss} Sanity</strong>.
                  </p>
                ) : (
                  <p className="txt-safe">
                    <strong>Remíza ({result.triggeringScore} b.):</strong> Všetkých zachránila{' '}
                    <strong>Baterka</strong> – <strong>0 straty Sanity!</strong>
                  </p>
                )
              ) : isMonster ? (
                <p className="txt-danger">
                  <strong>{primaryVictimName}</strong> stratil{' '}
                  <strong>−{result.sanityLoss} Sanity</strong>!
                </p>
              ) : result.flashlightUsed ? (
                <p className="txt-safe">
                  <strong>{primaryVictimName}</strong> zasvietil <strong>Baterkou</strong> do prázdnej
                  tmy – <strong>0 straty Sanity!</strong>
                </p>
              ) : (
                <p>
                  Tma a dážď nahlodali nervy. <strong>{primaryVictimName}</strong> stratil{' '}
                  <strong>−{result.sanityLoss} Sanity</strong>.
                </p>
              )}
            </div>

            <div className="peek-scoreboard" aria-label="Súhrn bodov a poškodenia kola">
              <div className="peek-scoreboard-title">
                SÚHRN NOCI {result.round} – BODY A POŠKODENIE
              </div>
              <div className="peek-score-head">
                <span>Hráč</span>
                <span className="col-num">Body</span>
                <span className="col-dmg">Poškodenie</span>
                <span className="col-san">Sanity</span>
              </div>
              <div className="peek-score-rows">
                {sortedSummaries.map((entry) => {
                  const player = players[entry.playerId];
                  const isMe = entry.playerId === viewerId;
                  const rowClass = !entry.wasAlive
                    ? 'score-row-dead'
                    : entry.damage > 0
                      ? 'score-row-damaged'
                      : entry.barricaded || entry.flashlightUsed
                        ? 'score-row-protected'
                        : '';

                  return (
                    <div key={entry.playerId} className={`peek-score-row ${rowClass}`}>
                      <div className="score-player-cell">
                        {player && (
                          <PortraitIcon
                            id={player.portrait}
                            alive={entry.wasAlive && !entry.eliminated}
                            size={24}
                          />
                        )}
                        <span className="score-player-name">
                          {entry.name}
                          {isMe ? ' (ty)' : ''}
                        </span>
                        {entry.isVictim && isTie && (
                          <span className="score-tag score-tag-tie">REMÍZA</span>
                        )}
                        {entry.isVictim && !isTie && (
                          <span className="score-tag score-tag-victim">
                            {result.kind === 'kick' ? 'VYKOPNUTÝ' : 'OKNO'}
                          </span>
                        )}
                        {entry.barricaded && (
                          <span className="score-tag score-tag-safe">BARIKÁDA</span>
                        )}
                        {entry.flashlightUsed && (
                          <span className="score-tag score-tag-safe">BATERKA</span>
                        )}
                      </div>

                      <div className="col-num score-pts">
                        {entry.wasAlive ? <strong>{entry.score} b.</strong> : <span className="muted">—</span>}
                      </div>

                      <div className="col-dmg">
                        {!entry.wasAlive ? (
                          <span className="muted">Vyradený skôr</span>
                        ) : entry.damage > 0 ? (
                          <span className="txt-danger score-dmg-val">
                            −{entry.damage} Sanity{entry.eliminated ? ' ☠' : ''}
                          </span>
                        ) : entry.flashlightUsed ? (
                          <span className="txt-safe">0 (Baterka)</span>
                        ) : entry.barricaded ? (
                          <span className="txt-safe">0 (Barikáda)</span>
                        ) : (
                          <span className="muted">Bez straty</span>
                        )}
                      </div>

                      <div className="col-san">
                        {!entry.wasAlive ? (
                          <span className="muted">0 / {maxSanity}</span>
                        ) : entry.damage > 0 ? (
                          <span>
                            {entry.sanityBefore} →{' '}
                            <strong className={entry.sanityAfter === 0 ? 'txt-danger' : ''}>
                              {entry.sanityAfter}
                            </strong>
                          </span>
                        ) : (
                          <span>
                            {entry.sanityAfter} / {maxSanity}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {eliminatedNames.length > 0 && (
              <div className="peek-elim-banner">
                ☠ {eliminatedNames.join(', ')}{' '}
                {eliminatedNames.length === 1
                  ? 'prišiel o rozum a definitívne vypadáva!'
                  : 'prišli o rozum a definitívne vypadávajú!'}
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
