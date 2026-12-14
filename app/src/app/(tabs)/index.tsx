import { router } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, Text } from 'react-native';
import { Button, Card, H1, Screen, Sub } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { colors } from '@/theme';

export default function JobsScreen() {
  const { ready, jobs, createJob, deleteJob } = useAppState();
  return (
    <Screen>
      <H1>Taper Plan</H1>
      <Sub>Jobs, photos, and prices stay on this device.</Sub>
      <InstallHint />
      <Button
        label="New job"
        onPress={() => {
          const id = createJob();
          router.push(`/job/${id}` as never);
        }}
      />
      {!ready ? <Sub>Loading saved jobs…</Sub> : null}
      {ready && jobs.length === 0 ? <Sub>No jobs yet. Create one for a roof you are pricing.</Sub> : null}
      {jobs.map((job) => (
        <Pressable key={job.id} onPress={() => router.push(`/job/${job.id}` as never)}>
          <Card>
            <Text style={styles.name}>{job.name}</Text>
            <Text style={styles.address}>{job.address || 'No address yet'}</Text>
            <Text style={styles.meta}>
              {job.photos.length} photo{job.photos.length === 1 ? '' : 's'}
              {job.notes ? ` · ${job.notes}` : ''}
            </Text>
            <Pressable
              onPress={() =>
                Alert.alert('Delete job', `Delete ${job.name}? Photos on this device go with it.`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => deleteJob(job.id) },
                ])
              }
              hitSlop={8}
            >
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

function InstallHint() {
  if (!showInstallHint()) return null;
  return (
    <Card>
      <Text style={styles.name}>Add to Home Screen</Text>
      <Sub>iPhone: Share, then Add to Home Screen. Android: browser menu, then Install app or Add to Home screen.</Sub>
    </Card>
  );
}

function showInstallHint(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
  return !standalone;
}

const styles = StyleSheet.create({
  name: { fontSize: 18, fontWeight: '700', color: colors.ink },
  address: { color: colors.muted, fontSize: 15 },
  meta: { color: colors.muted, fontSize: 13 },
  delete: { color: colors.accent, fontSize: 14, fontWeight: '600', paddingTop: 4 },
});
