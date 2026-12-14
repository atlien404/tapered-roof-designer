import { defaultPricing } from '../calculators/pricing';
import { emptyDatabase, nowIso } from '../model/defaults';
import { sampleHouse, sampleWarehouse } from '../model/samples';
import type { Database } from '../model/types';
import type { Kv } from './kv';
import { LOCAL_ONLY_MESSAGE, type DataStore } from './store';

const DB_KEY = 'db';

export function createLocalStore(kv: Kv): DataStore {
  return {
    mode: 'local',
    async load() {
      const raw = await kv.get(DB_KEY);
      if (!raw) {
        const seeded = freshSeed();
        await kv.set(DB_KEY, JSON.stringify(seeded));
        return seeded;
      }
      try {
        const parsed = JSON.parse(raw) as Database;
        if (!parsed || parsed.version !== 1) return freshSeed();
        if (!parsed.seeded && (!parsed.jobs || parsed.jobs.length === 0)) {
          parsed.seeded = true;
          parsed.jobs = [sampleWarehouse(), sampleHouse()];
          await kv.set(DB_KEY, JSON.stringify(parsed));
        }
        parsed.pricing = { ...defaultPricing(), ...parsed.pricing, unitCosts: parsed.pricing?.unitCosts || {} };
        parsed.calibration = parsed.calibration || { up: null, savedAt: null };
        parsed.jobs = parsed.jobs || [];
        return parsed;
      } catch {
        const seeded = freshSeed();
        await kv.set(DB_KEY, JSON.stringify(seeded));
        return seeded;
      }
    },
    async save(db) {
      await kv.set(DB_KEY, JSON.stringify(db));
    },
    async getSessionEmail() {
      return null;
    },
    async signIn() {
      return LOCAL_ONLY_MESSAGE;
    },
    async signUp() {
      return LOCAL_ONLY_MESSAGE;
    },
    async signOut() {},
  };
}

function freshSeed(): Database {
  const db = emptyDatabase();
  db.seeded = true;
  db.jobs = [sampleWarehouse(), sampleHouse()];
  db.pricing = defaultPricing(nowIso());
  return db;
}
