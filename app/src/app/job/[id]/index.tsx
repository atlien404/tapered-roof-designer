import { router } from 'expo-router';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chips, Screen, Sub, TextField, TopBar } from '@/components/ui';
import { PHOTO_TAGS, type PhotoTag } from '@/model/types';
import { uid, nowIso } from '@/model/defaults';
import { pickPhoto } from '@/photos/pick';
import { useBoundJob } from '@/state/useJob';
import { colors } from '@/theme';

export default function JobScreen() {
  const { job, patch } = useBoundJob();
  if (!job) {
    return (
      <Screen>
        <TopBar title="Job" backTo="/" />
        <Sub>This job is not on this device.</Sub>
      </Screen>
    );
  }
  return (
    <Screen>
      <TopBar title={job.name} backTo="/" />
      <TextField label="Job name" value={job.name} onChange={(name) => patch((current) => ({ ...current, name }))} />
      <TextField
        label="Address"
        value={job.address}
        onChange={(address) => patch((current) => ({ ...current, address }))}
      />
      <TextField
        label="Notes"
        value={job.notes}
        multiline
        onChange={(notes) => patch((current) => ({ ...current, notes }))}
      />
      <Button label="Measurements" onPress={() => router.push(`/job/${job.id}/measure` as never)} />
      <Button label="Taper plan" tone="ghost" onPress={() => router.push(`/job/${job.id}/taper` as never)} />
      <Button label="Flat materials" tone="ghost" onPress={() => router.push(`/job/${job.id}/flat` as never)} />
      <Button label="Steep slope" tone="ghost" onPress={() => router.push(`/job/${job.id}/steep` as never)} />
      <Button
        label="Read pitch"
        tone="ghost"
        onPress={() => router.push({ pathname: '/pitch', params: { jobId: job.id, target: 'taper' } })}
      />
      <Card>
        <Text style={styles.heading}>Photos</Text>
        <Sub>Camera or library. Tag a drain, curb, damage, or overview.</Sub>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button
              label="Take photo"
              onPress={() => addPhoto(job.id, 'camera', patch)}
            />
          </View>
          <View style={styles.flex}>
            <Button label="Library" tone="ghost" onPress={() => addPhoto(job.id, 'library', patch)} />
          </View>
        </View>
        {job.photos.map((photo) => (
          <View key={photo.id} style={styles.photo}>
            <Image source={{ uri: photo.dataUrl }} style={styles.image} />
            <TextField
              label="Caption"
              value={photo.caption}
              onChange={(caption) =>
                patch((current) => ({
                  ...current,
                  photos: current.photos.map((item) => (item.id === photo.id ? { ...item, caption } : item)),
                }))
              }
            />
            <Chips
              value={photo.tag}
              onChange={(tag: PhotoTag) =>
                patch((current) => ({
                  ...current,
                  photos: current.photos.map((item) => (item.id === photo.id ? { ...item, tag } : item)),
                }))
              }
              options={PHOTO_TAGS.map((tag) => ({ value: tag.id, label: tag.label }))}
            />
            <Pressable
              onPress={() =>
                patch((current) => ({
                  ...current,
                  photos: current.photos.filter((item) => item.id !== photo.id),
                }))
              }
            >
              <Text style={styles.remove}>Remove photo</Text>
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

async function addPhoto(
  _jobId: string,
  source: 'camera' | 'library',
  patch: (recipe: (job: import('@/model/types').Job) => import('@/model/types').Job) => void,
) {
  const picked = await pickPhoto(source);
  if (!picked) return;
  if ('error' in picked) {
    Alert.alert('Photo', picked.error);
    return;
  }
  patch((current) => ({
    ...current,
    photos: [
      {
        id: uid('photo'),
        dataUrl: picked.dataUrl,
        caption: '',
        tag: 'overview',
        createdAt: nowIso(),
      },
      ...current.photos,
    ],
  }));
}

const styles = StyleSheet.create({
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  photo: { gap: 8, paddingTop: 8 },
  image: { width: '100%', height: 180, borderRadius: 12, backgroundColor: colors.line },
  remove: { color: colors.accent, fontWeight: '600' },
});
