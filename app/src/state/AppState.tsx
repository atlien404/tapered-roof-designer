import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { openStore } from '../data';
import type { DataStore } from '../data/store';
import { blankJob, nowIso } from '../model/defaults';
import type { Calibration, Database, Job } from '../model/types';
import type { PricingBook } from '../calculators/pricing';

interface AppApi {
  ready: boolean;
  jobs: Job[];
  pricing: PricingBook;
  calibration: Calibration;
  syncMode: 'local' | 'supabase';
  sessionEmail: string | null;
  syncNote: string | null;
  updateJob: (id: string, recipe: (job: Job) => Job) => void;
  createJob: (name?: string) => string;
  deleteJob: (id: string) => void;
  setPricing: (recipe: (pricing: PricingBook) => PricingBook) => void;
  setCalibration: (calibration: Calibration) => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppApi | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database | null>(null);
  const [syncMode, setSyncMode] = useState<'local' | 'supabase'>('local');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const storeRef = useRef<DataStore | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    let cancel = false;
    openStore()
      .then(async (store) => {
        if (cancel) return;
        storeRef.current = store;
        const loaded = await store.load();
        if (cancel) return;
        setDb(loaded);
        setSyncMode(store.mode);
        setSessionEmail(await store.getSessionEmail());
        hydrated.current = true;
      })
      .catch(() => {
        if (!cancel) setSyncNote('Storage did not open. Changes may not be kept.');
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current || !db || !storeRef.current) return undefined;
    const handle = setTimeout(() => {
      storeRef.current?.save(db).catch(() => setSyncNote('Could not save on this device.'));
    }, 300);
    return () => clearTimeout(handle);
  }, [db]);

  const api = useMemo<AppApi>(() => {
    const jobs = db?.jobs ?? [];
    const pricing = db?.pricing ?? {
      updatedAt: '',
      markupMode: 'markup' as const,
      markupPct: 0,
      taxPct: 0,
      taxOn: 'total' as const,
      disposalPerSquare: 0,
      laborTaperPerSquare: 0,
      laborFlatPerSquare: 0,
      laborSteepPerSquare: 0,
      unitCosts: {},
    };
    return {
      ready: db != null,
      jobs,
      pricing,
      calibration: db?.calibration ?? { up: null, savedAt: null },
      syncMode,
      sessionEmail,
      syncNote,
      updateJob: (id, recipe) => {
        setDb((current) => {
          if (!current) return current;
          return {
            ...current,
            jobs: current.jobs.map((job) => (job.id === id ? { ...recipe(job), id, updatedAt: nowIso() } : job)),
          };
        });
      },
      createJob: (name) => {
        const job = blankJob(name);
        setDb((current) => (current ? { ...current, jobs: [job, ...current.jobs] } : current));
        return job.id;
      },
      deleteJob: (id) => {
        setDb((current) => (current ? { ...current, jobs: current.jobs.filter((job) => job.id !== id) } : current));
      },
      setPricing: (recipe) => {
        setDb((current) => {
          if (!current) return current;
          return { ...current, pricing: { ...recipe(current.pricing), updatedAt: nowIso() } };
        });
      },
      setCalibration: (calibration) => {
        setDb((current) => (current ? { ...current, calibration } : current));
      },
      signIn: async (email, password) => {
        const store = storeRef.current;
        if (!store) return 'Storage is not ready yet.';
        const error = await store.signIn(email, password);
        if (error) return error;
        const loaded = await store.load();
        setDb(loaded);
        setSessionEmail(await store.getSessionEmail());
        setSyncMode(store.mode);
        return null;
      },
      signUp: async (email, password) => {
        const store = storeRef.current;
        if (!store) return 'Storage is not ready yet.';
        const error = await store.signUp(email, password);
        if (error) return error;
        const loaded = await store.load();
        setDb(loaded);
        setSessionEmail(await store.getSessionEmail());
        return null;
      },
      signOut: async () => {
        await storeRef.current?.signOut();
        setSessionEmail(null);
      },
    };
  }, [db, sessionEmail, syncMode, syncNote]);

  return <AppContext.Provider value={api}>{children}</AppContext.Provider>;
}

export function useAppState(): AppApi {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppState must be used inside AppStateProvider');
  return value;
}
