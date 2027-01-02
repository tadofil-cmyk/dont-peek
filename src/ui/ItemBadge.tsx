import React from 'react';
import { ITEM_ACTIVE } from '../engine/cards';
import type { ItemType } from '../engine/types';
import { useLanguage } from '../i18n';
import { ItemIcon } from './art';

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
  const { t } = useLanguage();
  const active = ITEM_ACTIVE[type];
  const info = t.items[type];
  const Tag = clickable ? 'button' : 'div';

  return (
    <Tag
      type={clickable ? 'button' : undefined}
      className={`item-badge item-${size} ${clickable ? 'item-clickable' : ''} ${
        active ? 'item-active' : 'item-passive'
      }`}
      onClick={clickable ? onClick : undefined}
      title={`${info.name} (${info.recipe}) – ${info.desc}`}
    >
      <div className="item-art-wrap">
        <ItemIcon type={type} className="item-art-icon" />
      </div>
      <div className="item-meta">
        <span className="item-name">{info.name}</span>
        {size === 'md' && (
          <span className="item-tag">
            {active ? (clickable ? t.itemTags.use : t.itemTags.active) : t.itemTags.passive}
          </span>
        )}
      </div>
    </Tag>
  );
};
