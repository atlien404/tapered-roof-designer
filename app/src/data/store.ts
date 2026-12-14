import type { Database } from '../model/types';

export interface DataStore {
  readonly mode: 'local' | 'supabase';
  load(): Promise<Database>;
  save(db: Database): Promise<void>;
  getSessionEmail(): Promise<string | null>;
  signIn(email: string, password: string): Promise<string | null>;
  signUp(email: string, password: string): Promise<string | null>;
  signOut(): Promise<void>;
}

export const LOCAL_ONLY_MESSAGE =
  'This install is local only. Jobs, photos, prices, and pitch calibration stay on this device.';
