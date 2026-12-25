import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'localStorage' | 'none';
}

const OVERRIDE_KEY = 'dont-peek-supabase-override-v1';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

function readEnvConfig(): { url: string; anonKey: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return {
    url: (env.VITE_SUPABASE_URL ?? '').trim(),
    anonKey: (env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  };
}

function readLocalOverride(): { url: string; anonKey: string } {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (!raw) return { url: '', anonKey: '' };
    const parsed = JSON.parse(raw) as Partial<{ url: string; anonKey: string }>;
    return {
      url: (parsed.url ?? '').trim(),
      anonKey: (parsed.anonKey ?? '').trim(),
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function getSupabaseConfig(): SupabaseConfig {
  const env = readEnvConfig();
  if (env.url && env.anonKey) {
    return { url: env.url, anonKey: env.anonKey, source: 'env' };
  }
  const local = readLocalOverride();
  if (local.url && local.anonKey) {
    return { url: local.url, anonKey: local.anonKey, source: 'localStorage' };
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function saveSupabaseOverride(url: string, anonKey: string): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
  } catch {
    // ignore
  }
  cachedClient = null;
  cachedKey = '';
}

export function clearSupabaseOverride(): void {
  try {
    localStorage.removeItem(OVERRIDE_KEY);
  } catch {
    // ignore
  }
  cachedClient = null;
  cachedKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === sig) return cachedClient;

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 20,
      },
    },
  });
  cachedKey = sig;
  return cachedClient;
}
