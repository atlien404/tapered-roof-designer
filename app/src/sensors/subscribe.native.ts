import { Accelerometer } from 'expo-sensors';
import { Platform } from 'react-native';
import type { Vec } from '../calculators/pitch';
import type { MotionAccess } from './subscribe';

export async function requestMotionAccess(): Promise<MotionAccess> {
  try {
    const available = await Accelerometer.isAvailableAsync();
    if (!available) return 'unsupported';
    const current = await Accelerometer.getPermissionsAsync();
    if (current.granted) return 'granted';
    const asked = await Accelerometer.requestPermissionsAsync();
    return asked.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export function subscribeMotion(onSample: (sample: Vec) => void): () => void {
  Accelerometer.setUpdateInterval(100);
  const subscription = Accelerometer.addListener(({ x, y, z }) => {
    // Apple's accelerometer points with gravity (z is about -1 face up). Android points up.
    const sign = Platform.OS === 'ios' ? -1 : 1;
    onSample({ x: x * sign, y: y * sign, z: z * sign });
  });
  return () => subscription.remove();
}
