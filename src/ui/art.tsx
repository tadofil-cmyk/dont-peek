import React, { useId } from 'react';
import menuBgImg from '../assets/menu-bg.jpg';
import monsterImg from '../assets/monster.jpg';
import windowBlindImg from '../assets/window-blind.jpg';
import type { Color, DoorKnowledge, ItemType, SpecialKind } from '../engine/types';

export const ASSETS = {
  menuBg: menuBgImg,
  monster: monsterImg,
  window: windowBlindImg,
};

export const COLOR_PALETTE: Record<Color, { bg: string; border: string; accent: string; ink: string }> = {
  blue: { bg: '#132433', border: '#4da6e8', accent: '#6ec3ff', ink: '#cfe9ff' },
  red: { bg: '#301417', border: '#d94848', accent: '#ff6666', ink: '#ffd6d6' },
  green: { bg: '#16291e', border: '#4eb86b', accent: '#72e08f', ink: '#d4f7dc' },
  yellow: { bg: '#332810', border: '#e3b63b', accent: '#ffd966', ink: '#fff2c2' },
};

export const SuitIcon: React.FC<{ color: Color; size?: number }> = ({ color, size = 24 }) => {
  const fill = COLOR_PALETTE[color].accent;
  switch (color) {
    case 'blue':
      // Kvapka dažďa
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 3C16 3 6 14.2 6 20.5C6 25.8 10.5 29.5 16 29.5C21.5 29.5 26 25.8 26 20.5C26 14.2 16 3 16 3Z"
            fill={fill}
            stroke="#0b0c0e"
            strokeWidth="2.5"
          />
          <path d="M12 20C12 22.8 13.7 25 16 25.5" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'red':
      // Kvapka krvi / jazva
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 3L22 15C24.5 19.8 22.8 28 16 29C9.2 28 7.5 19.8 10 15L16 3Z"
            fill={fill}
            stroke="#0b0c0e"
            strokeWidth="2.5"
          />
          <circle cx="13" cy="21" r="2.2" fill="#2a0909" opacity="0.45" />
        </svg>
      );
    case 'green':
      // List
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M27 5C15 5 6 12 6 24C6 25 7 26 8 26C20 26 27 17 27 5Z"
            fill={fill}
            stroke="#0b0c0e"
            strokeWidth="2.5"
          />
          <path d="M7 25L22 10" stroke="#0b0c0e" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'yellow':
      // Plameň sviečky
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 3C16 3 24 11.5 24 18.8C24 24.4 20.4 28.5 16 28.5C11.6 28.5 8 24.4 8 18.8C8 14.5 10.7 10.5 12.2 8.7C12.2 12 14.2 13 14.2 13C13.6 9.4 16 3 16 3Z"
            fill={fill}
            stroke="#0b0c0e"
            strokeWidth="2.5"
          />
          <path d="M16 17C16 17 19 20 19 22.5C19 24.5 17.6 26 16 26C14.4 26 13 24.5 13 22.5C13 20 16 17 16 17Z" fill="#fff3c4" />
        </svg>
      );
  }
};

export const SpecialIcon: React.FC<{ kind: SpecialKind; size?: number }> = ({ kind, size = 34 }) => {
  const uid = useId();
  switch (kind) {
    case 'rotation':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
          <path d="M7 20A13 13 0 0 1 30.5 12.5" stroke="#8e80ff" strokeWidth="3" strokeLinecap="round" />
          <path d="M31 7L32 14L25 13" fill="#8e80ff" stroke="#0b0c0e" strokeWidth="1.5" />
          <path d="M33 20A13 13 0 0 1 9.5 27.5" stroke="#8e80ff" strokeWidth="3" strokeLinecap="round" />
          <path d="M9 33L8 26L15 27" fill="#8e80ff" stroke="#0b0c0e" strokeWidth="1.5" />
          <ellipse cx="20" cy="20" rx="6.5" ry="4.5" fill="#f3e9d2" stroke="#0b0c0e" strokeWidth="2" />
          <circle cx="20" cy="20" r="2.3" fill="#181224" />
        </svg>
      );
    case 'steal':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
          <rect x="8" y="6" width="14" height="19" rx="2" fill="#102426" stroke="#d4af62" strokeWidth="2.2" transform="rotate(-10 15 15)" />
          <path d="M16 25C16 21 20 18 24 19L30 21C32.5 22 33 25 31 28L27 33H17L15 28L16 25Z" fill="#f0e6d2" stroke="#0b0c0e" strokeWidth="2.4" />
          <path d="M21 22V28M25 23V28" stroke="#0b0c0e" strokeWidth="1.8" />
        </svg>
      );
    case 'spy':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
          <circle cx="17" cy="17" r="10" fill="#34112c" stroke="#ff63cc" strokeWidth="3" />
          <ellipse cx="17" cy="17" rx="5.5" ry="3.5" fill="#fff0fa" stroke="#180b1d" strokeWidth="1.8" />
          <circle cx="17" cy="17" r="2" fill="#2b0f33" />
          <path d="M25 25L34 34" stroke="#f7a6de" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );
    case 'universal': {
      const gradStroke = `uni-stroke-${uid}`;
      const gradFill = `uni-fill-${uid}`;
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
          <defs>
            <linearGradient id={gradStroke} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor="#d8b4fe" />
              <stop offset="68%" stopColor="#99f6e4" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id={gradFill} x1="5" y1="3" x2="35" y2="37" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3b4252" />
              <stop offset="50%" stopColor="#1f2430" />
              <stop offset="100%" stopColor="#2e3440" />
            </linearGradient>
          </defs>
          <polygon points="20,3 35,12 35,28 20,37 5,28 5,12" fill={`url(#${gradFill})`} stroke={`url(#${gradStroke})`} strokeWidth="2.8" />
          <polygon points="20,6.5 32,13.6 32,26.4 20,33.5 8,26.4 8,13.6" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
          <text x="20" y="27" textAnchor="middle" fill="#f8fafc" fontSize="22" fontWeight="900" fontFamily="Bangers, sans-serif">?</text>
        </svg>
      );
    }
  }
};

export const ItemIcon: React.FC<{
  type: ItemType;
  size?: number;
  className?: string;
}> = ({ type, size, className }) => {
  const uid = useId();
  const dims = size !== undefined ? { width: size, height: size } : {};

  switch (type) {
    case 'flashlight':
      return (
        <svg {...dims} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="2" y="9.2" width="9.2" height="5.6" rx="1.4" fill="currentColor" />
          <path
            d="M12.3 8.6L16 6.2A0.6 0.6 0 0 1 16.9 6.7V17.3A0.6 0.6 0 0 1 16 17.8L12.3 15.4V8.6Z"
            fill="currentColor"
          />
          <path
            d="M19.2 8.4L22.1 6.8M19.4 12H22.4M19.2 15.6L22.1 17.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'key':
      return (
        <svg {...dims} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="7.4" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.4" />
          <path
            d="M11.6 12H21.2M16.4 12V16.6M20.2 12V15.6"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'boot':
      return (
        <svg {...dims} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5.5 4.2C5.5 3.54 6.04 3 6.7 3H12.5C13.16 3 13.7 3.54 13.7 4.2V10.1C13.7 11.4 14.4 12.1 15.9 12.5L18.8 13.3C20.5 13.8 21.5 15.1 21.5 16.8V17.2H5.5V4.2Z"
            fill="currentColor"
          />
          <path
            d="M5.5 18.5H11.1V19.9A0.8 0.8 0 0 1 10.3 20.7H6.3A0.8 0.8 0 0 1 5.5 19.9V18.5ZM12.9 18.5H21.5V19.5A1.2 1.2 0 0 1 20.3 20.7H13.7A0.8 0.8 0 0 1 12.9 19.9V18.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'axe':
      return (
        <svg {...dims} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.8 20.2L12.6 7.2"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M9.6 4.8L12.6 3.1C16.2 4.3 19.2 7.2 20.2 11C18.2 12.7 15.8 13.7 13.2 13.6C13.2 11 12.3 8.9 10.4 7.5L9.6 4.8Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'barricade': {
      const maskId = `barricade-mask-${uid}`;
      return (
        <svg {...dims} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
              <rect x="0" y="0" width="24" height="24" fill="#fff" />
              <rect
                x="1.4"
                y="5"
                width="21.2"
                height="6.4"
                rx="1.6"
                fill="#000"
                transform="rotate(-5 12 8.2)"
              />
              <rect
                x="1.4"
                y="12.6"
                width="21.2"
                height="6.4"
                rx="1.6"
                fill="#000"
                transform="rotate(4 12 15.8)"
              />
            </mask>
            <mask id={`${maskId}-planks`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
              <rect x="0" y="0" width="24" height="24" fill="#fff" />
              <circle cx="6.9" cy="8.2" r="0.95" fill="#000" />
              <circle cx="17.1" cy="8.2" r="0.95" fill="#000" />
              <circle cx="6.9" cy="15.8" r="0.95" fill="#000" />
              <circle cx="17.1" cy="15.8" r="0.95" fill="#000" />
            </mask>
          </defs>
          <g mask={`url(#${maskId})`} fill="currentColor">
            <rect x="5.4" y="2.8" width="3" height="18.4" rx="0.9" />
            <rect x="15.6" y="2.8" width="3" height="18.4" rx="0.9" />
          </g>
          <g mask={`url(#${maskId}-planks)`}>
            <rect
              x="2.2"
              y="6.1"
              width="19.6"
              height="4.2"
              rx="0.9"
              fill="currentColor"
              transform="rotate(-5 12 8.2)"
            />
            <rect
              x="2.2"
              y="13.7"
              width="19.6"
              height="4.2"
              rx="0.9"
              fill="currentColor"
              transform="rotate(4 12 15.8)"
            />
          </g>
        </svg>
      );
    }
  }
};

export const MonsterArt: React.FC<{ className?: string; alt?: string }> = ({
  className,
  alt = 'Monster behind the window',
}) => (
  <img
    src={monsterImg}
    alt={alt}
    className={className ? `monster-photo ${className}` : 'monster-photo'}
    draggable={false}
  />
);

export const MonsterThumb: React.FC<{ size?: number; className?: string; alt?: string }> = ({
  size = 22,
  className,
  alt = 'Monster',
}) => (
  <img
    src={monsterImg}
    alt={alt}
    width={size}
    height={size}
    className={className ? `monster-thumb ${className}` : 'monster-thumb'}
    style={{ width: size, height: size }}
    draggable={false}
  />
);

export const EmptyStreetArt: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 320 200" className={className} fill="none">
    <rect width="320" height="200" fill="#0d1822" />
    <polygon points="212,42 145,200 285,200" fill="#ffd977" fillOpacity="0.16" />
    <path d="M210 200 V40 Q210 30 222 30 H232" stroke="#1e2a33" strokeWidth="6" />
    <ellipse cx="222" cy="40" rx="10" ry="5" fill="#ffe699" />
    <rect x="0" y="152" width="320" height="48" fill="#111d27" />
    <ellipse cx="215" cy="176" rx="48" ry="8" fill="#ffd977" fillOpacity="0.22" />
    <path d="M18 152 V92 L58 72 L96 96 V152 Z" fill="#091118" stroke="#182734" strokeWidth="2" />
    {Array.from({ length: 22 }).map((_, i) => (
      <line key={i} x1={i * 16} y1="0" x2={i * 16 - 14} y2="200" stroke="#9ac2db" strokeOpacity="0.2" strokeWidth="1.1" />
    ))}
  </svg>
);

export const CardBackArt: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 80 112" className={className} fill="none">
    <rect x="2" y="2" width="76" height="108" rx="6" fill="#15191f" stroke="#4d3d2c" strokeWidth="3" />
    {[14, 24, 34, 44, 66, 76, 86, 96].map((y) => (
      <rect key={y} x="10" y={y} width="60" height="6" rx="1" fill="#2c2219" stroke="#0c0d0f" strokeWidth="1.2" />
    ))}
    <rect x="10" y="51" width="60" height="12" fill="#0a1218" />
    <ellipse cx="40" cy="57" rx="11" ry="5" fill="#efe3c8" stroke="#0b0c0e" strokeWidth="1.5" />
    <circle cx="40" cy="57" r="2.8" fill="#13161b" />
    <circle cx="41.5" cy="55.8" r="0.9" fill="#ffffff" />
  </svg>
);

export const DoorIcon: React.FC<{ state: DoorKnowledge; size?: number }> = ({ state, size = 34 }) => {
  const color = state === 'unlocked' ? '#72e08f' : state === 'locked' ? '#ff6666' : '#f4c44e';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <rect x="9" y="5" width="22" height="30" rx="2" fill="#2a1f16" stroke={color} strokeWidth="2.5" />
      <circle cx="26" cy="21" r="2.2" fill={color} />
      {state === 'locked' && (
        <g>
          <rect x="14" y="18" width="12" height="10" rx="2" fill="#d94848" stroke="#0b0c0e" strokeWidth="1.8" />
          <path d="M17 18V14.5A3 3 0 0 1 23 14.5V18" stroke="#ff9999" strokeWidth="2.2" />
        </g>
      )}
      {state === 'unlocked' && (
        <g>
          <rect x="14" y="19" width="12" height="9" rx="2" fill="#3a9d57" stroke="#0b0c0e" strokeWidth="1.8" />
          <path d="M17 19V14.5A3 3 0 0 1 23 13" stroke="#9df2b3" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {state === 'unknown' && (
        <text x="20" y="26" textAnchor="middle" fill="#ffd966" fontSize="16" fontWeight="900" fontFamily="Bangers, sans-serif">
          ?
        </text>
      )}
    </svg>
  );
};

export const CandleIcon: React.FC<{ lit: boolean; size?: number }> = ({ lit, size = 20 }) => (
  <svg width={size} height={size * 1.4} viewBox="0 0 20 28" fill="none" className={lit ? 'candle-lit' : 'candle-out'}>
    {lit ? (
      <>
        <ellipse cx="10" cy="7" rx="5" ry="6" fill="#ffbe3b" fillOpacity="0.28" />
        <path d="M10 2C10 2 14 6.5 14 9.5C14 11.7 12.2 13 10 13C7.8 13 6 11.7 6 9.5C6 6.5 10 2 10 2Z" fill="#ffb732" stroke="#18120c" strokeWidth="1.2" />
        <path d="M10 6.5C10 6.5 11.8 8.6 11.8 10C11.8 11 11 11.8 10 11.8C9 11.8 8.2 11 8.2 10C8.2 8.6 10 6.5 10 6.5Z" fill="#fff5cc" />
      </>
    ) : (
      <path d="M10 12 Q12 8 9 5" stroke="#7d8790" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
    )}
    <rect x="6" y="13" width="8" height="13" rx="1.5" fill={lit ? '#e6dcc5' : '#43474d'} stroke="#0b0c0e" strokeWidth="1.6" />
    <line x1="10" y1="11.5" x2="10" y2="14" stroke="#151515" strokeWidth="1.5" />
  </svg>
);

export const PortraitIcon: React.FC<{ id: string; alive: boolean; size?: number }> = ({ id, alive, size = 44 }) => {
  const bgMap: Record<string, string> = {
    player: '#263442',
    detective: '#2e2720',
    widow: '#2b1e2e',
    priest: '#1e2824',
    guard: '#1e2736',
  };
  const bg = alive ? bgMap[id] ?? '#262626' : '#18181b';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" style={{ filter: alive ? 'none' : 'grayscale(1) opacity(0.55)' }}>
      <circle cx="24" cy="24" r="22" fill={bg} stroke={alive ? '#c9a468' : '#555'} strokeWidth="2.5" />
      {/* Shoulders */}
      <path d="M9 42 C11 33, 37 33, 39 42" fill="#0d0e11" />
      {/* Head */}
      <circle cx="24" cy="22" r="8.5" fill="#d9c4a5" stroke="#0d0e11" strokeWidth="2" />
      {/* Eyes */}
      {alive ? (
        <>
          <circle cx="21" cy="22" r="1.4" fill="#0d0e11" />
          <circle cx="27" cy="22" r="1.4" fill="#0d0e11" />
        </>
      ) : (
        <>
          <path d="M19.5 20.5L22.5 23.5M22.5 20.5L19.5 23.5" stroke="#d94848" strokeWidth="1.6" />
          <path d="M25.5 20.5L28.5 23.5M28.5 20.5L25.5 23.5" stroke="#d94848" strokeWidth="1.6" />
        </>
      )}
      {/* Character hats/accessories */}
      {(id === 'player' || id === 'detective') && (
        <g>
          <ellipse cx="24" cy="15" rx="13" ry="3.2" fill="#1d1a17" stroke="#0b0c0e" strokeWidth="1.6" />
          <path d="M15 15 L17.5 8 H30.5 L33 15 Z" fill="#2c2620" stroke="#0b0c0e" strokeWidth="1.6" />
        </g>
      )}
      {id === 'widow' && (
        <g>
          <ellipse cx="24" cy="14" rx="14" ry="3.5" fill="#18121d" stroke="#0b0c0e" strokeWidth="1.6" />
          <path d="M16 14 Q24 6 32 14 Z" fill="#291a33" stroke="#0b0c0e" strokeWidth="1.5" />
        </g>
      )}
      {id === 'priest' && <rect x="21.5" y="32" width="5" height="3.2" fill="#f5f5f5" stroke="#0b0c0e" strokeWidth="1" />}
      {id === 'guard' && (
        <g>
          <path d="M14 16 H34 L31 10 H17 Z" fill="#1c2c42" stroke="#0b0c0e" strokeWidth="1.6" />
          <rect x="22" y="11.5" width="4" height="3" fill="#e3b63b" />
        </g>
      )}
    </svg>
  );
};
