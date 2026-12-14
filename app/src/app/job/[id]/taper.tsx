import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { priceLines } from '@/calculators/pricing';
import { taperQuantityLines } from '@/calculators/taper-quote';
import { CostCard } from '@/components/CostCard';
import { PlanSketch } from '@/components/PlanSketch';
import { Card, Screen, Sub, TopBar, Warn } from '@/components/ui';
import { analyze, formatInchesShort, formatNumber, slopeLabel } from '@/engine';
import { jobToEngineInput } from '@/model/project';
import { useAppState } from '@/state/AppState';
import { useBoundJob } from '@/state/useJob';
import { colors } from '@/theme';

export default function TaperScreen() {
  const { job } = useBoundJob();
  const { pricing } = useAppState();
  const signature = job
    ? JSON.stringify({
        sections: job.sections,
        drains: job.drains,
        scuppers: job.scuppers,
        curbs: job.curbs,
        lowSide: job.lowSide,
        design: job.design,
      })
    : '';
  const takeoff = useMemo(() => {
    if (!job || !job.sections.length) return null;
    try {
      return analyze(jobToEngineInput(job));
    } catch {
      return null;
    }
    // signature tracks the geometry without pulling photos into the calculation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  if (!job) {
    return (
      <Screen>
        <TopBar title="Taper plan" backTo="/" />
        <Sub>This job is not on this device.</Sub>
      </Screen>
    );
  }

  const lines = takeoff ? taperQuantityLines(takeoff) : [];
  const priced = priceLines({
    materials: lines,
    pricing,
    laborSquares: takeoff?.squares ?? 0,
    laborRate: pricing.laborTaperPerSquare,
  });

  return (
    <Screen>
      <TopBar title="Taper plan" backTo={`/job/${job.id}`} />
      <Sub>
        Planning estimate from the same layout engine as the web planner. Waste is {job.design.wastePct}% and R uses{' '}
        {job.design.rPerInch} per inch.
      </Sub>
      {!takeoff ? <Warn>Add a roof section, then a drain or a low edge.</Warn> : null}
      {takeoff?.warnings.map((warning) => (
        <Warn key={warning}>{warning}</Warn>
      ))}
      {takeoff ? (
        <>
          <PlanSketch takeoff={takeoff} />
          <View style={styles.stats}>
            <Stat label="Area" value={`${formatNumber(takeoff.area, 0)} sf`} />
            <Stat label="Squares" value={formatNumber(takeoff.squares, 2)} />
            <Stat label="Avg thickness" value={formatInchesShort(takeoff.avgThickness)} />
            <Stat label="Average R" value={formatNumber(takeoff.avgR, 1)} />
            <Stat label="High point" value={formatInchesShort(takeoff.maxThickness)} />
            <Stat label="Edge" value={takeoff.maxPerimeter ? formatInchesShort(takeoff.maxPerimeter.t) : '—'} />
            <Stat label="At drain" value={formatInchesShort(takeoff.minDesign)} />
            <Stat label="Slope" value={slopeLabel(job.design.slope)} />
          </View>
          <CostCard result={priced} heading="Taper cost" />
          <Card>
            <Text style={styles.heading}>Panels</Text>
            {takeoff.panels.map((panel) => (
              <Text key={panel.letter} style={styles.line}>
                {panel.letter} {panel.min}–{panel.max} in · net {formatNumber(panel.net, 1)} · order {panel.order}
                {panel.bundles ? ` · ${panel.bundles} bundles` : ''}
              </Text>
            ))}
            {takeoff.fillBoards.map((board) => (
              <Text key={`fill-${board.thickness}`} style={styles.line}>
                Flat fill {board.thickness} in · order {board.orderSheets}
              </Text>
            ))}
            {takeoff.baseBoards.map((board) => (
              <Text key={`base-${board.thickness}`} style={styles.line}>
                Base {board.thickness} in · order {board.orderSheets}
              </Text>
            ))}
            {takeoff.cricket.items.map((item) => (
              <Text key={item.name} style={styles.line}>
                {item.name} · peak {formatInchesShort(item.peak)} · {formatNumber(item.length, 1)} × {formatNumber(item.width, 1)} ft
              </Text>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    width: '47%',
    backgroundColor: colors.sheet,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
  },
  statLabel: { color: colors.muted, fontSize: 12 },
  statValue: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  heading: { fontSize: 16, fontWeight: '700', color: colors.ink },
  line: { color: colors.ink, fontSize: 14, lineHeight: 20 },
});
