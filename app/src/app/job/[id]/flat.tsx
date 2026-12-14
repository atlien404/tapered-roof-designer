import { useMemo } from 'react';
import { Text } from 'react-native';
import { defaultFlatInput, flatQuantities, type Attachment, type Membrane } from '@/calculators/flat';
import { priceLines } from '@/calculators/pricing';
import { unionPerimeter } from '@/calculators/geometry';
import { CostCard } from '@/components/CostCard';
import { Button, Card, Chips, NumberField, Screen, Sub, Toggle, TopBar, Warn } from '@/components/ui';
import { roofArea } from '@/engine';
import { uid } from '@/model/defaults';
import { jobToEngineInput } from '@/model/project';
import { useAppState } from '@/state/AppState';
import { useBoundJob } from '@/state/useJob';
import { colors } from '@/theme';

const MEMBRANES: { value: Membrane; label: string }[] = [
  { value: 'tpo', label: 'TPO' },
  { value: 'pvc', label: 'PVC' },
  { value: 'epdm', label: 'EPDM' },
  { value: 'modbit', label: 'Mod-bit' },
];

export default function FlatScreen() {
  const { job, patch } = useBoundJob();
  const { pricing } = useAppState();
  const lines = useMemo(() => (job ? flatQuantities(job.flat) : []), [job]);
  if (!job) {
    return (
      <Screen>
        <TopBar title="Flat materials" backTo="/" />
        <Sub>This job is not on this device.</Sub>
      </Screen>
    );
  }
  const flat = job.flat;
  const priced = priceLines({
    materials: lines,
    pricing,
    laborSquares: flat.areaSqFt / 100,
    laborRate: pricing.laborFlatPerSquare,
  });
  const setFlat = (change: Partial<typeof flat>) => patch((current) => ({ ...current, flat: { ...current.flat, ...change } }));
  return (
    <Screen>
      <TopBar title="Flat materials" backTo={`/job/${job.id}`} />
      <Warn>Estimates only. Every coverage rate and waste factor below can be edited. Confirm them with the product data sheet.</Warn>
      {job.sections.length > 0 && flat.insulationLayers.length > 0 ? (
        <Warn>The taper plan also counts polyiso. Clear these layers if this is the same roof, so insulation is not counted twice.</Warn>
      ) : null}
      <Chips
        value={flat.membrane}
        onChange={(membrane) => {
          const next = defaultFlatInput(membrane);
          setFlat({
            ...next,
            areaSqFt: flat.areaSqFt,
            perimeterLf: flat.perimeterLf,
            flashingLf: flat.flashingLf,
            walkpadCount: flat.walkpadCount,
          });
        }}
        options={MEMBRANES}
      />
      <Chips
        value={flat.attachment}
        onChange={(attachment: Attachment) => setFlat({ attachment })}
        options={attachmentsFor(flat.membrane)}
      />
      <NumberField label="Area, sq ft" value={flat.areaSqFt} onChange={(areaSqFt) => setFlat({ areaSqFt })} />
      <NumberField label="Perimeter, ft" value={flat.perimeterLf} onChange={(perimeterLf) => setFlat({ perimeterLf })} />
      <Button
        label="Use area from the roof sections"
        tone="ghost"
        onPress={() => {
          const area = roofArea(jobToEngineInput(job));
          const perimeter = unionPerimeter(job.sections);
          setFlat({ areaSqFt: Math.round(area), perimeterLf: Math.round(perimeter) });
        }}
      />
      <CostCard result={priced} heading="Flat roof cost" />
      <Card>
        {lines.map((line) => (
          <Text key={line.id} style={{ color: colors.ink, fontSize: 15 }}>
            {line.label}: {line.qty} {line.unit}
          </Text>
        ))}
        {lines.length === 0 ? <Sub>Enter an area to see quantities.</Sub> : null}
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', color: colors.ink, fontSize: 16 }}>Estimate rates</Text>
        <Sub>Change these to match the sheet you buy. They are not hidden constants.</Sub>
        <NumberField label="Roll width, ft" value={flat.rollWidthFt} onChange={(rollWidthFt) => setFlat({ rollWidthFt })} />
        <NumberField
          label="Roll coverage, sq ft"
          hint="Gross coverage before waste for single-ply. Net square for mod-bit."
          value={flat.rollCoverageSqFt}
          onChange={(rollCoverageSqFt) => setFlat({ rollCoverageSqFt })}
        />
        <NumberField
          label="Membrane waste %"
          value={flat.membraneWastePct}
          onChange={(membraneWastePct) => setFlat({ membraneWastePct })}
        />
        <NumberField label="Side lap, ft" value={flat.lapFt} onChange={(lapFt) => setFlat({ lapFt })} />
        <NumberField
          label="Seam fastener spacing, ft"
          value={flat.seamFastenerSpacingFt}
          onChange={(seamFastenerSpacingFt) => setFlat({ seamFastenerSpacingFt })}
        />
        <NumberField
          label="Fastener waste %"
          value={flat.fastenerWastePct}
          onChange={(fastenerWastePct) => setFlat({ fastenerWastePct })}
        />
        <NumberField
          label="Insulation board, sq ft"
          value={flat.boardSqFt}
          onChange={(boardSqFt) => setFlat({ boardSqFt })}
        />
        <NumberField
          label="Insulation waste %"
          value={flat.insulationWastePct}
          onChange={(insulationWastePct) => setFlat({ insulationWastePct })}
        />
        <NumberField
          label="Fasteners per board"
          value={flat.fastenersPerBoard}
          onChange={(fastenersPerBoard) => setFlat({ fastenersPerBoard })}
        />
        <Chips
          value={flat.insulationAttach}
          onChange={(insulationAttach) => setFlat({ insulationAttach })}
          options={[
            { value: 'fasteners', label: 'Fasten insulation' },
            { value: 'adhesive', label: 'Adhere insulation' },
          ]}
        />
        {flat.insulationLayers.map((layer) => (
          <NumberField
            key={layer.id}
            label="Insulation layer, in"
            value={layer.thicknessIn}
            onChange={(thicknessIn) =>
              setFlat({
                insulationLayers: flat.insulationLayers.map((item) => (item.id === layer.id ? { ...item, thicknessIn } : item)),
              })
            }
          />
        ))}
        <Button
          label="Add insulation layer"
          tone="ghost"
          onPress={() => setFlat({ insulationLayers: [...flat.insulationLayers, { id: uid('layer'), thicknessIn: 2 }] })}
        />
        <Button
          label="Clear insulation layers"
          tone="ghost"
          onPress={() => setFlat({ insulationLayers: [] })}
        />
        <Toggle label="Cover board" value={flat.coverBoard} onChange={(coverBoard) => setFlat({ coverBoard })} />
        <NumberField label="Cover board, sq ft" value={flat.coverBoardSqFt} onChange={(coverBoardSqFt) => setFlat({ coverBoardSqFt })} />
        <NumberField label="Cover waste %" value={flat.coverWastePct} onChange={(coverWastePct) => setFlat({ coverWastePct })} />
        <Toggle label="Edge metal" value={flat.edgeMetal} onChange={(edgeMetal) => setFlat({ edgeMetal })} />
        <NumberField label="Edge waste %" value={flat.edgeWastePct} onChange={(edgeWastePct) => setFlat({ edgeWastePct })} />
        <NumberField label="Edge piece length, ft" value={flat.edgePieceFt} onChange={(edgePieceFt) => setFlat({ edgePieceFt })} />
        <NumberField label="Flashing, ft" value={flat.flashingLf} onChange={(flashingLf) => setFlat({ flashingLf })} />
        <NumberField label="Flashing waste %" value={flat.flashingWastePct} onChange={(flashingWastePct) => setFlat({ flashingWastePct })} />
        <NumberField
          label="Bonding adhesive, sq ft per gal"
          value={flat.bondingCoverageSqFtPerGal}
          onChange={(bondingCoverageSqFtPerGal) => setFlat({ bondingCoverageSqFtPerGal })}
        />
        <NumberField
          label="Insulation adhesive, sq ft per gal"
          value={flat.insulationAdhesiveCoverageSqFtPerGal}
          onChange={(insulationAdhesiveCoverageSqFtPerGal) => setFlat({ insulationAdhesiveCoverageSqFtPerGal })}
        />
        <NumberField label="Seam tape roll, ft" value={flat.seamTapeRollLf} onChange={(seamTapeRollLf) => setFlat({ seamTapeRollLf })} />
        <NumberField label="Primer, seam ft per gal" value={flat.primerLfPerGal} onChange={(primerLfPerGal) => setFlat({ primerLfPerGal })} />
        <NumberField label="Walkway pads" value={flat.walkpadCount} onChange={(walkpadCount) => setFlat({ walkpadCount })} />
        <NumberField label="Ballast, psf" value={flat.ballastPsf} onChange={(ballastPsf) => setFlat({ ballastPsf })} />
      </Card>
    </Screen>
  );
}

function attachmentsFor(membrane: Membrane): { value: Attachment; label: string }[] {
  if (membrane === 'modbit') {
    return [
      { value: 'torch', label: 'Torch' },
      { value: 'fully-adhered', label: 'Cold adhesive' },
    ];
  }
  if (membrane === 'epdm') {
    return [
      { value: 'mechanically-attached', label: 'Fastened' },
      { value: 'fully-adhered', label: 'Adhered' },
      { value: 'ballasted', label: 'Ballasted' },
    ];
  }
  return [
    { value: 'mechanically-attached', label: 'Fastened' },
    { value: 'fully-adhered', label: 'Adhered' },
  ];
}
