import { useLocalSearchParams } from 'expo-router';
import type { Job } from '../model/types';
import { useAppState } from './AppState';

export function useBoundJob(): {
  jobId: string;
  job: Job | null;
  patch: (recipe: (job: Job) => Job) => void;
} {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const raw = params.id;
  const jobId = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '');
  const { jobs, updateJob } = useAppState();
  const job = jobs.find((item) => item.id === jobId) ?? null;
  return {
    jobId,
    job,
    patch: (recipe) => {
      if (jobId) updateJob(jobId, recipe);
    },
  };
}
