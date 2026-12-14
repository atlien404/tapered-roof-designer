import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { mergeByUpdatedAt } from '../calculators/merge';
import type { PricingBook } from '../calculators/pricing';
import type { Database, Job } from '../model/types';
import type { Kv } from './kv';
import type { DataStore } from './store';

/**
 * Syncs the local database to Supabase when a session exists.
 * Photos travel inside the job JSON. Keep photo sets small; rows have a size limit.
 * Row access is limited by the RLS policies in supabase/migrations/001_init.sql.
 */
export function createSupabaseStore(kv: Kv, local: DataStore, url: string, key: string): DataStore {
  const client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: {
        getItem: (name) => kv.get(`auth:${name}`),
        setItem: (name, value) => kv.set(`auth:${name}`, value),
        removeItem: (name) => kv.remove(`auth:${name}`),
      },
      storageKey: 'taper-plan-auth',
    },
  });

  return {
    mode: 'supabase',
    async load() {
      const current = await local.load();
      if (!(await signedIn(client))) return current;
      try {
        const merged = await pullAndMerge(client, current);
        await local.save(merged);
        await pushAll(client, merged);
        return merged;
      } catch {
        return current;
      }
    },
    async save(db) {
      await local.save(db);
      if (!(await signedIn(client))) return;
      try {
        await pushAll(client, db);
      } catch {
        // Local copy is already stored. The next sign-in retries the upload.
      }
    },
    async getSessionEmail() {
      const { data } = await client.auth.getSession();
      return data.session?.user.email ?? null;
    },
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return error.message;
      await this.load();
      return null;
    },
    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (error) return error.message;
      if (!data.session) return 'Account created. Confirm the email, then sign in.';
      await this.load();
      return null;
    },
    async signOut() {
      await client.auth.signOut();
    },
  };
}

async function signedIn(client: SupabaseClient): Promise<boolean> {
  const { data } = await client.auth.getSession();
  return Boolean(data.session);
}

async function pullAndMerge(client: SupabaseClient, localDb: Database): Promise<Database> {
  const user = (await client.auth.getUser()).data.user;
  if (!user) return localDb;
  const jobsResult = await client.from('jobs').select('data').eq('user_id', user.id);
  if (jobsResult.error) throw new Error(jobsResult.error.message);
  const remoteJobs = ((jobsResult.data || []) as { data: Job }[]).map((row) => row.data).filter((job) => job && job.id);
  const pricingResult = await client.from('pricing').select('data').eq('user_id', user.id).maybeSingle();
  if (pricingResult.error) throw new Error(pricingResult.error.message);
  const remotePricing = (pricingResult.data as { data: PricingBook } | null)?.data;
  let pricing = localDb.pricing;
  if (remotePricing && (remotePricing.updatedAt || '') > (localDb.pricing.updatedAt || '')) pricing = remotePricing;
  return {
    ...localDb,
    jobs: mergeByUpdatedAt(localDb.jobs, remoteJobs),
    pricing,
  };
}

async function pushAll(client: SupabaseClient, db: Database): Promise<void> {
  const user = (await client.auth.getUser()).data.user;
  if (!user) return;
  const pricingResult = await client.from('pricing').upsert({
    user_id: user.id,
    data: db.pricing,
    updated_at: db.pricing.updatedAt || new Date().toISOString(),
  });
  if (pricingResult.error) throw new Error(pricingResult.error.message);
  if (!db.jobs.length) return;
  const jobsResult = await client.from('jobs').upsert(
    db.jobs.map((job) => ({
      user_id: user.id,
      id: job.id,
      data: job,
      updated_at: job.updatedAt,
    })),
  );
  if (jobsResult.error) throw new Error(jobsResult.error.message);
}
