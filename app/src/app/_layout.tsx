import { Stack, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppStateProvider } from '@/state/AppState';

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      const saved = sessionStorage.getItem('taper-plan-route');
      if (!saved || saved === '/' || saved === '/index.html') return;
      sessionStorage.removeItem('taper-plan-route');
      router.replace(saved as never);
    } catch {
      // Private browsing can block sessionStorage.
    }
  }, []);

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
