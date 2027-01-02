import React from 'react';
import { ITEM_ACTIVE, SPECIAL_POINTS, sumPoints } from '../engine/cards';
import type {
  Card,
  ItemType,
  Knowledge,
  LogEntry,
  RoundActivity,
  SpecialKind,
} from '../engine/types';
import type { PublicPlayerView } from '../engine/view';
import { LanguageToggle, useLanguage } from '../i18n';
import { DoorIcon, ItemIcon, MonsterThumb, PortraitIcon } from './art';
import { CardView } from './CardView';
import { ItemBadge } from './ItemBadge';
import type { BotSpeed, UserSettings } from './settings';

export const RulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useLanguage();
  const items: ItemType[] = ['flashlight', 'key', 'boot', 'axe', 'barricade'];
  const specials: SpecialKind[] = ['rotation', 'steal', 'spy', 'universal'];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.rules.title}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕ {t.common.close}
          </button>
        </div>

        <div className="rules-body">
          <section>
            <h3>{t.rules.goalTitle}</h3>
            <p>{t.rules.goalText}</p>
          </section>

          <section>
            <h3>{t.rules.turnTitle}</h3>
            <ul>
              {t.rules.turnItems.map((it, i) => (
                <li key={i}>
                  <strong>{it.bold}</strong> {it.text}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3>{t.rules.endTitle}</h3>
            <ul>
              {t.rules.endItems.map((it, i) => (
                <li key={i}>
                  <strong>{it.bold}</strong> {it.text}
                </li>
              ))}
            </ul>
            <div className="rules-monster-preview">
              <MonsterThumb size={54} className="rules-monster-img" alt={t.game.monsterThumbAlt} />
              <div>
                <strong>{t.rules.monsterBoxTitle}</strong>
                <p>{t.rules.monsterBoxText}</p>
              </div>
            </div>
          </section>

          <section>
            <h3>{t.rules.deckTitle}</h3>
            <p>{t.rules.deckText}</p>
          </section>

          <section>
            <h3>{t.rules.itemsTitle}</h3>
            <div className="rules-grid">
              {items.map((itemType) => {
                const info = t.items[itemType];
                return (
                  <div key={itemType} className="rules-item-card">
                    <ItemBadge type={itemType} size="sm" />
                    <div>
                      <strong>{info.name}</strong>{' '}
                      <span className="muted">({info.recipe})</span>
                      <p>{info.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3>{t.rules.specialsTitle}</h3>
            <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
              {t.rules.specialsIntro}
            </p>
            <div className="rules-grid">
              {specials.map((k) => {
                const spec = t.specials[k];
                return (
                  <div key={k} className="rules-item-card">
                    <CardView card={{ id: `rule-${k}`, kind: k }} compact disabled />
                    <div>
                      <strong>{spec.name}</strong>{' '}
                      <span className="muted">
                        ({SPECIAL_POINTS[k]} {t.common.pointsShort})
                      </span>
                      <p>{spec.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const { t } = useLanguage();
  const speeds: { id: BotSpeed; label: string }[] = [
    { id: 'slow', label: t.settings.speedSlow },
    { id: 'normal', label: t.settings.speedNormal },
    { id: 'fast', label: t.settings.speedFast },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.settings.title}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="settings-list">
          <div className="setting-row setting-row-inline">
            <span>{t.lang.label}</span>
            <LanguageToggle />
          </div>

          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
            />
            <span>{t.settings.muteAll}</span>
          </label>

          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.musicEnabled}
              onChange={(e) => onChange({ ...settings, musicEnabled: e.target.checked })}
            />
            <span>{t.settings.musicToggle}</span>
          </label>

          <label className="setting-row">
            <span>{t.settings.ambientVol(Math.round(settings.ambientVolume * 100))}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!settings.musicEnabled}
              value={settings.ambientVolume}
              onChange={(e) => onChange({ ...settings, ambientVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-row">
            <span>{t.settings.sfxVol(Math.round(settings.sfxVolume * 100))}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
            />
          </label>

          <label className="setting-check">
            <input
              type="checkbox"
              checked={settings.disableJumpscare}
              onChange={(e) => onChange({ ...settings, disableJumpscare: e.target.checked })}
            />
            <span>{t.settings.disableJumpscare}</span>
          </label>

          <div className="setting-row">
            <span>{t.settings.botSpeed}</span>
            <div className="btn-group">
              {speeds.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className={`btn ${settings.botSpeed === sp.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onChange({ ...settings, botSpeed: sp.id })}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const NotebookModal: React.FC<{
  knowledge: Knowledge;
  activity: RoundActivity;
  players: PublicPlayerView[];
  round: number;
  onClose: () => void;
}> = ({ knowledge, activity, players, round, onClose }) => {
  const { t, formatRole, formatCardLabel } = useLanguage();
  const getRoleLabel = (id: number) => {
    const p = players[id];
    return p ? formatRole(p.portrait) : t.common.playerFallback;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.notebook.title(round)}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="notebook-body">
          <div className="notebook-row">
            <span className="nb-label">{t.notebook.windowLabel}</span>
            {knowledge.window ? (
              <span
                className={`nb-window-val ${
                  knowledge.window.card === 'monster' ? 'txt-danger' : 'txt-safe'
                }`}
              >
                {knowledge.window.card === 'monster' && (
                  <MonsterThumb size={22} alt={t.game.monsterThumbAlt} />
                )}
                <strong>{t.window[knowledge.window.card]}</strong>
                {knowledge.window.stale && (
                  <em className="stale-badge">{t.notebook.staleBadge}</em>
                )}
              </span>
            ) : (
              <span className="muted">{t.notebook.windowNone}</span>
            )}
          </div>

          <div className="notebook-row">
            <span className="nb-label">{t.notebook.doorLabel}</span>
            <span className="nb-door">
              <DoorIcon state={knowledge.door} size={22} />
              <strong>
                {knowledge.door === 'unlocked'
                  ? t.game.doorUnlocked
                  : knowledge.door === 'locked'
                    ? t.game.doorLocked
                    : t.game.doorUnknown}
              </strong>
            </span>
          </div>

          <div className="notebook-row">
            <span className="nb-label">{t.notebook.peekersLabel}</span>
            <span>
              {activity.sneakPeekers.length > 0
                ? activity.sneakPeekers.map(getRoleLabel).join(', ')
                : t.notebook.nobody}
            </span>
          </div>

          <div className="notebook-row">
            <span className="nb-label">{t.notebook.keyUsersLabel}</span>
            <span>
              {activity.keyUsers.length > 0
                ? activity.keyUsers.map(getRoleLabel).join(', ')
                : t.notebook.nobody}
            </span>
          </div>

          <div className="notebook-section">
            <h4>{t.notebook.spyTitle}</h4>
            {Object.keys(knowledge.spied).length === 0 ? (
              <p className="muted">{t.notebook.spyNone}</p>
            ) : (
              Object.entries(knowledge.spied).map(([pid, snap]) => {
                const p = players[Number(pid)];
                if (!p) return null;
                return (
                  <div key={pid} className="nb-spy-entry">
                    <strong>{formatRole(p.portrait)}</strong>{' '}
                    <span className="muted">{t.notebook.spyMeta(snap.round, snap.turn)}</span>{' '}
                    {snap.cards.length > 0
                      ? snap.cards.map(formatCardLabel).join(', ')
                      : t.notebook.emptyHand}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const KeyChoiceModal: React.FC<{
  onChoose: (lock: boolean) => void;
  onCancel: () => void;
}> = ({ onChoose, onCancel }) => {
  const { t } = useLanguage();
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box comic-box modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.keyModal.title}</h2>
        </div>
        <p className="muted">{t.keyModal.desc}</p>
        <div className="key-choice-btns">
          <button type="button" className="btn btn-safe btn-lg" onClick={() => onChoose(false)}>
            {t.keyModal.unlock}
          </button>
          <button type="button" className="btn btn-danger btn-lg" onClick={() => onChoose(true)}>
            {t.keyModal.lock}
          </button>
        </div>
        <button type="button" className="btn btn-ghost" style={{ marginTop: 12 }} onClick={onCancel}>
          {t.common.cancel}
        </button>
      </div>
    </div>
  );
};

export const AxeChoiceModal: React.FC<{
  axeLevel: number;
  affectedCount: number;
  barricadeHolders: PublicPlayerView[];
  onEqualize: () => void;
  onBreakBarricade: () => void;
  onCancel: () => void;
}> = ({ axeLevel, affectedCount, barricadeHolders, onEqualize, onBreakBarricade, onCancel }) => {
  const { t, formatRole } = useLanguage();
  const hasBarricadeTarget = barricadeHolders.length > 0;
  const holderNames = barricadeHolders.map((p) => formatRole(p.portrait)).join(', ');

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-box comic-box modal-sm axe-choice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.axeModal.title}</h2>
        </div>
        <p className="muted">{t.axeModal.desc}</p>
        <div className="axe-choice-btns">
          <button type="button" className="btn btn-danger axe-choice-btn" onClick={onEqualize}>
            <span className="axe-choice-title">{t.axeModal.equalizeTitle}</span>
            <span className="axe-choice-desc">
              {affectedCount > 0
                ? t.axeModal.equalizeSome(affectedCount, axeLevel)
                : t.axeModal.equalizeNone(axeLevel)}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-primary axe-choice-btn"
            disabled={!hasBarricadeTarget}
            title={
              hasBarricadeTarget
                ? t.axeModal.breakSomeTooltip(holderNames)
                : t.axeModal.breakNoneTooltip
            }
            onClick={onBreakBarricade}
          >
            <span className="axe-choice-title">{t.axeModal.breakTitle}</span>
            <span className="axe-choice-desc">
              {hasBarricadeTarget ? t.axeModal.breakSome(holderNames) : t.axeModal.breakNone}
            </span>
          </button>
        </div>
        <button type="button" className="btn btn-ghost" style={{ marginTop: 12 }} onClick={onCancel}>
          {t.common.cancel}
        </button>
      </div>
    </div>
  );
};

export const DiscardExcessModal: React.FC<{
  hand: Card[];
  handLimit: number;
  selectedIds: string[];
  submitting?: boolean;
  onToggleCard: (cardId: string) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  onMinimize: () => void;
}> = ({
  hand,
  handLimit,
  selectedIds,
  submitting = false,
  onToggleCard,
  onConfirm,
  onCancel,
  onMinimize,
}) => {
  const { t } = useLanguage();
  const requiredCount = Math.max(0, hand.length - handLimit);
  const selectedSet = new Set(selectedIds);
  const remainingToPick = Math.max(0, requiredCount - selectedIds.length);
  const isReady = selectedIds.length === requiredCount && requiredCount > 0 && !submitting;
  const keptCards = hand.filter((c) => !selectedSet.has(c.id));
  const discardedCards = hand.filter((c) => selectedSet.has(c.id));
  const keptPoints = sumPoints(keptCards);
  const discardedPoints = sumPoints(discardedCards);

  return (
    <div
      className="modal-backdrop discard-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.discardModal.aria}
    >
      <div className="modal-box comic-box discard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header discard-modal-header">
          <h2>{t.discardModal.title}</h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={submitting}
            onClick={onMinimize}
            title={t.discardModal.peekTableTitle}
          >
            {t.discardModal.peekTable}
          </button>
        </div>

        <p className="discard-modal-lead">
          {t.discardModal.lead(hand.length, handLimit, requiredCount)}
        </p>

        <div className="discard-stats-bar">
          <span
            className={`discard-stat-pill ${
              selectedIds.length === requiredCount ? 'discard-pill-ready' : 'discard-pill-warn'
            }`}
          >
            {t.discardModal.selected(selectedIds.length, requiredCount)}
          </span>
          <span className="discard-stat-pill">
            {t.discardModal.kept(keptCards.length, handLimit)}
          </span>
          <span className="discard-stat-pill">
            {t.discardModal.handPoints(keptPoints)}
            {discardedPoints > 0 && <span className="txt-danger"> (−{discardedPoints})</span>}
          </span>
        </div>

        <div className="discard-cards-scroll">
          <div className="discard-cards-grid">
            {hand.map((card) => {
              const isSelected = selectedSet.has(card.id);
              const isLockedOut =
                requiredCount > 1 && !isSelected && selectedIds.length >= requiredCount;
              return (
                <div
                  key={card.id}
                  className={`discard-card-slot ${
                    isSelected ? 'discard-card-selected' : isLockedOut ? 'discard-card-dimmed' : ''
                  }`}
                >
                  <CardView
                    card={card}
                    selected={isSelected}
                    highlight={isSelected}
                    disabled={submitting || isLockedOut}
                    badge={isSelected ? t.game.discardBadge : undefined}
                    onClick={() => onToggleCard(card.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="discard-modal-footer">
          {onCancel && (
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              disabled={submitting}
              onClick={onCancel}
              title={t.discardModal.backToActionsTitle}
            >
              {t.discardModal.backToActions}
            </button>
          )}
          <button
            type="button"
            className={`btn btn-lg discard-confirm-btn ${isReady ? 'btn-danger' : 'btn-secondary'}`}
            disabled={!isReady}
            onClick={onConfirm}
          >
            {submitting
              ? t.discardModal.sending
              : remainingToPick > 0
                ? t.discardModal.pickMore(remainingToPick)
                : t.discardModal.confirmBtn(requiredCount)}
          </button>
        </div>
      </div>
    </div>
  );
};

export const GameOverModal: React.FC<{
  winnerId: number | null;
  viewerId?: number;
  players: PublicPlayerView[];
  rounds: number;
  canPlayAgain?: boolean;
  playAgainLabel?: string;
  menuLabel?: string;
  onPlayAgain: () => void;
  onBackToLobby?: () => void;
  onMenu: () => void;
}> = ({
  winnerId,
  viewerId = 0,
  players,
  rounds,
  canPlayAgain = true,
  playAgainLabel,
  menuLabel,
  onPlayAgain,
  onBackToLobby,
  onMenu,
}) => {
  const { t, formatRole } = useLanguage();
  const winner = winnerId !== null ? players[winnerId] : null;
  const youWon = winnerId !== null && winnerId === viewerId;

  return (
    <div className="modal-backdrop">
      <div className="modal-box comic-box gameover-box">
        <span className="peek-night-tag">{t.gameOver.tag(rounds)}</span>
        {!youWon && (
          <div className="gameover-monster-wrap">
            <MonsterThumb size={76} className="gameover-monster-img" alt={t.game.monsterThumbAlt} />
          </div>
        )}
        <h2 className={youWon ? 'txt-safe' : 'txt-danger'}>
          {youWon ? t.gameOver.wonTitle : t.gameOver.lostTitle}
        </h2>
        {winner ? (
          <div className="winner-card">
            <PortraitIcon id={winner.portrait} alive={true} size={64} />
            <div>
              <div className="winner-label">{t.gameOver.winnerLabel}</div>
              <div className="winner-name">{formatRole(winner.portrait)}</div>
              <div className="muted">{t.gameOver.sanityLeft(winner.sanity, 7)}</div>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 4, marginBottom: 12 }}>
            {t.gameOver.noSurvivor}
          </p>
        )}

        <div className="gameover-roster">
          {players.map((p) => (
            <div key={p.id} className={`roster-row ${p.alive ? 'roster-alive' : 'roster-dead'}`}>
              <span>
                {formatRole(p.portrait)}
                {p.id === viewerId ? ` (${t.common.you})` : ''}
              </span>
              <span>{p.alive ? t.gameOver.aliveSanity(p.sanity) : t.gameOver.dead}</span>
            </div>
          ))}
        </div>

        <div className="btn-group" style={{ marginTop: 18, justifyContent: 'center' }}>
          {canPlayAgain ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={onPlayAgain}>
              {playAgainLabel ?? t.gameOver.playAgain}
            </button>
          ) : (
            <span className="muted" style={{ width: '100%', marginBottom: 4 }}>
              {t.gameOver.waitingHost}
            </span>
          )}
          {onBackToLobby && (
            <button type="button" className="btn btn-safe btn-lg" onClick={onBackToLobby}>
              {t.gameOver.backToLobby}
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-lg" onClick={onMenu}>
            {menuLabel ?? t.gameOver.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ItemDetailModal: React.FC<{
  item: ItemType;
  canStartCraft: boolean;
  onStartCraft: () => void;
  onClose: () => void;
}> = ({ item, canStartCraft, onStartCraft, onClose }) => {
  const { t } = useLanguage();
  const active = ITEM_ACTIVE[item];
  const info = t.items[item];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box modal-sm item-detail-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{info.name.toUpperCase()}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="item-detail-hero">
          <div className="item-detail-art">
            <ItemIcon type={item} className="item-detail-icon" />
          </div>
          <div className="item-detail-meta">
            <span className={`item-detail-tag ${active ? 'tag-active' : 'tag-passive'}`}>
              {active ? t.itemTags.activeLong : t.itemTags.passiveLong}
            </span>
            <div className="item-detail-recipe">{t.itemDetail.recipe(info.recipe)}</div>
          </div>
        </div>

        <p className="item-detail-desc">{info.desc}</p>

        <div className="btn-group" style={{ justifyContent: 'center', marginTop: 14 }}>
          {canStartCraft && (
            <button type="button" className="btn btn-safe" onClick={onStartCraft}>
              {t.itemDetail.craftBtn}
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
};

export const LogModal: React.FC<{
  log: LogEntry[];
  round: number;
  onClose: () => void;
}> = ({ log, round, onClose }) => {
  const { t } = useLanguage();
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box comic-box log-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.logModal.title(round)}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="event-log-scroll log-modal-scroll">
          {log.length === 0 ? (
            <p className="muted">{t.logModal.empty}</p>
          ) : (
            log.slice(-40).map((entry) => (
              <div key={entry.id} className={`log-line log-${entry.kind}`}>
                {entry.text}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
