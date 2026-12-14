import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { examplePricing, money, priceLines, type PricingBook } from '@/calculators/pricing';
import { residentialQuantities } from '@/calculators/residential';
import { flatQuantities } from '@/calculators/flat';
import { taperQuantityLines } from '@/calculators/taper-quote';
import { Button, Card, Chips, H1, NumberField, Screen, Sub } from '@/components/ui';
import { analyze } from '@/engine';
import { jobToEngineInput } from '@/model/project';
import { useAppState } from '@/state/AppState';
import { colors } from '@/theme';

const COST_FIELDS: { id: string; label: string }[] = [
  { id: 'taper.panel', label: 'Taper panel, each' },
  { id: 'taper.fill', label: 'Taper flat fill board' },
  { id: 'taper.base', label: 'Taper base board' },
  { id: 'taper.cricketPanel', label: 'Cricket panel' },
  { id: 'taper.cricketBoardFoot', label: 'Cricket board foot' },
  { id: 'flat.membraneRoll', label: 'Single-ply roll' },
  { id: 'flat.modbitBase', label: 'Mod-bit base roll' },
  { id: 'flat.modbitCap', label: 'Mod-bit cap roll' },
  { id: 'flat.fastener', label: 'Membrane fastener' },
  { id: 'flat.plate', label: 'Seam plate' },
  { id: 'flat.insulBoard', label: 'Flat insulation board' },
  { id: 'flat.insulFastener', label: 'Insulation fastener' },
  { id: 'flat.insulPlate', label: 'Insulation plate' },
  { id: 'flat.insulAdhesive', label: 'Insulation adhesive, gal' },
  { id: 'flat.membraneAdhesive', label: 'Bonding adhesive, gal' },
  { id: 'flat.coverBoard', label: 'Cover board' },
  { id: 'flat.edgeMetal', label: 'Edge metal piece' },
  { id: 'flat.flashing', label: 'Flashing, per ft' },
  { id: 'flat.seamTape', label: 'Seam tape roll' },
  { id: 'flat.primer', label: 'Primer, gal' },
  { id: 'flat.walkpad', label: 'Walkway pad' },
  { id: 'flat.ballast', label: 'Ballast, ton' },
  { id: 'steep.bundle', label: 'Shingle bundle' },
  { id: 'steep.starter', label: 'Starter bundle' },
  { id: 'steep.ridge', label: 'Hip and ridge bundle' },
  { id: 'steep.underlayment', label: 'Underlayment roll' },
  { id: 'steep.iceWater', label: 'Ice and water roll' },
  { id: 'steep.drip', label: 'Drip edge piece' },
  { id: 'steep.valley', label: 'Valley metal piece' },
  { id: 'steep.pipeBoot', label: 'Pipe boot' },
  { id: 'steep.boxVent', label: 'Box vent' },
  { id: 'steep.ridgeVent', label: 'Ridge vent piece' },
  { id: 'steep.nails', label: 'Shingle nails, lb' },
  { id: 'steep.capNails', label: 'Cap nail' },
];

export default function PricingScreen() {
  const { jobs, pricing, setPricing } = useAppState();
  const [jobId, setJobId] = useState(jobs[0]?.id ?? '');
  const selectedId = jobs.some((job) => job.id === jobId) ? jobId : (jobs[0]?.id ?? '');
  const job = jobs.find((item) => item.id === selectedId) ?? null;
  const preview = useMemo(() => (job ? previewJob(job, pricing) : null), [job, pricing]);

  const setCost = (id: string, value: number) => {
    setPricing((current) => ({ ...current, unitCosts: { ...current.unitCosts, [id]: value } }));
  };

  return (
    <Screen>
      <H1>My pricing</H1>
      <Sub>Your costs only. Nothing here is a supplier quote. Example numbers are labeled and replaceable.</Sub>
      {preview ? (
        <Card>
          <Text style={styles.kicker}>{job?.name}</Text>
          <Text style={styles.total}>{money(preview.taper.total + preview.flat.total)}</Text>
          <Text style={styles.meta}>Taper plus flat materials for this job. Steep slope is separate: {money(preview.steep.total)}.</Text>
          <View style={styles.split}>
            <Text style={styles.splitText}>Taper {money(preview.taper.total)}</Text>
            <Text style={styles.splitText}>Flat {money(preview.flat.total)}</Text>
            <Text style={styles.splitText}>Steep {money(preview.steep.total)}</Text>
          </View>
          <Sub>Do not add taper polyiso and flat insulation for the same roof.</Sub>
        </Card>
      ) : (
        <Sub>Create a job to see a live total.</Sub>
      )}
      {jobs.length > 1 ? (
        <Chips
          value={selectedId}
          onChange={setJobId}
          options={jobs.map((item) => ({ value: item.id, label: item.name }))}
        />
      ) : null}
      <Button
        label="Load example costs"
        tone="ghost"
        onPress={() => setPricing(() => examplePricing())}
      />
      <Card>
        <Sub>Markup adds a percent of cost. Margin is a percent of the selling price.</Sub>
        <Chips
          value={pricing.markupMode}
          onChange={(markupMode) => setPricing((current) => ({ ...current, markupMode }))}
          options={[
            { value: 'markup', label: 'Markup' },
            { value: 'margin', label: 'Margin' },
          ]}
        />
        <NumberField
          label={pricing.markupMode === 'margin' ? 'Margin %' : 'Markup %'}
          value={pricing.markupPct}
          onChange={(markupPct) => setPricing((current) => ({ ...current, markupPct }))}
        />
        <NumberField
          label="Tax %"
          value={pricing.taxPct}
          onChange={(taxPct) => setPricing((current) => ({ ...current, taxPct }))}
        />
        <Chips
          value={pricing.taxOn}
          onChange={(taxOn) => setPricing((current) => ({ ...current, taxOn }))}
          options={[
            { value: 'total', label: 'Tax on total' },
            { value: 'materials', label: 'Tax materials only' },
          ]}
        />
        <NumberField
          label="Disposal per square"
          value={pricing.disposalPerSquare}
          onChange={(disposalPerSquare) => setPricing((current) => ({ ...current, disposalPerSquare }))}
        />
        <NumberField
          label="Taper labor per square"
          value={pricing.laborTaperPerSquare}
          onChange={(laborTaperPerSquare) => setPricing((current) => ({ ...current, laborTaperPerSquare }))}
        />
        <NumberField
          label="Flat labor per square"
          value={pricing.laborFlatPerSquare}
          onChange={(laborFlatPerSquare) => setPricing((current) => ({ ...current, laborFlatPerSquare }))}
        />
        <NumberField
          label="Steep labor per square"
          value={pricing.laborSteepPerSquare}
          onChange={(laborSteepPerSquare) => setPricing((current) => ({ ...current, laborSteepPerSquare }))}
        />
      </Card>
      <Card>
        <Text style={styles.kickerDark}>Material unit costs</Text>
        {COST_FIELDS.map((field) => (
          <NumberField
            key={field.id}
            label={field.label}
            value={pricing.unitCosts[field.id] ?? 0}
            onChange={(value) => setCost(field.id, value)}
          />
        ))}
      </Card>
    </Screen>
  );
}

function previewJob(job: NonNullable<ReturnType<typeof Object>>, pricing: PricingBook) {
  const typed = job as import('@/model/types').Job;
  let taperSquares = 0;
  let taperLines: ReturnType<typeof taperQuantityLines> = [];
  if (typed.sections.length) {
    try {
      const takeoff = analyze(jobToEngineInput(typed));
      taperSquares = takeoff.squares;
      taperLines = taperQuantityLines(takeoff);
    } catch {
      taperLines = [];
    }
  }
  const flatLines = flatQuantities(typed.flat);
  const steep = residentialQuantities(typed.residential);
  return {
    taper: priceLines({
      materials: taperLines,
      pricing,
      laborSquares: taperSquares,
      laborRate: pricing.laborTaperPerSquare,
    }),
    flat: priceLines({
      materials: flatLines,
      pricing,
      laborSquares: typed.flat.areaSqFt / 100,
      laborRate: pricing.laborFlatPerSquare,
    }),
    steep: priceLines({
      materials: steep.lines,
      pricing,
      laborSquares: steep.squares,
      laborRate: pricing.laborSteepPerSquare,
    }),
  };
}

const styles = StyleSheet.create({
  kicker: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  kickerDark: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  total: { fontSize: 36, fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  split: { gap: 2 },
  splitText: { color: colors.ink, fontSize: 15 },
});
