import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { axisTicks, fmt, niceMax } from "../chart-scale";
import {
  barFaces,
  barGrowth,
  cameraAngle,
  drawOrder,
  label3d,
  labelledBars,
  project,
  seriesCues,
  type Pt,
  type View,
} from "../chart3d";
import type { Chart3dScene } from "../schema";
import { useTheme } from "./useTheme";
import { seriesColor } from "../theme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

// Drawn 3D bar chart (ADR 22): oblique projection in plain SVG, no 3D engine. Drawing area
// from the layout (wide in landscape, tall in portrait).
const DEPTH_FACTOR = 0.6;

// Scale a #rrggbb colour's brightness (f < 1 darker, f > 1 lighter).
const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
};
const pts = (p: Pt[]) => p.map((q) => `${q.x},${q.y}`).join(" ");

export const Chart3d: React.FC<{ scene: Chart3dScene; timed: TimedScene }> = ({ scene, timed }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const { w: W, h: H } = layout.chart3d;
  const n = scene.categories.length;
  const m = scene.series.length;
  const unit = scene.unit ?? "";
  const max = niceMax(Math.max(...scene.series.flatMap((s) => s.values)));
  const ticks = axisTicks(max);

  // Layout that fits at every camera angle the scene can use (24..40 degrees).
  const left = 120;
  const legendRoom = 200;
  const rowD = Math.min(150, 420 / m);
  const depth = m * rowD * DEPTH_FACTOR;
  const cellW = (W - left - legendRoom - depth * Math.cos((24 * Math.PI) / 180)) / n;
  const originY = H - 70;
  const heightScale = (originY - 40 - depth * Math.sin((40 * Math.PI) / 180) - 40) / max;
  const view: View = {
    originX: left,
    originY,
    cellW,
    rowD,
    heightScale,
    angle: cameraAngle(scene.camera, frame, fps),
    depthFactor: DEPTH_FACTOR,
  };
  const back = m * rowD;
  const widthX = n * cellW;
  const bw = cellW * 0.56;
  const bd = rowD * 0.6;
  const cues = seriesCues(scene, timed.words, timed.durationInFrames, fps);
  // A back-row label needs its bar to rise ~40 px above the bars in front of it.
  const labels = labelledBars(scene.series.map((sr) => sr.values), 40 / heightScale);
  const axisIn = Math.min(1, frame / (fps * 0.4));
  const p = (x: number, y: number, z: number) => project(view, x, y, z);

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={8} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "100%", fontFamily: theme.fontFamily }}>
          <g opacity={axisIn}>
            {/* Floor */}
            <polygon points={pts([p(0, 0, 0), p(widthX, 0, 0), p(widthX, 0, back), p(0, 0, back)])} fill={theme.surface} opacity={0.55} />
            {/* Back wall gridlines and value labels */}
            {ticks.map((t, i) => {
              const y = t * heightScale;
              const a = p(0, y, back);
              const b = p(widthX, y, back);
              return (
                <g key={i}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={theme.grid} strokeWidth={i === 0 ? 2.5 : 1.2} />
                  <line x1={p(0, y, 0).x} y1={p(0, y, 0).y} x2={a.x} y2={a.y} stroke={theme.grid} strokeWidth={1} opacity={i === 0 ? 1 : 0.5} />
                  <text x={p(0, y, 0).x - 18} y={p(0, y, 0).y + 9} textAnchor="end" fontSize={26} fill={theme.muted}>
                    {fmt(t)}
                    {unit}
                  </text>
                </g>
              );
            })}
            {/* Category labels along the front edge */}
            {scene.categories.map((c, k) => {
              const q = p(k * cellW + cellW / 2, 0, 0);
              return (
                <text key={k} x={q.x} y={q.y + 42} textAnchor="middle" fontSize={26} fill={theme.muted}>
                  {c}
                </text>
              );
            })}
          </g>
          {/* Bars, back to front */}
          {drawOrder(m, n).map(([s, c]) => {
            const g = barGrowth(frame, cues[s], c, fps);
            if (g <= 0) return null;
            const h = scene.series[s].values[c] * heightScale * g;
            const x0 = c * cellW + (cellW - bw) / 2;
            const z0 = s * rowD + (rowD - bd) / 2;
            const f = barFaces(view, x0, x0 + bw, z0, z0 + bd, h);
            const color = seriesColor(theme, scene.series[s], s);
            return (
              <g key={`${s}-${c}`}>
                <polygon points={pts(f.side)} fill={shade(color, 0.62)} />
                <polygon points={pts(f.front)} fill={shade(color, 0.92)} />
                <polygon points={pts(f.top)} fill={shade(color, 1.3)} />
              </g>
            );
          })}
          {/* Value labels after all bars, so no bar covers them */}
          {drawOrder(m, n).map(([s, c]) => {
            const g = barGrowth(frame, cues[s], c, fps);
            if (g < 0.95 || !labels[s][c]) return null;
            const value = scene.series[s].values[c];
            const top = p(c * cellW + cellW / 2, value * heightScale, s * rowD + rowD / 2);
            return (
              <text key={`l${s}-${c}`} x={top.x} y={top.y - 14} textAnchor="middle" fontSize={24} fontWeight={600} fill={theme.text}>
                {label3d(value)}
                {unit}
              </text>
            );
          })}
          {/* Row names at the right end of each row */}
          {scene.series.map((sr, s) => {
            const q = p(widthX + 18, 0, s * rowD + rowD / 2);
            const shown = barGrowth(frame, cues[s], 0, fps);
            return (
              <text key={s} x={q.x} y={q.y + 8} fontSize={30} fontWeight={700} fill={seriesColor(theme, scene.series[s], s)} opacity={shown}>
                {sr.name}
              </text>
            );
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
