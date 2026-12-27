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

type PeekStage = 'waiting' | 'raising' | 'revealFlash' | 'summary';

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
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    clearTimers();
    setStage('waiting');
    sound.playPeekTension();
    return () => clearTimers();
  }, [result.round, result.kind, clearTimers]);

  const jumpToSummary = useCallback(() => {
    clearTimers();
    setStage('summary');
  }, [clearTimers]);

  const handleRevealTrigger = useCallback(() => {
    sound.unlock();
    if (stage === 'revealFlash') {
      jumpToSummary();
      return;
    }
    if (stage !== 'waiting') return;

    clearTimers();
    sound.playBlindPullUp();
    setStage('raising');

    const tFlash = window.setTimeout(() => {
      setStage('revealFlash');
      if (result.window === 'monster') {
        sound.playMonsterReveal();
      } else {
        sound.playEmptyRelief();
      }
    }, 780);

    const tSummary = window.setTimeout(() => {
      setStage('summary');
    }, 1980);

    timersRef.current.push(tFlash, tSummary);
  }, [stage, result.window, clearTimers, jumpToSummary]);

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

  const headlineText =
    result.kind === 'kick'
      ? `${kickerName} vykopol ${primaryVictimName} von!`
      : isTie
        ? `Remíza (${result.triggeringScore} b.)! ${victimNames.join(', ')} idú k oknu...`
        : `${primaryVictimName} má najmenej bodov${
            result.triggeringScore !== null ? ` (${result.triggeringScore} b.)` : ''
          } a ide k oknu...`;

  const nightTag =
    result.kind === 'kick'
      ? `VYKOPNUTIE • NOC ${result.round}`
      : `KONIEC NOCI ${result.round}`;

  const penaltyBadge = isMonster ? `−${result.sanityLoss} Sanity` : `−${result.sanityLoss} Sanity`;

  if (stage !== 'summary') {
    const blindRaised = stage === 'raising' || stage === 'revealFlash';
    const showFlashShout = stage === 'revealFlash';
    const canInteract = stage === 'waiting' || stage === 'revealFlash';

    return (
      <div
        className={`peek-overlay peek-overlay-fs ${
          showFlashShout && isMonster && !disableJumpscare ? 'peek-jumpscare' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={nightTag}
      >
        <div
          role={canInteract ? 'button' : undefined}
          tabIndex={canInteract ? 0 : -1}
          aria-label={
            stage === 'revealFlash'
              ? 'Pokračovať na súhrn noci'
              : 'Klikni na roletu a odhrň ju'
          }
          className={`peek-fs-stage ${canInteract ? 'peek-fs-interactive' : ''}`}
          onClick={canInteract ? handleRevealTrigger : undefined}
          onKeyDown={(e) => {
            if (!canInteract) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleRevealTrigger();
            }
          }}
        >
          {/* Full-bleed revealed window card behind the blind */}
          <div className={`peek-fs-art ${isMonster ? 'peek-monster' : 'peek-empty'}`}>
            {isMonster ? (
              <MonsterArt className="peek-svg" />
            ) : (
              <EmptyStreetArt className="peek-svg" />
            )}
          </div>

          {/* Top suspense banner */}
          <div className="peek-fs-topbar">
            <span className="peek-night-tag">{nightTag}</span>
            <h2>{headlineText}</h2>
            {barricadedNames.length > 0 && (
              <span className="peek-shield-pill">
                🛡 Barikáda ochránila: <strong>{barricadedNames.join(', ')}</strong>
              </span>
            )}
          </div>

          {/* Bold full-screen reveal shout */}
          {showFlashShout && (
            <div className={`peek-fs-shout ${isMonster ? 'shout-danger' : 'shout-safe'}`}>
              <div className="peek-fs-shout-title">
                {isMonster ? 'PRÍŠERA!' : 'PRÁZDNA ULICA'}
              </div>
              <div className="peek-fs-shout-sub">{penaltyBadge}</div>
              <span className="peek-fs-skip-hint">Klikni pre súhrn</span>
            </div>
          )}

          {/* Full-screen roller blind curtain */}
          <div className={`peek-fs-curtain ${blindRaised ? 'peek-fs-curtain-up' : ''}`}>
            <img src={ASSETS.window} alt="Zatiahnutá roleta na okne" className="peek-fs-blind-img" />
            <div className="rain-layer" />
            <div className="blind-bottom-bar peek-fs-bottom-bar" />
            {stage === 'waiting' && (
              <div className="blind-cord-wrap cord-ready peek-fs-cord-wrap">
                <div className="blind-cord-line peek-fs-cord-line" />
                <div className="blind-cord-ring peek-fs-cord-ring" />
                <span className="blind-pull-hint peek-fs-pull-hint">Odhrnúť roletu</span>
              </div>
            )}
          </div>

          {/* Bottom CTA */}
          {stage === 'waiting' && (
            <div className="peek-fs-bottom-cta">
              <button
                type="button"
                className="btn btn-primary btn-xl peek-fs-reveal-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRevealTrigger();
                }}
              >
                Odhrnúť roletu
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`peek-overlay peek-overlay-summary ${isMonster ? 'peek-summary-monster' : 'peek-summary-empty'}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Súhrn Noci ${result.round}`}
    >
      {/* Dimmed full-bleed atmospheric backdrop */}
      <div className="peek-fs-backdrop" aria-hidden="true">
        {isMonster ? (
          <MonsterArt className="peek-svg" />
        ) : (
          <EmptyStreetArt className="peek-svg" />
        )}
        <div className={`peek-fs-vignette ${isMonster ? 'vignette-monster' : 'vignette-empty'}`} />
      </div>

      <div className="peek-fs-summary-shell">
        {/* Left column: Hero revealed window card */}
        <div className={`peek-reveal-card ${isMonster ? 'reveal-card-monster' : 'reveal-card-empty'}`}>
          <div className="peek-reveal-card-top">
            <span className="peek-card-pill">KARTA OKNA • NOC {result.round}</span>
          </div>
          {isMonster ? (
            <MonsterArt className="peek-reveal-card-art" />
          ) : (
            <EmptyStreetArt className="peek-reveal-card-art" />
          )}
          <div className="peek-reveal-card-bottom">
            <div className={`peek-reveal-card-badge ${isMonster ? 'shout-danger' : 'shout-safe'}`}>
              {isMonster ? 'PRÍŠERA!' : 'PRÁZDNA ULICA'}
            </div>
            <span className="peek-card-penalty">{penaltyBadge}</span>
          </div>
        </div>

        {/* Right column: Outcome, Scoreboard & Continue action */}
        <div className="peek-details-col comic-box">
          <div className="peek-details-header">
            <span className="peek-night-tag">{nightTag}</span>
            <h2>{headlineText}</h2>
          </div>

          <div className="peek-status-pills">
            {victimNames.length > 0 && (
              <span className="peek-pill peek-pill-target">
                {result.kind === 'kick' ? 'Vykopnutý:' : isTie ? 'Remíza pri okne:' : 'Pri okne:'}{' '}
                <strong>{victimNames.join(', ')}</strong>
              </span>
            )}
            {barricadedNames.length > 0 && (
              <span className="peek-pill peek-pill-safe">
                🛡 Barikáda ochránila: <strong>{barricadedNames.join(', ')}</strong>
              </span>
            )}
            {flashlightPlayers.length > 0 && (
              <span className="peek-pill peek-pill-safe">
                🔦 Baterka ochránila:{' '}
                <strong>{flashlightPlayers.map((p) => p.name).join(', ')}</strong>
              </span>
            )}
          </div>

          <div className="peek-outcome-headline">
            {isTie ? (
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

          <div className="peek-action-bar btn-group">
            <button
              type="button"
              className="btn btn-primary btn-lg peek-continue-btn"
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
      </div>
    </div>
  );
};
