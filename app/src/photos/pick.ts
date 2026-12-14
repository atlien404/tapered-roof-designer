import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

type Picked = { dataUrl: string } | { error: string } | null;

export async function pickPhoto(source: 'camera' | 'library'): Promise<Picked> {
  try {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted && Platform.OS !== 'web') {
        return { error: 'Camera permission is off. You can still choose a photo from the library.' };
      }
    } else if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return { error: 'Photo library permission is off.' };
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.5, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true });
    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    const dataUrl = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
    if (Platform.OS === 'web') return { dataUrl: await compressWeb(dataUrl) };
    return { dataUrl };
  } catch {
    return { error: 'Could not open the camera or library.' };
  }
}

async function compressWeb(dataUrl: string): Promise<string> {
  if (typeof document === 'undefined') return dataUrl;
  const image = await loadImage(dataUrl);
  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return dataUrl;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.7);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image'));
    image.src = src;
  });
}
