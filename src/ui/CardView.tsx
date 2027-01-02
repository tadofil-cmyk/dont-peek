import React from 'react';
import { cardPoints, isNumber } from '../engine/cards';
import type { Card } from '../engine/types';
import { useLanguage } from '../i18n';
import { COLOR_PALETTE, SpecialIcon, SuitIcon } from './art';

interface CardViewProps {
  card: Card;
  compact?: boolean;
  selected?: boolean;
  disabled?: boolean;
  highlight?: boolean;
  badge?: string;
  extraClassName?: string;
  onClick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
}

export const CardView: React.FC<CardViewProps> = ({
  card,
  compact = false,
  selected = false,
  disabled = false,
  highlight = false,
  badge,
  extraClassName,
  onClick,
  onPointerDown,
}) => {
  const { t } = useLanguage();

  if (isNumber(card)) {
    const pal = COLOR_PALETTE[card.color];
    const colorName = t.colors[card.color];
    return (
      <button
        type="button"
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        className={`card-tile ${compact ? 'card-compact' : ''} ${selected ? 'card-selected' : ''} ${
          highlight ? 'card-highlight' : ''
        } ${extraClassName ?? ''}`}
        style={
          {
            '--card-bg': pal.bg,
            '--card-border': pal.border,
            '--card-accent': pal.accent,
            '--card-ink': pal.ink,
          } as React.CSSProperties
        }
        disabled={disabled}
        onClick={onClick}
        onPointerDown={disabled ? undefined : onPointerDown}
        title={`${colorName} ${card.value} (${card.value} ${t.common.pointsShort})`}
      >
        <div className="card-corner card-corner-tl">
          <span>{card.value}</span>
          <SuitIcon color={card.color} size={compact ? 11 : 14} />
        </div>
        <div className="card-center">
          <SuitIcon color={card.color} size={compact ? 20 : 32} />
          {!compact && <span className="card-big-val">{card.value}</span>}
        </div>
        {!compact && (
          <div className="card-footer-label">{colorName}</div>
        )}
        {badge && <span className="card-badge">{badge}</span>}
      </button>
    );
  }

  const pts = cardPoints(card);
  const spec = t.specials[card.kind];
  return (
    <button
      type="button"
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      className={`card-tile card-special card-special-${card.kind} ${compact ? 'card-compact' : ''} ${
        selected ? 'card-selected' : ''
      } ${highlight ? 'card-highlight' : ''} ${extraClassName ?? ''}`}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={disabled ? undefined : onPointerDown}
      title={`${spec.name} (${pts} ${t.common.pointsShort}) – ${spec.desc}`}
    >
      <div className="card-corner card-corner-tl card-corner-special">
        <span>{pts}</span>
      </div>
      <div className="card-center">
        <SpecialIcon kind={card.kind} size={compact ? 22 : 34} />
      </div>
      <div className="card-footer-label">{spec.name}</div>
      {badge && <span className="card-badge">{badge}</span>}
    </button>
  );
};
