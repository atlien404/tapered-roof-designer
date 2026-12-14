import { memoryKv, createKv, type Kv } from './kv';
import { createLocalStore } from './local-store';
import type { DataStore } from './store';

export function supabaseEnv(): { url: string; key: string } | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  if (!url || !key) return null;
  return { url, key };
}

export async function openStore(): Promise<DataStore> {
  let kv: Kv;
  try {
    kv = await createKv();
  } catch {
    kv = memoryKv();
  }
  const local = createLocalStore(kv);
  const env = supabaseEnv();
  if (!env) return local;
  try {
    const { createSupabaseStore } = await import('./supabase-store');
    return createSupabaseStore(kv, local, env.url, env.key);
  } catch {
    return local;
  }
}
