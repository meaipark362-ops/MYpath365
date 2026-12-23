import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const STORAGE_URL_KEY = 'mypath365_supabase_url';
const STORAGE_KEY_KEY = 'mypath365_supabase_anon_key';

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseConfig(): { url: string; anonKey: string; source: 'env' | 'local' | 'none' } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

  if (envUrl && envKey && !envUrl.includes('YOUR_PROJECT_ID')) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  if (typeof window !== 'undefined') {
    try {
      const localUrl = window.localStorage.getItem(STORAGE_URL_KEY)?.trim() || '';
      const localKey = window.localStorage.getItem(STORAGE_KEY_KEY)?.trim() || '';
      if (localUrl && localKey) {
        return { url: localUrl, anonKey: localKey, source: 'local' };
      }
    } catch {
      // Ignore storage access errors
    }
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function setLocalSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window === 'undefined') return;
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (cleanUrl && cleanKey) {
    window.localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
    window.localStorage.setItem(STORAGE_KEY_KEY, cleanKey);
  } else {
    window.localStorage.removeItem(STORAGE_URL_KEY);
    window.localStorage.removeItem(STORAGE_KEY_KEY);
  }
  cachedClient = null;
  cachedSignature = '';
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  const signature = `${url}|${anonKey}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedSignature = signature;
  return cachedClient;
}
