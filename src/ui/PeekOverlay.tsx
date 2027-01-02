import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../audio/sound';
import type { RoundPlayerSummary, RoundResult } from '../engine/types';
import type { PublicPlayerView } from '../engine/view';
import { useLanguage } from '../i18n';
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
  const { t, formatRole } = useLanguage();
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

  const getPlayerLabel = (id: number) => {
    const p = players[id];
    return p ? formatRole(p.portrait) : t.common.playerFallback;
  };

  const victimIds = useMemo(
    () =>
      result.victims.length > 0
        ? result.victims
        : result.victim !== null
          ? [result.victim]
          : [],
    [result.victims, result.victim],
  );
  const victimNames = victimIds.map(getPlayerLabel);
  const primaryVictimName = victimNames[0] ?? t.common.playerFallback;
  const isTie = result.kind === 'peek' && victimIds.length > 1;
  const kickerName = result.kicker !== null ? getPlayerLabel(result.kicker) : null;
  const barricadedNames = result.barricaded.map(getPlayerLabel).filter(Boolean);
  const eliminatedNames = result.eliminated.map(getPlayerLabel).filter(Boolean);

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
      ? t.peek.headlineKick(kickerName ?? t.common.playerFallback, primaryVictimName)
      : isTie
        ? t.peek.headlineTie(result.triggeringScore, victimNames.join(', '))
        : t.peek.headlineSingle(primaryVictimName, result.triggeringScore);

  const nightTag =
    result.kind === 'kick'
      ? t.peek.kickTag(result.round)
      : t.peek.nightEndTag(result.round);

  const penaltyBadge = t.peek.penaltySanity(result.sanityLoss);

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
            stage === 'revealFlash' ? t.peek.ariaSummary : t.peek.ariaReveal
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
              <MonsterArt className="peek-svg" alt={t.game.monsterAlt} />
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
                🛡 {t.peek.barricadeSaved(barricadedNames.join(', '))}
              </span>
            )}
          </div>

          {/* Bold full-screen reveal shout */}
          {showFlashShout && (
            <div className={`peek-fs-shout ${isMonster ? 'shout-danger' : 'shout-safe'}`}>
              <div className="peek-fs-shout-title">
                {isMonster ? t.peek.monsterTitle : t.peek.emptyTitle}
              </div>
              <div className="peek-fs-shout-sub">{penaltyBadge}</div>
              <span className="peek-fs-skip-hint">{t.peek.clickForSummary}</span>
            </div>
          )}

          {/* Full-screen roller blind curtain */}
          <div className={`peek-fs-curtain ${blindRaised ? 'peek-fs-curtain-up' : ''}`}>
            <img src={ASSETS.window} alt={t.peek.blindAlt} className="peek-fs-blind-img" />
            <div className="rain-layer" />
            <div className="blind-bottom-bar peek-fs-bottom-bar" />
            {stage === 'waiting' && (
              <div className="blind-cord-wrap cord-ready peek-fs-cord-wrap">
                <div className="blind-cord-line peek-fs-cord-line" />
                <div className="blind-cord-ring peek-fs-cord-ring" />
                <span className="blind-pull-hint peek-fs-pull-hint">{t.peek.pullBlind}</span>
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
                {t.peek.pullBlind}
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
      aria-label={t.peek.summaryTitle(result.round)}
    >
      {/* Dimmed full-bleed atmospheric backdrop */}
      <div className="peek-fs-backdrop" aria-hidden="true">
        {isMonster ? (
          <MonsterArt className="peek-svg" alt={t.game.monsterAlt} />
        ) : (
          <EmptyStreetArt className="peek-svg" />
        )}
        <div className={`peek-fs-vignette ${isMonster ? 'vignette-monster' : 'vignette-empty'}`} />
      </div>

      <div className="peek-fs-summary-shell">
        {/* Left column: Hero revealed window card */}
        <div className={`peek-reveal-card ${isMonster ? 'reveal-card-monster' : 'reveal-card-empty'}`}>
          <div className="peek-reveal-card-top">
            <span className="peek-card-pill">{t.peek.windowCardTag(result.round)}</span>
          </div>
          {isMonster ? (
            <MonsterArt className="peek-reveal-card-art" alt={t.game.monsterAlt} />
          ) : (
            <EmptyStreetArt className="peek-reveal-card-art" />
          )}
          <div className="peek-reveal-card-bottom">
            <div className={`peek-reveal-card-badge ${isMonster ? 'shout-danger' : 'shout-safe'}`}>
              {isMonster ? t.peek.monsterTitle : t.peek.emptyTitle}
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
                {result.kind === 'kick'
                  ? t.peek.kickedLabel
                  : isTie
                    ? t.peek.tieAtWindowLabel
                    : t.peek.atWindowLabel}{' '}
                <strong>{victimNames.join(', ')}</strong>
              </span>
            )}
            {barricadedNames.length > 0 && (
              <span className="peek-pill peek-pill-safe">
                🛡 {t.peek.barricadeSaved(barricadedNames.join(', '))}
              </span>
            )}
            {flashlightPlayers.length > 0 && (
              <span className="peek-pill peek-pill-safe">
                🔦 {t.peek.flashlightSaved(flashlightPlayers.map((p) => getPlayerLabel(p.playerId)).join(', '))}
              </span>
            )}
          </div>

          <div className="peek-outcome-headline">
            {isTie ? (
              isMonster ? (
                <p className="txt-danger">
                  {t.peek.outcomeTieMonster(result.triggeringScore, victimNames.join(', '), result.sanityLoss)}
                </p>
              ) : damagedPlayers.length > 0 && flashlightPlayers.length > 0 ? (
                <p>
                  {t.peek.outcomeTieMixed(
                    result.triggeringScore,
                    damagedPlayers.map((p) => getPlayerLabel(p.playerId)).join(', '),
                    result.sanityLoss,
                    flashlightPlayers.map((p) => getPlayerLabel(p.playerId)).join(', '),
                  )}
                </p>
              ) : damagedPlayers.length > 0 ? (
                <p>
                  {t.peek.outcomeTieEmpty(
                    result.triggeringScore,
                    damagedPlayers.map((p) => getPlayerLabel(p.playerId)).join(', '),
                    result.sanityLoss,
                  )}
                </p>
              ) : (
                <p className="txt-safe">{t.peek.outcomeTieAllSaved(result.triggeringScore)}</p>
              )
            ) : isMonster ? (
              <p className="txt-danger">
                {t.peek.outcomeSingleMonster(primaryVictimName, result.sanityLoss)}
              </p>
            ) : result.flashlightUsed ? (
              <p className="txt-safe">{t.peek.outcomeSingleSaved(primaryVictimName)}</p>
            ) : (
              <p>{t.peek.outcomeSingleEmpty(primaryVictimName, result.sanityLoss)}</p>
            )}
          </div>

          <div className="peek-scoreboard" aria-label={t.peek.summaryTitle(result.round)}>
            <div className="peek-scoreboard-title">
              {t.peek.summaryTitle(result.round)}
            </div>
            <div className="peek-score-head">
              <span>{t.peek.colPlayer}</span>
              <span className="col-num">{t.peek.colPoints}</span>
              <span className="col-dmg">{t.peek.colDamage}</span>
              <span className="col-san">{t.peek.colSanity}</span>
            </div>
            <div className="peek-score-rows">
              {sortedSummaries.map((entry) => {
                const player = players[entry.playerId];
                const isMe = entry.playerId === viewerId;
                const displayName = getPlayerLabel(entry.playerId);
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
                        {displayName}
                        {isMe ? ` (${t.common.you})` : ''}
                      </span>
                      {entry.isVictim && isTie && (
                        <span className="score-tag score-tag-tie">{t.peek.tagTie}</span>
                      )}
                      {entry.isVictim && !isTie && (
                        <span className="score-tag score-tag-victim">
                          {result.kind === 'kick' ? t.peek.tagKicked : t.peek.tagWindow}
                        </span>
                      )}
                      {entry.barricaded && (
                        <span className="score-tag score-tag-safe">{t.peek.tagBarricade}</span>
                      )}
                      {entry.flashlightUsed && (
                        <span className="score-tag score-tag-safe">{t.peek.tagFlashlight}</span>
                      )}
                    </div>

                    <div className="col-num score-pts">
                      {entry.wasAlive ? (
                        <strong>{entry.score} {t.common.pointsShort}</strong>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </div>

                    <div className="col-dmg">
                      {!entry.wasAlive ? (
                        <span className="muted">{t.peek.eliminatedEarlier}</span>
                      ) : entry.damage > 0 ? (
                        <span className="txt-danger score-dmg-val">
                          {t.peek.dmgValue(entry.damage)}{entry.eliminated ? ' ☠' : ''}
                        </span>
                      ) : entry.flashlightUsed ? (
                        <span className="txt-safe">{t.peek.dmgFlashlight}</span>
                      ) : entry.barricaded ? (
                        <span className="txt-safe">{t.peek.dmgBarricade}</span>
                      ) : (
                        <span className="muted">{t.peek.dmgNone}</span>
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
              {eliminatedNames.length === 1
                ? t.peek.elimOne(eliminatedNames.join(', '))
                : t.peek.elimMany(eliminatedNames.join(', '))}
            </div>
          )}

          <p className="peek-reset-note">
            {t.peek.resetNote}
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
                (isGameOver ? t.peek.showWinner : t.peek.continueNight(result.round + 1))}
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
