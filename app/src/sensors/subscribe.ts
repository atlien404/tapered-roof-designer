import type { Vec } from '../calculators/pitch';
import { upVectorFromOrientation } from '../calculators/pitch';

export type MotionAccess = 'granted' | 'denied' | 'unsupported';

type PermissionCtor = { requestPermission?: () => Promise<string> };

export async function requestMotionAccess(): Promise<MotionAccess> {
  if (typeof window === 'undefined') return 'unsupported';
  const motion = (window as unknown as { DeviceMotionEvent?: PermissionCtor }).DeviceMotionEvent;
  const orientation = (window as unknown as { DeviceOrientationEvent?: PermissionCtor }).DeviceOrientationEvent;
  if (!motion && !orientation) return 'unsupported';
  const asks: Promise<string>[] = [];
  if (typeof orientation?.requestPermission === 'function') asks.push(orientation.requestPermission());
  if (typeof motion?.requestPermission === 'function' && motion.requestPermission !== orientation?.requestPermission) {
    asks.push(motion.requestPermission());
  }
  if (!asks.length) return 'granted';
  try {
    const results = await Promise.all(asks);
    return results.every((result) => result === 'granted') ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export function subscribeMotion(onSample: (sample: Vec) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let sawOrientation = false;
  const onOrientation = (event: DeviceOrientationEvent) => {
    if (event.beta == null || event.gamma == null) return;
    sawOrientation = true;
    onSample(upVectorFromOrientation(event.beta, event.gamma));
  };
  const onMotion = (event: DeviceMotionEvent) => {
    if (sawOrientation) return;
    const gravity = event.accelerationIncludingGravity;
    if (!gravity || gravity.x == null || gravity.y == null || gravity.z == null) return;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const sign = ios ? -1 : 1;
    onSample({ x: gravity.x * sign, y: gravity.y * sign, z: gravity.z * sign });
  };
  window.addEventListener('deviceorientation', onOrientation);
  window.addEventListener('devicemotion', onMotion);
  return () => {
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);
  };
}
