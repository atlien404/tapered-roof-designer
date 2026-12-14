import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Button, Card, Chips, NumberField, Row2, Screen, Sub, TextField, Toggle, TopBar } from '@/components/ui';
import { defaultSeriesId, fieldSlopes, systemsForSlope } from '@/engine';
import { uid } from '@/model/defaults';
import type { LowSide } from '@/model/types';
import { useBoundJob } from '@/state/useJob';
import { colors } from '@/theme';

export default function MeasureScreen() {
  const { job, patch } = useBoundJob();
  const [layerThickness, setLayerThickness] = useState(1.5);
  if (!job) {
    return (
      <Screen>
        <TopBar title="Measure" backTo="/" />
        <Sub>This job is not on this device.</Sub>
      </Screen>
    );
  }
  const systems = systemsForSlope(job.design.slope);
  return (
    <Screen>
      <TopBar title="Measurements" backTo={`/job/${job.id}`} />
      <Sub>Feet from the plan origin. Add a second rectangle for an L or a T. Crickets are drawn from the curbs.</Sub>
      <Button
        label="Check slope with the phone"
        tone="ghost"
        onPress={() => router.push({ pathname: '/pitch', params: { jobId: job.id, target: 'taper' } })}
      />
      {job.sections.map((section, index) => (
        <Card key={section.id}>
          <Text style={styles.heading}>{section.name || `Section ${index + 1}`}</Text>
          <TextField
            label="Name"
            value={section.name}
            onChange={(name) => updateSection(patch, section.id, { name })}
          />
          <Row2>
            <NumberField label="Length, ft" value={section.w} onChange={(w) => updateSection(patch, section.id, { w })} />
            <NumberField label="Width, ft" value={section.h} onChange={(h) => updateSection(patch, section.id, { h })} />
          </Row2>
          <Row2>
            <NumberField label="Offset X" value={section.x} onChange={(x) => updateSection(patch, section.id, { x })} />
            <NumberField label="Offset Y" value={section.y} onChange={(y) => updateSection(patch, section.id, { y })} />
          </Row2>
          {job.sections.length > 1 ? (
            <Pressable onPress={() => patch((current) => ({ ...current, sections: current.sections.filter((item) => item.id !== section.id) }))}>
              <Text style={styles.remove}>Remove section</Text>
            </Pressable>
          ) : null}
        </Card>
      ))}
      <Button
        label="Add section"
        tone="ghost"
        onPress={() =>
          patch((current) => {
            const last = current.sections[current.sections.length - 1];
            return {
              ...current,
              sections: [
                ...current.sections,
                {
                  id: uid('sec'),
                  name: `Section ${current.sections.length + 1}`,
                  x: last ? last.x + last.w : 0,
                  y: last ? last.y : 0,
                  w: 20,
                  h: 20,
                },
              ],
            };
          })
        }
      />
      <Card>
        <Text style={styles.heading}>Drains</Text>
        {job.drains.map((drain) => (
          <Card key={drain.id}>
            <TextField label="Name" value={drain.name} onChange={(name) => updateDrain(patch, drain.id, { name })} />
            <Row2>
              <NumberField label="X" value={drain.x} onChange={(x) => updateDrain(patch, drain.id, { x })} />
              <NumberField label="Y" value={drain.y} onChange={(y) => updateDrain(patch, drain.id, { y })} />
            </Row2>
            <Row2>
              <NumberField
                label="Sump size, ft"
                value={drain.sumpSize}
                onChange={(sumpSize) => updateDrain(patch, drain.id, { sumpSize })}
              />
              <NumberField
                label="Sump depth, in"
                value={drain.sumpDepth}
                onChange={(sumpDepth) => updateDrain(patch, drain.id, { sumpDepth })}
              />
            </Row2>
            <Pressable onPress={() => patch((current) => ({ ...current, drains: current.drains.filter((item) => item.id !== drain.id) }))}>
              <Text style={styles.remove}>Remove drain</Text>
            </Pressable>
          </Card>
        ))}
        <Button
          label="Add drain"
          tone="ghost"
          onPress={() =>
            patch((current) => {
              const section = current.sections[0];
              return {
                ...current,
                drains: [
                  ...current.drains,
                  {
                    id: uid('drain'),
                    name: `D${current.drains.length + 1}`,
                    x: section ? section.x + section.w / 2 : 0,
                    y: section ? section.y + section.h / 2 : 0,
                    sumpSize: 4,
                    sumpDepth: 0.5,
                  },
                ],
              };
            })
          }
        />
      </Card>
      <Card>
        <Text style={styles.heading}>Curbs</Text>
        <Sub>A cricket is added on the upslope face. The cricket factor is below.</Sub>
        {job.curbs.map((curb) => (
          <Card key={curb.id}>
            <TextField label="Name" value={curb.name} onChange={(name) => updateCurb(patch, curb.id, { name })} />
            <Row2>
              <NumberField label="X" value={curb.x} onChange={(x) => updateCurb(patch, curb.id, { x })} />
              <NumberField label="Y" value={curb.y} onChange={(y) => updateCurb(patch, curb.id, { y })} />
            </Row2>
            <Row2>
              <NumberField label="Length" value={curb.w} onChange={(w) => updateCurb(patch, curb.id, { w })} />
              <NumberField label="Width" value={curb.h} onChange={(h) => updateCurb(patch, curb.id, { h })} />
            </Row2>
            <Pressable onPress={() => patch((current) => ({ ...current, curbs: current.curbs.filter((item) => item.id !== curb.id) }))}>
              <Text style={styles.remove}>Remove curb</Text>
            </Pressable>
          </Card>
        ))}
        <Button
          label="Add curb"
          tone="ghost"
          onPress={() =>
            patch((current) => ({
              ...current,
              curbs: [
                ...current.curbs,
                { id: uid('curb'), name: `Curb ${current.curbs.length + 1}`, x: 10, y: 10, w: 8, h: 6 },
              ],
            }))
          }
        />
      </Card>
      <Card>
        <Text style={styles.heading}>Low edge</Text>
        <Sub>Optional gutter. The roof slopes up from that side, unless a drain is lower.</Sub>
        <Chips
          value={job.lowSide ?? 'none'}
          onChange={(value) => patch((current) => ({ ...current, lowSide: value === 'none' ? null : (value as LowSide) }))}
          options={[
            { value: 'none', label: 'None' },
            { value: 'bottom', label: 'Bottom' },
            { value: 'top', label: 'Top' },
            { value: 'left', label: 'Left' },
            { value: 'right', label: 'Right' },
          ]}
        />
      </Card>
      <Card>
        <Text style={styles.heading}>Slope and R</Text>
        <Chips
          value={job.design.slope}
          onChange={(slope) =>
            patch((current) => ({
              ...current,
              design: {
                ...current.design,
                slope,
                seriesId: defaultSeriesId(slope) || current.design.seriesId,
              },
            }))
          }
          options={fieldSlopes().map((slope) => ({ value: slope.value, label: `${slope.label} in/ft` }))}
        />
        {systems.length ? (
          <Chips
            value={job.design.seriesId}
            onChange={(seriesId) => patch((current) => ({ ...current, design: { ...current.design, seriesId } }))}
            options={systems.map((system) => ({ value: system.id, label: system.name }))}
          />
        ) : (
          <Sub>No factory letter series matches this slope.</Sub>
        )}
        <Row2>
          <NumberField
            label="Minimum at drain, in"
            value={job.design.minThickness}
            onChange={(minThickness) => patch((current) => ({ ...current, design: { ...current.design, minThickness } }))}
          />
          <NumberField
            label="Waste %"
            value={job.design.wastePct}
            onChange={(wastePct) => patch((current) => ({ ...current, design: { ...current.design, wastePct } }))}
          />
        </Row2>
        <Row2>
          <NumberField
            label="R per inch"
            value={job.design.rPerInch}
            hint="Average R is thickness times this. It is not a published LTTR table."
            onChange={(rPerInch) => patch((current) => ({ ...current, design: { ...current.design, rPerInch } }))}
          />
          <NumberField
            label="Cricket factor"
            value={job.design.cricketFactor}
            hint="2 means crickets at twice the field slope."
            onChange={(cricketFactor) => patch((current) => ({ ...current, design: { ...current.design, cricketFactor } }))}
          />
        </Row2>
        <Toggle
          label="Saddles between drains"
          value={job.design.buildSaddles}
          onChange={(buildSaddles) => patch((current) => ({ ...current, design: { ...current.design, buildSaddles } }))}
        />
        <Toggle
          label="Crickets at curbs"
          value={job.design.buildCrickets}
          onChange={(buildCrickets) => patch((current) => ({ ...current, design: { ...current.design, buildCrickets } }))}
        />
        <Text style={styles.heading}>Flat base layers</Text>
        {job.design.baseLayers.map((thickness, index) => (
          <Pressable
            key={`${thickness}-${index}`}
            onPress={() =>
              patch((current) => ({
                ...current,
                design: {
                  ...current.design,
                  baseLayers: current.design.baseLayers.filter((_, layerIndex) => layerIndex !== index),
                },
              }))
            }
          >
            <Text style={styles.remove}>
              {thickness} in base · tap to remove
            </Text>
          </Pressable>
        ))}
        <NumberField label="New base layer, in" value={layerThickness} onChange={setLayerThickness} />
        <Button
          label="Add base layer"
          tone="ghost"
          onPress={() =>
            patch((current) => ({
              ...current,
              design: {
                ...current.design,
                baseLayers: layerThickness > 0 ? [...current.design.baseLayers, layerThickness] : current.design.baseLayers,
              },
            }))
          }
        />
      </Card>
      <Card>
        <Text style={styles.heading}>Scuppers</Text>
        {job.scuppers.map((scupper) => (
          <Row2 key={scupper.id}>
            <NumberField label={scupper.name + ' X'} value={scupper.x} onChange={(x) => updateScupper(patch, scupper.id, x, scupper.y)} />
            <NumberField label="Y" value={scupper.y} onChange={(y) => updateScupper(patch, scupper.id, scupper.x, y)} />
          </Row2>
        ))}
        <Button
          label="Add scupper"
          tone="ghost"
          onPress={() =>
            patch((current) => ({
              ...current,
              scuppers: [...current.scuppers, { id: uid('scupper'), name: `S${current.scuppers.length + 1}`, x: 0, y: 0 }],
            }))
          }
        />
      </Card>
      <Button label="Open taper plan" onPress={() => router.push(`/job/${job.id}/taper` as never)} />
    </Screen>
  );
}

function updateSection(
  patch: ReturnType<typeof useBoundJob>['patch'],
  id: string,
  change: Partial<{ name: string; x: number; y: number; w: number; h: number }>,
) {
  patch((current) => ({
    ...current,
    sections: current.sections.map((section) => (section.id === id ? { ...section, ...change } : section)),
  }));
}

function updateDrain(
  patch: ReturnType<typeof useBoundJob>['patch'],
  id: string,
  change: Partial<{ name: string; x: number; y: number; sumpSize: number; sumpDepth: number }>,
) {
  patch((current) => ({
    ...current,
    drains: current.drains.map((drain) => (drain.id === id ? { ...drain, ...change } : drain)),
  }));
}

function updateCurb(
  patch: ReturnType<typeof useBoundJob>['patch'],
  id: string,
  change: Partial<{ name: string; x: number; y: number; w: number; h: number }>,
) {
  patch((current) => ({
    ...current,
    curbs: current.curbs.map((curb) => (curb.id === id ? { ...curb, ...change } : curb)),
  }));
}

function updateScupper(patch: ReturnType<typeof useBoundJob>['patch'], id: string, x: number, y: number) {
  patch((current) => ({
    ...current,
    scuppers: current.scuppers.map((scupper) => (scupper.id === id ? { ...scupper, x, y } : scupper)),
  }));
}

const styles = StyleSheet.create({
  heading: { fontSize: 16, fontWeight: '700', color: colors.ink },
  remove: { color: colors.accent, fontWeight: '600', paddingVertical: 4 },
});
