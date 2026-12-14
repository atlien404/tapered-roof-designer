import { useState } from 'react';
import { Text } from 'react-native';
import { LOCAL_ONLY_MESSAGE } from '@/data/store';
import { Button, Card, H1, Screen, Sub, TextField } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { colors } from '@/theme';

export default function SettingsScreen() {
  const { syncMode, sessionEmail, syncNote, signIn, signUp, signOut, calibration } = useAppState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Screen>
      <H1>Settings</H1>
      <Card>
        <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 16 }}>On this device</Text>
        <Sub>
          Jobs, photos, prices, and the pitch calibration are stored in this browser or phone. Nothing is uploaded unless
          you turn on an account below.
        </Sub>
        <Sub>{calibration.up ? `Pitch calibrated ${calibration.savedAt ?? ''}.` : 'Pitch is not calibrated yet.'}</Sub>
      </Card>
      <Card>
        <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 16 }}>Account</Text>
        {syncMode === 'local' ? (
          <>
            <Sub>{LOCAL_ONLY_MESSAGE}</Sub>
            <Sub>
              To turn accounts on, create a Supabase project, run supabase/migrations/001_init.sql, enable email sign-in,
              and set EXPO_PUBLIC_SUPABASE_URL plus EXPO_PUBLIC_SUPABASE_ANON_KEY before starting the app. The hosted
              test build stays local until those values are present at build time. No keys are required to use Taper Plan.
            </Sub>
          </>
        ) : sessionEmail ? (
          <>
            <Sub>Signed in as {sessionEmail}. Edits sync when you are online. The copy on this device remains.</Sub>
            <Button label="Sign out" tone="ghost" onPress={() => signOut()} />
          </>
        ) : (
          <>
            <TextField label="Email" value={email} onChange={setEmail} />
            <TextField label="Password" value={password} onChange={setPassword} />
            <Button
              label="Sign in"
              onPress={async () => setMessage(await signIn(email, password))}
            />
            <Button
              label="Create account"
              tone="ghost"
              onPress={async () => setMessage(await signUp(email, password))}
            />
          </>
        )}
        {message ? <Sub>{message}</Sub> : null}
        {syncNote ? <Sub>{syncNote}</Sub> : null}
      </Card>
      <Card>
        <Sub>
          Quantities are planning estimates. Check a tapered shop drawing before you order, and treat the phone pitch as a
          field check, not an instrument.
        </Sub>
      </Card>
    </Screen>
  );
}
