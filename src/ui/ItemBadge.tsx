import React from 'react';
import { ITEM_ACTIVE, ITEM_DESC, ITEM_NAME, ITEM_RECIPE } from '../engine/cards';
import type { ItemType } from '../engine/types';
import { BarricadeArt, ITEM_IMG } from './art';

interface ItemBadgeProps {
  type: ItemType;
  size?: 'sm' | 'md';
  clickable?: boolean;
  onClick?: () => void;
}

export const ItemBadge: React.FC<ItemBadgeProps> = ({
  type,
  size = 'md',
  clickable = false,
  onClick,
}) => {
  const img = ITEM_IMG[type];
  const active = ITEM_ACTIVE[type];
  const Tag = clickable ? 'button' : 'div';

  return (
    <Tag
      type={clickable ? 'button' : undefined}
      className={`item-badge item-${size} ${clickable ? 'item-clickable' : ''} ${
        active ? 'item-active' : 'item-passive'
      }`}
      onClick={clickable ? onClick : undefined}
      title={`${ITEM_NAME[type]} (${ITEM_RECIPE[type]}) – ${ITEM_DESC[type]}`}
    >
      <div className="item-art-wrap">
        {img ? (
          <img src={img} alt={ITEM_NAME[type]} className="item-art-img" />
        ) : (
          <BarricadeArt className="item-art-img" />
        )}
      </div>
      <div className="item-meta">
        <span className="item-name">{ITEM_NAME[type]}</span>
        {size === 'md' && (
          <span className="item-tag">{active ? (clickable ? 'POUŽIŤ' : 'AKTÍVNY') : 'PASÍVNY'}</span>
        )}
      </div>
    </Tag>
  );
};
