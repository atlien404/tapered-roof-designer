import type { ExpoConfig } from 'expo/config';

const baseUrl = process.env.EXPO_BASE_URL?.trim().replace(/\/$/, '');

const config: ExpoConfig = {
  name: 'Taper Plan',
  slug: 'taper-plan',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'taperplan',
  userInterfaceStyle: 'light',
  plugins: [
    'expo-router',
    [
      'expo-sensors',
      { motionPermission: 'Taper Plan reads roof pitch from the phone motion sensors.' },
    ],
    [
      'expo-camera',
      {
        cameraPermission: 'Taper Plan uses the camera to sight a roof edge and to photograph the job.',
        recordAudioAndroid: false,
        barcodeScannerEnabled: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Taper Plan attaches photos of the roof to the job.',
        cameraPermission: 'Taper Plan uses the camera to photograph drains, curbs, and damage.',
      },
    ],
  ],
  ios: {
    supportsTablet: true,
    infoPlist: {
      NSMotionUsageDescription: 'Taper Plan reads roof pitch from the phone motion sensors.',
      NSCameraUsageDescription: 'Taper Plan uses the camera to sight a roof edge and to photograph the job.',
      NSPhotoLibraryUsageDescription: 'Taper Plan attaches photos of the roof to the job.',
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#241c16',
      foregroundImage: './assets/android-icon-foreground.png',
    },
    permissions: ['android.permission.CAMERA'],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
    name: 'Taper Plan',
    shortName: 'Taper Plan',
    description: 'Tapered roof takeoff, material quantities, and a pitch finder. Estimates stay on this device.',
    themeColor: '#241c16',
    backgroundColor: '#e7e0d4',
    display: 'standalone',
    lang: 'en',
  },
  experiments: baseUrl ? { baseUrl } : {},
};

export default config;
