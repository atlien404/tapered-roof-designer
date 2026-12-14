import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text } from 'react-native';
import { priceLines } from '@/calculators/pricing';
import {
  COMPLEXITY_WASTE,
  pitchFactor,
  planeArea,
  residentialQuantities,
  type AreaMode,
  type Complexity,
} from '@/calculators/residential';
import { CostCard } from '@/components/CostCard';
import { Button, Card, Chips, NumberField, Row2, Screen, Sub, Toggle, TopBar } from '@/components/ui';
import { uid } from '@/model/defaults';
import { useAppState } from '@/state/AppState';
import { useBoundJob } from '@/state/useJob';
import { colors } from '@/theme';

export default function SteepScreen() {
  const { job, patch } = useBoundJob();
  const { pricing } = useAppState();
  const result = useMemo(() => (job ? residentialQuantities(job.residential) : null), [job]);
  if (!job || !result) {
    return (
      <Screen>
        <TopBar title="Steep slope" backTo="/" />
        <Sub>This job is not on this device.</Sub>
      </Screen>
    );
  }
  const steep = job.residential;
  const priced = priceLines({
    materials: result.lines,
    pricing,
    laborSquares: result.squares,
    laborRate: pricing.laborSteepPerSquare,
  });
  const setSteep = (change: Partial<typeof steep>) =>
    patch((current) => ({ ...current, residential: { ...current.residential, ...change } }));
  return (
    <Screen>
      <TopBar title="Steep slope" backTo={`/job/${job.id}`} />
      <Sub>
        Squares from footprint and pitch, or from an area you measured. Waste follows the roof complexity and is editable.
      </Sub>
      <Card>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>
          {result.squares.toFixed(2)} squares · {Math.round(result.areaSqFt)} sq ft
        </Text>
      </Card>
      <CostCard result={priced} heading="Steep-slope cost" />
      <Chips
        value={steep.complexity}
        onChange={(complexity: Complexity) => setSteep({ complexity, wastePct: COMPLEXITY_WASTE[complexity] })}
        options={[
          { value: 'simple', label: 'Simple 10%' },
          { value: 'typical', label: 'Typical 15%' },
          { value: 'complex', label: 'Complex 20%' },
        ]}
      />
      <NumberField label="Waste %" value={steep.wastePct} onChange={(wastePct) => setSteep({ wastePct })} />
      {steep.planes.map((plane) => (
        <Card key={plane.id}>
          <Text style={{ fontWeight: '700', color: colors.ink }}>{plane.name}</Text>
          <Sub>
            {plane.areaMode === 'footprint'
              ? `Pitch factor ${pitchFactor(plane.pitchRise).toFixed(3)} · ${Math.round(planeArea(plane))} sq ft`
              : `${Math.round(planeArea(plane))} sq ft measured`}
          </Sub>
          <Chips
            value={plane.areaMode}
            onChange={(areaMode: AreaMode) =>
              setSteep({
                planes: steep.planes.map((item) => (item.id === plane.id ? { ...item, areaMode } : item)),
              })
            }
            options={[
              { value: 'footprint', label: 'Footprint + pitch' },
              { value: 'measured', label: 'Measured area' },
            ]}
          />
          <NumberField
            label="Pitch, rise per 12"
            value={plane.pitchRise}
            onChange={(pitchRise) =>
              setSteep({ planes: steep.planes.map((item) => (item.id === plane.id ? { ...item, pitchRise } : item)) })
            }
          />
          <Button
            label="Measure this plane"
            tone="ghost"
            onPress={() =>
              router.push({ pathname: '/pitch', params: { jobId: job.id, planeId: plane.id, target: 'steep' } })
            }
          />
          {plane.areaMode === 'footprint' ? (
            <Row2>
              <NumberField
                label="Length, ft"
                value={plane.footprintLengthFt}
                onChange={(footprintLengthFt) =>
                  setSteep({
                    planes: steep.planes.map((item) => (item.id === plane.id ? { ...item, footprintLengthFt } : item)),
                  })
                }
              />
              <NumberField
                label="Width, ft"
                value={plane.footprintWidthFt}
                onChange={(footprintWidthFt) =>
                  setSteep({
                    planes: steep.planes.map((item) => (item.id === plane.id ? { ...item, footprintWidthFt } : item)),
                  })
                }
              />
            </Row2>
          ) : (
            <NumberField
              label="Measured area, sq ft"
              value={plane.measuredSqFt}
              onChange={(measuredSqFt) =>
                setSteep({ planes: steep.planes.map((item) => (item.id === plane.id ? { ...item, measuredSqFt } : item)) })
              }
            />
          )}
        </Card>
      ))}
      <Button
        label="Add roof plane"
        tone="ghost"
        onPress={() =>
          setSteep({
            planes: [
              ...steep.planes,
              {
                id: uid('plane'),
                name: `Plane ${steep.planes.length + 1}`,
                pitchRise: 6,
                areaMode: 'footprint',
                footprintLengthFt: 0,
                footprintWidthFt: 0,
                measuredSqFt: 0,
              },
            ],
          })
        }
      />
      <Card>
        <Row2>
          <NumberField label="Eaves, ft" value={steep.eaveLf} onChange={(eaveLf) => setSteep({ eaveLf })} />
          <NumberField label="Rakes, ft" value={steep.rakeLf} onChange={(rakeLf) => setSteep({ rakeLf })} />
        </Row2>
        <Row2>
          <NumberField label="Hip and ridge, ft" value={steep.hipRidgeLf} onChange={(hipRidgeLf) => setSteep({ hipRidgeLf })} />
          <NumberField label="Valleys, ft" value={steep.valleyLf} onChange={(valleyLf) => setSteep({ valleyLf })} />
        </Row2>
        <Row2>
          <NumberField label="Pipe boots" value={steep.pipeBoots} onChange={(pipeBoots) => setSteep({ pipeBoots })} />
          <NumberField label="Box vents" value={steep.boxVents} onChange={(boxVents) => setSteep({ boxVents })} />
        </Row2>
        <NumberField label="Ridge vent, ft" value={steep.ridgeVentLf} onChange={(ridgeVentLf) => setSteep({ ridgeVentLf })} />
      </Card>
      <Card>
        {result.lines.map((line) => (
          <Text key={line.id} style={{ color: colors.ink }}>
            {line.label}: {line.qty} {line.unit}
          </Text>
        ))}
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', color: colors.ink }}>Estimate rates</Text>
        <Sub>Ice-and-water eave courses default to 0. Valleys are included when you enter a length.</Sub>
        <NumberField label="Bundles per square" value={steep.bundlesPerSquare} onChange={(bundlesPerSquare) => setSteep({ bundlesPerSquare })} />
        <NumberField label="Starter, ft per bundle" value={steep.starterLfPerBundle} onChange={(starterLfPerBundle) => setSteep({ starterLfPerBundle })} />
        <NumberField label="Hip and ridge, ft per bundle" value={steep.ridgeLfPerBundle} onChange={(ridgeLfPerBundle) => setSteep({ ridgeLfPerBundle })} />
        <NumberField
          label="Underlayment, sq ft per roll"
          value={steep.underlaymentSqFtPerRoll}
          onChange={(underlaymentSqFtPerRoll) => setSteep({ underlaymentSqFtPerRoll })}
        />
        <NumberField
          label="Underlayment waste %"
          value={steep.underlaymentWastePct}
          onChange={(underlaymentWastePct) => setSteep({ underlaymentWastePct })}
        />
        <Toggle
          label="Ice and water"
          value={steep.includeIceAndWater}
          onChange={(includeIceAndWater) => setSteep({ includeIceAndWater })}
        />
        <NumberField
          label="Eave ice-and-water courses"
          value={steep.iceAndWaterEaveCourses}
          onChange={(iceAndWaterEaveCourses) => setSteep({ iceAndWaterEaveCourses })}
        />
        <NumberField
          label="Ice and water, sq ft per roll"
          value={steep.iceAndWaterRollSqFt}
          onChange={(iceAndWaterRollSqFt) => setSteep({ iceAndWaterRollSqFt })}
        />
        <NumberField
          label="Ice and water width, ft"
          value={steep.iceAndWaterWidthFt}
          onChange={(iceAndWaterWidthFt) => setSteep({ iceAndWaterWidthFt })}
        />
        <NumberField label="Drip edge piece, ft" value={steep.dripPieceFt} onChange={(dripPieceFt) => setSteep({ dripPieceFt })} />
        <Toggle label="Valley metal" value={steep.includeValleyMetal} onChange={(includeValleyMetal) => setSteep({ includeValleyMetal })} />
        <NumberField label="Valley piece, ft" value={steep.valleyPieceFt} onChange={(valleyPieceFt) => setSteep({ valleyPieceFt })} />
        <NumberField label="Ridge vent piece, ft" value={steep.ridgeVentPieceFt} onChange={(ridgeVentPieceFt) => setSteep({ ridgeVentPieceFt })} />
        <NumberField label="Shingle nails, lb per square" value={steep.nailsLbPerSquare} onChange={(nailsLbPerSquare) => setSteep({ nailsLbPerSquare })} />
        <NumberField label="Cap nails per square" value={steep.capNailsPerSquare} onChange={(capNailsPerSquare) => setSteep({ capNailsPerSquare })} />
      </Card>
    </Screen>
  );
}
