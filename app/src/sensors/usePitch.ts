import { useCallback, useEffect, useRef, useState } from 'react';
import type { Vec } from '../calculators/pitch';
import { smoothVector } from '../calculators/pitch';
import { requestMotionAccess, subscribeMotion, type MotionAccess } from './subscribe';

export function useLivePitch() {
  const [access, setAccess] = useState<MotionAccess | 'unknown'>('unknown');
  const [up, setUp] = useState<Vec | null>(null);
  const [quiet, setQuiet] = useState(false);
  const smooth = useRef<Vec | null>(null);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  useEffect(() => {
    if (access !== 'granted' || up) return undefined;
    const timer = setTimeout(() => setQuiet(true), 2500);
    return () => clearTimeout(timer);
  }, [access, up]);

  const enable = useCallback(async () => {
    setQuiet(false);
    const result = await requestMotionAccess();
    setAccess(result);
    if (result !== 'granted') return;
    stop.current?.();
    smooth.current = null;
    stop.current = subscribeMotion((sample) => {
      smooth.current = smoothVector(smooth.current, sample, 0.18);
      setUp({ ...smooth.current });
    });
  }, []);

  return { access, up, quiet, enable };
}
