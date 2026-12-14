import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import type { Takeoff } from '../engine/types';
import { colors } from '../theme';

export function PlanSketch({ takeoff }: { takeoff: Takeoff }) {
  const { width } = useWindowDimensions();
  const layout = useMemo(() => layoutOf(takeoff, Math.min(width - 32, 560)), [takeoff, width]);
  if (!layout) return null;
  return (
    <Svg width={layout.width} height={layout.height}>
      <Rect x={0} y={0} width={layout.width} height={layout.height} fill={colors.white} rx={12} />
      {takeoff.cells.map((cell, index) => {
        const thin = cell.thin;
        const span = Math.max(0.01, layout.maxThin - layout.minThin);
        const tone = (thin - layout.minThin) / span;
        return (
          <Rect
            key={`${cell.x}-${cell.y}-${index}`}
            x={layout.x(cell.x)}
            y={layout.y(cell.y + cell.h)}
            width={Math.max(0, cell.w * layout.scale - 0.4)}
            height={Math.max(0, cell.h * layout.scale - 0.4)}
            fill={heat(tone)}
            opacity={0.9}
          />
        );
      })}
      {takeoff.project.sections.map((section, index) => (
        <Rect
          key={`s-${index}`}
          x={layout.x(section.x)}
          y={layout.y(section.y + section.h)}
          width={section.w * layout.scale}
          height={section.h * layout.scale}
          fill="none"
          stroke={colors.ink}
          strokeWidth={1.5}
        />
      ))}
      {takeoff.project.curbs.map((curb, index) => (
        <Rect
          key={`c-${index}`}
          x={layout.x(curb.x)}
          y={layout.y(curb.y + curb.h)}
          width={curb.w * layout.scale}
          height={curb.h * layout.scale}
          fill={colors.sheet}
          stroke={colors.accent}
          strokeWidth={1.5}
        />
      ))}
      {takeoff.project.drains.map((drain, index) => (
        <Circle key={`d-${index}`} cx={layout.x(drain.x)} cy={layout.y(drain.y)} r={5} fill={colors.drain} />
      ))}
      {layout.showLetters
        ? takeoff.cells
            .filter((cell) => cell.showLabel)
            .map((cell, index) => (
              <SvgText
                key={`l-${index}`}
                x={layout.x(cell.x + cell.w / 2)}
                y={layout.y(cell.y + cell.h / 2) + 4}
                fontSize={10}
                fill={colors.ink}
                textAnchor="middle"
              >
                {cell.letter}
              </SvgText>
            ))
        : null}
      {takeoff.highPoints[0] ? (
        <Circle
          cx={layout.x(takeoff.highPoints[0].x)}
          cy={layout.y(takeoff.highPoints[0].y)}
          r={4}
          fill={colors.accent}
        />
      ) : null}
    </Svg>
  );
}

function layoutOf(takeoff: Takeoff, width: number) {
  const sections = takeoff.project.sections;
  if (!sections.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const section of sections) {
    minX = Math.min(minX, section.x);
    minY = Math.min(minY, section.y);
    maxX = Math.max(maxX, section.x + section.w);
    maxY = Math.max(maxY, section.y + section.h);
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const pad = 12;
  const scale = (width - pad * 2) / spanX;
  const height = spanY * scale + pad * 2;
  const thins = takeoff.cells.map((cell) => cell.thin);
  return {
    width,
    height,
    scale,
    showLetters: scale * 4 >= 16 && takeoff.cells.length <= 500,
    minThin: thins.length ? Math.min(...thins) : 0,
    maxThin: thins.length ? Math.max(...thins) : 1,
    x: (value: number) => pad + (value - minX) * scale,
    y: (value: number) => pad + (maxY - value) * scale,
  };
}

function heat(tone: number): string {
  const u = Math.max(0, Math.min(1, tone));
  const r = Math.round(232 + (154 - 232) * u);
  const g = Math.round(220 + (61 - 220) * u);
  const b = Math.round(196 + (34 - 196) * u);
  return `rgb(${r}, ${g}, ${b})`;
}
