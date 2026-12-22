import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChartScene } from "../schema";
import { theme } from "../theme";
import { SceneHeading } from "./SceneHeading";

// 2D bar and line charts in plain SVG (no chart library, ADR 9).
const W = 1600;
const H = 600;
const M = { top: 50, right: 40, bottom: 70, left: 120 }; // margins for labels
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

// Round the axis maximum up to 1, 1.5, 2, 2.5 or 5 x 10^n so ticks are readable.
const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 5, 10].find((f) => f * p >= v) ?? 10) * p;
};
// Gridlines at a round step (1, 2, 2.5 or 5 x 10^n) giving 3-5 intervals, e.g. 1500 -> 0/500/1000/1500.
const axisTicks = (max: number) => {
  const p = 10 ** Math.floor(Math.log10(max));
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map((f) => f * p);
  const step =
    steps.find((st) => Math.abs(max / st - Math.round(max / st)) < 1e-9 && max / st >= 3 && max / st <= 5) ?? max / 4;
  return Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
};
const fmt = (v: number) =>
  Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(Math.abs(v) < 10 ? 1 : 0)}`;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Chart: React.FC<{ scene: ChartScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { data, unit = "" } = scene;
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const y = (v: number) => M.top + PH - (Math.max(0, v) / max) * PH;
  const ticks = axisTicks(max);
  const axisIn = interpolate(frame, [0, fps * 0.4], [0, 1], clamp);

  const slot = PW / data.length;
  const xCenter = (i: number) => M.left + slot * (i + 0.5);
  // Thin out x labels when there are many points.
  const labelEvery = Math.ceil(data.length / 12);

  let plot: React.ReactNode;
  if (scene.kind === "bar") {
    const barW = Math.min(140, slot * 0.62);
    plot = data.map((d, i) => {
      const start = fps * 0.3 + i * Math.min(fps * 0.15, (fps * 1.2) / data.length);
      const g = interpolate(frame, [start, start + fps * 0.6], [0, 1], clamp);
      const top = y(d.value * g);
      return (
        <g key={i}>
          <rect x={xCenter(i) - barW / 2} y={top} width={barW} height={M.top + PH - top} rx={8} fill={theme.accent} />
          <text x={xCenter(i)} y={top - 14} textAnchor="middle" fontSize={30} fill={theme.text} opacity={g}>
            {fmt(d.value)}
            {unit}
          </text>
        </g>
      );
    });
  } else {
    // Line draws left to right over ~1.5 s.
    const progress = interpolate(frame, [fps * 0.3, fps * 1.8], [0, data.length - 1], clamp);
    const pts = data.map((d, i) => ({ x: xCenter(i), y: y(d.value) }));
    const shown = pts.slice(0, Math.floor(progress) + 1);
    const k = Math.floor(progress);
    if (k < pts.length - 1) {
      const f = progress - k;
      shown.push({ x: pts[k].x + (pts[k + 1].x - pts[k].x) * f, y: pts[k].y + (pts[k + 1].y - pts[k].y) * f });
    }
    const line = shown.map((p) => `${p.x},${p.y}`).join(" ");
    const area = `${shown[0].x},${M.top + PH} ${line} ${shown[shown.length - 1].x},${M.top + PH}`;
    const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
    plot = (
      <g>
        <polygon points={area} fill={theme.accent} opacity={0.12} />
        <polyline points={line} fill="none" stroke={theme.accent} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) =>
          i <= progress ? <circle key={i} cx={p.x} cy={p.y} r={9} fill={theme.background} stroke={theme.accent} strokeWidth={5} /> : null,
        )}
        {peak <= progress ? (
          <text x={pts[peak].x} y={pts[peak].y - 24} textAnchor="middle" fontSize={32} fontWeight={700} fill={theme.text}>
            {fmt(data[peak].value)}
            {unit}
          </text>
        ) : null}
      </g>
    );
  }

  return (
    <AbsoluteFill style={{ padding: `${theme.padding * 0.6}px ${theme.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={16} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "100%", fontFamily: theme.fontFamily }}>
          <g opacity={axisIn}>
            {ticks.map((t, i) => (
              <g key={i}>
                <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="#334155" strokeWidth={i === 0 ? 3 : 1.5} />
                <text x={M.left - 20} y={y(t) + 10} textAnchor="end" fontSize={28} fill={theme.muted}>
                  {fmt(t)}
                  {unit}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <text key={i} x={xCenter(i)} y={H - M.bottom + 48} textAnchor="middle" fontSize={28} fill={theme.muted}>
                  {d.label}
                </text>
              ) : null,
            )}
          </g>
          {plot}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
