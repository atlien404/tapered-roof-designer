import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  asUpVector,
  isSteepPitch,
  layFlatDegrees,
  nearestFieldSlope,
  pitchFromDegrees,
  pitchFromRise,
  rollDegrees,
  sightElevationDegrees,
  type PitchReading,
} from '@/calculators/pitch';
import { Button, Card, Chips, H1, NumberField, Screen, Sub, Warn } from '@/components/ui';
import { defaultSeriesId, slopeLabel } from '@/engine';
import { nowIso } from '@/model/defaults';
import { useLivePitch } from '@/sensors/usePitch';
import { useAppState } from '@/state/AppState';
import { colors } from '@/theme';

export default function PitchScreen() {
  const params = useLocalSearchParams<{ jobId?: string; planeId?: string; target?: string }>();
  const { jobs, calibration, setCalibration, updateJob } = useAppState();
  const sensor = useLivePitch();
  const [mode, setMode] = useState<'lay' | 'sight'>('lay');
  const [source, setSource] = useState<'sensor' | 'manual'>('sensor');
  const [manualRise, setManualRise] = useState(6);
  const [hold, setHold] = useState<PitchReading | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const jobId = first(params.jobId) || jobs[0]?.id || '';
  const job = jobs.find((item) => item.id === jobId) ?? null;
  const planeId = first(params.planeId) || job?.residential.planes[0]?.id || '';
  const plane = job?.residential.planes.find((item) => item.id === planeId) ?? job?.residential.planes[0];

  const corrected = sensor.up ? asUpVector(sensor.up, calibration.up) : null;
  const level = calibration.up ? asUpVector(calibration.up, calibration.up) : null;
  const lay = corrected ? layFlatDegrees(corrected, level) : 0;
  const sight = corrected ? Math.max(0, sightElevationDegrees(corrected)) : 0;
  const roll = corrected ? rollDegrees(corrected) : 0;
  const sensorReady = sensor.access === 'granted' && corrected != null;
  const usingManual = source === 'manual' || !sensorReady;
  const computed = usingManual ? pitchFromRise(manualRise) : pitchFromDegrees(mode === 'lay' ? lay : sight);
  const shown = hold ?? computed;
  const snapped = nearestFieldSlope(shown.inPerFt);
  const steep = isSteepPitch(shown.risePer12);

  const status = useMemo(() => {
    if (sensor.access === 'denied') return 'Motion permission is off. Enter the pitch by hand.';
    if (sensor.access === 'unsupported') return 'This device has no motion sensor. Enter the pitch by hand.';
    if (sensor.access === 'granted' && sensor.quiet && !sensor.up) return 'No motion data yet. Enter the pitch by hand.';
    if (!calibration.up) return 'Calibrate face up on a surface you trust is level. Low slopes are only about a degree.';
    return 'Calibrated on this device. This is a planning check, not a survey.';
  }, [calibration.up, sensor.access, sensor.quiet, sensor.up]);

  const applySteep = () => {
    if (!job) return;
    const targetId = plane?.id;
    updateJob(job.id, (current) => ({
      ...current,
      residential: {
        ...current.residential,
        planes: current.residential.planes.map((item) =>
          item.id === targetId ? { ...item, pitchRise: shown.risePer12Rounded } : item,
        ),
      },
    }));
    router.navigate(`/job/${job.id}/steep` as never);
  };

  const applyTaper = () => {
    if (!job) return;
    const seriesId = defaultSeriesId(snapped) || job.design.seriesId;
    updateJob(job.id, (current) => ({
      ...current,
      design: { ...current.design, slope: snapped, seriesId },
    }));
    router.navigate(`/job/${job.id}/measure` as never);
  };

  return (
    <Screen>
      <H1>Pitch finder</H1>
      <Sub>Lay the phone on the deck, or sight along the roof with the camera. Rounded to the nearest 1/2 in 12.</Sub>
      <Card>
        <Text style={styles.readout}>{shown.label}</Text>
        <Text style={styles.figures}>
          {shown.degrees.toFixed(1)}° · {shown.percent.toFixed(1)}% · {shown.inPerFt.toFixed(2)} in/ft
        </Text>
        <Text style={styles.note}>
          {hold ? 'Held. Tap Release to follow the sensor again.' : usingManual ? 'Manual entry.' : 'Live sensor.'}
        </Text>
      </Card>
      <Chips
        value={mode}
        onChange={setMode}
        options={[
          { value: 'lay', label: 'Lay on deck' },
          { value: 'sight', label: 'Sight the edge' },
        ]}
      />
      <Chips
        value={usingManual ? 'manual' : 'sensor'}
        onChange={(value) => {
          setSource(value);
          setHold(null);
          if (value === 'manual') setManualRise(shown.risePer12);
        }}
        options={[
          { value: 'sensor', label: 'Sensor' },
          { value: 'manual', label: 'Manual' },
        ]}
      />
      {mode === 'sight' ? (
        <View style={styles.sight}>
          {cameraPermission?.granted ? <CameraView style={styles.camera} facing="back" /> : <View style={styles.camera} />}
          <View pointerEvents="none" style={styles.overlay}>
            <View style={[styles.horizon, { transform: [{ rotate: `${-roll}deg` }] }]} />
            <View style={styles.crossX} />
            <View style={styles.crossY} />
          </View>
          {!cameraPermission?.granted ? (
            <View style={styles.camButton}>
              <Button label="Enable camera" onPress={() => requestCameraPermission()} />
            </View>
          ) : null}
        </View>
      ) : null}
      {mode === 'sight' && sight === 0 && sensorReady && !usingManual ? (
        <Warn>The camera is looking down. Tilt up until the roof edge sits on the crosshair.</Warn>
      ) : null}
      <Sub>{status}</Sub>
      {sensor.access !== 'granted' ? <Button label="Enable motion sensors" onPress={sensor.enable} /> : null}
      <View style={styles.actions}>
        <Button
          label={hold ? 'Release' : 'Hold'}
          tone="ghost"
          onPress={() => setHold((current) => (current ? null : shown))}
        />
        <Button
          label={calibration.up ? 'Calibrate again' : 'Calibrate'}
          tone="ghost"
          onPress={() => {
            if (!sensor.up) return;
            setCalibration({ up: sensor.up, savedAt: nowIso() });
          }}
        />
      </View>
      <Card>
        <Sub>Manual pitch, if the sensor is blocked or you already know it.</Sub>
        <NumberField
          label="Rise per 12"
          value={usingManual ? manualRise : shown.risePer12}
          onChange={(value) => {
            setSource('manual');
            setHold(null);
            setManualRise(value);
          }}
        />
        <NumberField
          label="Degrees"
          value={usingManual ? pitchFromRise(manualRise).degrees : shown.degrees}
          onChange={(value) => {
            setSource('manual');
            setHold(null);
            setManualRise(pitchFromDegrees(value).risePer12);
          }}
        />
      </Card>
      {job && plane ? (
        <Card>
          <Sub>
            {job.name} · {plane.name}
          </Sub>
          <Button
            label={steep ? `Use ${shown.label} on ${plane.name}` : `Use ${shown.label} anyway`}
            tone={steep ? 'accent' : 'ghost'}
            onPress={applySteep}
          />
          <Button
            label={`Use ${slopeLabel(snapped)} taper slope`}
            tone={steep ? 'ghost' : 'accent'}
            onPress={applyTaper}
          />
          <Sub>
            Measured {shown.inPerFt.toFixed(2)} in/ft. The taper plan snaps to the nearest factory slope ({slopeLabel(snapped)}
            ). Under 2/12, check the taper. At 2/12 and steeper, use the shingle calculator.
          </Sub>
        </Card>
      ) : (
        <Warn>Create a job first, then send this pitch into it.</Warn>
      )}
    </Screen>
  );
}

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

const styles = StyleSheet.create({
  readout: { fontSize: 64, fontWeight: '700', color: colors.ink, letterSpacing: -1 },
  figures: { fontSize: 16, color: colors.ink },
  note: { color: colors.muted, fontSize: 13 },
  sight: { height: 280, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.ink },
  camera: { flex: 1 },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizon: { position: 'absolute', width: '140%', height: 2, backgroundColor: 'rgba(255,248,243,0.9)' },
  crossX: { position: 'absolute', width: 36, height: 3, backgroundColor: colors.accent },
  crossY: { position: 'absolute', width: 3, height: 36, backgroundColor: colors.accent },
  camButton: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  actions: { flexDirection: 'row', gap: 10 },
});
