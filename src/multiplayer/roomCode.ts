const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CLIENT_ID_KEY = 'dont-peek-client-id-v1';
const INBOX_ID_KEY = 'dont-peek-inbox-id-v1';

export function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{4}$/.test(code);
}

function makeRandomToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created = makeRandomToken();
    sessionStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return makeRandomToken();
  }
}

export function getOrCreateInboxId(): string {
  try {
    const existing = sessionStorage.getItem(INBOX_ID_KEY);
    if (existing) return existing;
    const created = makeRandomToken();
    sessionStorage.setItem(INBOX_ID_KEY, created);
    return created;
  } catch {
    return makeRandomToken();
  }
}

export function roomChannelName(roomCode: string): string {
  return `dont-peek-room-${normalizeRoomCode(roomCode)}`;
}

export function inboxChannelName(roomCode: string, inboxId: string): string {
  return `dont-peek-room-${normalizeRoomCode(roomCode)}-inbox-${inboxId}`;
}

export function buildRoomShareUrl(roomCode: string): string {
  const code = normalizeRoomCode(roomCode);
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    return url.toString();
  } catch {
    return `?room=${code}`;
  }
}

export function readRoomCodeFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('room');
    if (!param) return null;
    const normalized = normalizeRoomCode(param);
    return isValidRoomCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function clearRoomCodeFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('room')) return;
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore
  }
}
