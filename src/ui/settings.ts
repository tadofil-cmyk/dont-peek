export type BotSpeed = 'slow' | 'normal' | 'fast';

export interface UserSettings {
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
  musicEnabled: boolean;
  disableJumpscare: boolean;
  botSpeed: BotSpeed;
}

const STORAGE_KEY = 'dont-peek-settings-v1';

export const DEFAULT_SETTINGS: UserSettings = {
  ambientVolume: 0.45,
  sfxVolume: 0.72,
  muted: false,
  musicEnabled: true,
  disableJumpscare: false,
  botSpeed: 'normal',
};

export const BOT_DELAY_MS: Record<BotSpeed, [number, number]> = {
  slow: [1150, 1650],
  normal: [750, 1250],
  fast: [380, 620],
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ambientVolume: clamp01(parsed.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume),
      sfxVolume: clamp01(parsed.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume),
      muted: Boolean(parsed.muted),
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_SETTINGS.musicEnabled,
      disableJumpscare: Boolean(parsed.disableJumpscare),
      botSpeed:
        parsed.botSpeed === 'slow' || parsed.botSpeed === 'fast' || parsed.botSpeed === 'normal'
          ? parsed.botSpeed
          : DEFAULT_SETTINGS.botSpeed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: UserSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0.5));
}
