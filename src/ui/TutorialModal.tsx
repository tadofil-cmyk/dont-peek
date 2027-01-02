import React, { useEffect, useState } from 'react';
import { sound } from '../audio/sound';
import { ALL_ITEMS, SPECIAL_POINTS } from '../engine/cards';
import type { Card, DoorKnowledge } from '../engine/types';
import { useLanguage } from '../i18n';
import { CandleIcon, CardBackArt, DoorIcon, MonsterThumb } from './art';
import { CardView } from './CardView';
import { ItemBadge } from './ItemBadge';

interface TutorialModalProps {
  onClose: () => void;
  onStartGame?: () => void;
}

const DEMO_CARDS: Record<string, Card> = {
  blue3: { id: 'tut-b3', kind: 'number', color: 'blue', value: 3 },
  blue4: { id: 'tut-b4', kind: 'number', color: 'blue', value: 4 },
  blue1: { id: 'tut-b1', kind: 'number', color: 'blue', value: 1 },
  uni: { id: 'tut-uni', kind: 'universal' },
  spy: { id: 'tut-spy', kind: 'spy' },
  steal: { id: 'tut-steal', kind: 'steal' },
  rot: { id: 'tut-rot', kind: 'rotation' },
};

export const TutorialModal: React.FC<TutorialModalProps> = ({ onClose, onStartGame }) => {
  const { t } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);
  const [previewDoor, setPreviewDoor] = useState<DoorKnowledge>('locked');
  const [previewBlindOpen, setPreviewBlindOpen] = useState(false);

  const steps = t.tutorial.steps;
  const step = steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && stepIndex < steps.length - 1) {
        sound.playClick();
        setStepIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        sound.playClick();
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepIndex, steps.length, onClose]);

  const goTo = (idx: number) => {
    sound.playClick();
    setStepIndex(idx);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.tutorial.aria}
    >
      <div className="modal-box comic-box modal-wide tutorial-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header tutorial-header">
          <div className="tutorial-title-wrap">
            <span className="tutorial-step-tag">{step.tag}</span>
            <h2>{step.title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label={t.tutorial.closeAria}
          >
            ✕
          </button>
        </div>

        <div className="tutorial-progress" role="tablist" aria-label={t.tutorial.stepsAria}>
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === stepIndex}
              className={`tutorial-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'visited' : ''}`}
              onClick={() => goTo(idx)}
              title={s.title}
            >
              <span>{idx + 1}</span>
            </button>
          ))}
        </div>

        <p className="tutorial-summary">{step.summary}</p>

        <div className="tutorial-stage">
          {step.id === 'night-peek' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-visual-row">
                  <div className="tut-deck-mini">
                    <CardBackArt className="tut-deck-svg" />
                    <span className="tut-deck-zero">0</span>
                  </div>
                  <div className="tut-vs-arrow">→</div>
                  <button
                    type="button"
                    className={`tut-blind-demo ${previewBlindOpen ? 'open' : ''}`}
                    onClick={() => {
                      sound.playClick();
                      setPreviewBlindOpen((v) => !v);
                    }}
                    title={t.tutorial.clickPeekTitle}
                  >
                    {previewBlindOpen ? (
                      <div className="tut-blind-revealed">
                        <MonsterThumb size={36} alt={t.game.monsterThumbAlt} />
                        <span>{t.tutorial.blindRevealed}</span>
                      </div>
                    ) : (
                      <div className="tut-blind-closed">
                        <span>{t.tutorial.blindClosedTop}</span>
                        <strong>{t.tutorial.blindClosedBot}</strong>
                      </div>
                    )}
                  </button>
                </div>
                {step.bullets && (
                  <ul className="tut-bullets">
                    {step.bullets.map((b, i) => (
                      <li key={i}>
                        <strong>{b.bold}</strong> {b.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step.id === 'hand-limit' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-hand-demo">
                  <div className="tut-meter-group">
                    <span className="tut-pill">{t.tutorial.actionsPill}</span>
                    <span className="tut-pill tut-pill-warn">{t.tutorial.handPill}</span>
                  </div>
                  <div className="tut-cards-row">
                    <CardView card={DEMO_CARDS.blue3} compact disabled />
                    <CardView card={DEMO_CARDS.blue4} compact disabled />
                    <CardView card={DEMO_CARDS.uni} compact disabled />
                    <CardView card={DEMO_CARDS.spy} compact disabled />
                    <CardView card={DEMO_CARDS.blue1} compact selected badge={t.tutorial.discardBadge} />
                  </div>
                </div>
                {step.bullets && (
                  <ul className="tut-bullets">
                    {step.bullets.map((b, i) => (
                      <li key={i}>
                        <strong>{b.bold}</strong> {b.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step.id === 'key-lock' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-door-demo">
                  <button
                    type="button"
                    className={`tut-door-toggle door-${previewDoor}`}
                    onClick={() => {
                      sound.playLock();
                      setPreviewDoor((d) => (d === 'locked' ? 'unlocked' : 'locked'));
                    }}
                  >
                    <DoorIcon state={previewDoor} size={38} />
                    <div>
                      <div className="tut-door-title">
                        {previewDoor === 'locked' ? t.tutorial.doorLocked : t.tutorial.doorUnlocked}
                      </div>
                      <small>{t.tutorial.doorClickHint}</small>
                    </div>
                  </button>
                  <div className="tut-item-pair">
                    <ItemBadge type="key" size="sm" />
                    <span>+</span>
                    <ItemBadge type="boot" size="sm" />
                  </div>
                </div>
                {step.bullets && (
                  <ul className="tut-bullets">
                    {step.bullets.map((b, i) => (
                      <li key={i}>
                        <strong>{b.bold}</strong> {b.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step.id === 'crafting' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-craft-formula">
                  <div className="tut-cards-row">
                    <CardView card={DEMO_CARDS.blue3} compact disabled />
                    <CardView card={DEMO_CARDS.blue4} compact disabled />
                    <CardView card={DEMO_CARDS.blue1} compact disabled />
                    <CardView card={DEMO_CARDS.uni} compact highlight badge={t.tutorial.jokerBadge} />
                  </div>
                  <span className="tut-vs-arrow">→</span>
                  <ItemBadge type="flashlight" />
                </div>
                <div className="tut-items-mini-grid">
                  {ALL_ITEMS.map((itemType) => {
                    const info = t.items[itemType];
                    return (
                      <div key={itemType} className="tut-item-line">
                        <ItemBadge type={itemType} size="sm" />
                        <div>
                          <strong>{info.name}</strong>{' '}
                          <span className="tut-recipe">({info.recipe})</span>
                          <div className="tut-item-desc">{info.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {step.note && <p className="tut-note">{step.note}</p>}
              </div>
            </div>
          )}

          {step.id === 'spy-steal' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-specials-grid">
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.steal} compact disabled />
                    <div>
                      <strong>
                        {t.specials.steal.name} ({SPECIAL_POINTS.steal} {t.common.pointsShort})
                      </strong>
                      <p>{t.specials.steal.desc}</p>
                    </div>
                  </div>
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.spy} compact disabled />
                    <div>
                      <strong>
                        {t.specials.spy.name} ({SPECIAL_POINTS.spy} {t.common.pointsShort}) — 2×
                      </strong>
                      <p>{t.specials.spy.desc}</p>
                    </div>
                  </div>
                  <div className="tut-special-card">
                    <CardView card={DEMO_CARDS.rot} compact disabled />
                    <div>
                      <strong>
                        {t.specials.rotation.name} ({SPECIAL_POINTS.rotation} {t.common.pointsShort})
                      </strong>
                      <p>{t.specials.rotation.desc}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step.id === 'tie-break' && (
            <div className="tut-split">
              <div className="tut-card-box">
                <div className="tut-tie-board">
                  <div className="tut-tie-row tut-tie-hit">
                    <span>{t.tutorial.tieRowA}</span>
                    <span>{t.tutorial.tieTablePts(4)}</span>
                    <span className="txt-danger">
                      <CandleIcon lit={false} size={12} /> {t.tutorial.tieFullHit}
                    </span>
                  </div>
                  <div className="tut-tie-row tut-tie-hit">
                    <span>{t.tutorial.tieRowB}</span>
                    <span>{t.tutorial.tieTablePts(4)}</span>
                    <span className="txt-danger">
                      <CandleIcon lit={false} size={12} /> {t.tutorial.tieFullHit}
                    </span>
                  </div>
                  <div className="tut-tie-row tut-tie-safe">
                    <span>{t.tutorial.tieRowC}</span>
                    <span>{t.tutorial.tieTablePts(9)}</span>
                    <span className="txt-safe">{t.tutorial.tieSafe}</span>
                  </div>
                </div>
                {step.bullets && (
                  <ul className="tut-bullets">
                    {step.bullets.map((b, i) => (
                      <li key={i}>
                        <strong>{b.bold}</strong> {b.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="tutorial-footer">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isFirst}
            onClick={() => goTo(stepIndex - 1)}
          >
            {t.tutorial.prev}
          </button>

          <div className="tutorial-footer-right">
            {!isLast ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => goTo(stepIndex + 1)}
              >
                {t.tutorial.next}
              </button>
            ) : (
              <>
                {onStartGame && (
                  <button
                    type="button"
                    className="btn btn-safe"
                    onClick={() => {
                      sound.playClick();
                      onClose();
                      onStartGame();
                    }}
                  >
                    {t.tutorial.startGame}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    sound.playClick();
                    onClose();
                  }}
                >
                  {t.tutorial.gotIt}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
