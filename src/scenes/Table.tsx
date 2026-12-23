import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { TableScene } from "../schema";
import { cellTone, tableFontSize, tableRowFrames } from "../table";
import { useTheme } from "./useTheme";
import { withAlpha } from "../theme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

// Comparison table (ADR 17): header first, then each row as its label is spoken.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Table: React.FC<{ scene: TableScene; timed: TimedScene }> = ({ scene, timed }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rowFrames = tableRowFrames(scene, timed.words, timed.durationInFrames, fps);
  const layout = useLayout();
  const fontSize = tableFontSize(scene, layout.width - layout.padding * 2, layout.tableHeight, layout.tableLines);
  const headerIn = interpolate(frame, [0, fps * 0.4], [0, 1], clamp);
  const hi = scene.highlightColumn;
  const cols = scene.columns.length;
  // Label column a bit wider than the value columns when it has no header.
  const template = scene.columns[0] === "" ? `1.4fr repeat(${cols - 1}, 1fr)` : `repeat(${cols}, 1fr)`;

  const cellStyle = (c: number, header: boolean): React.CSSProperties => ({
    padding: `${fontSize * 0.45}px ${fontSize * 0.6}px`,
    textAlign: c === 0 ? "left" : "center",
    fontWeight: header || c === 0 ? 700 : 500,
    color: header ? (c === hi ? theme.accent : theme.text) : c === 0 ? theme.text : theme.textSoft,
    background: c === hi ? withAlpha(theme.accent, 0.1) : "transparent",
  });

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={24} /> : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: "100%", display: "grid", gridTemplateColumns: template, fontSize, lineHeight: 1.25 }}>
          {scene.columns.map((h, c) => (
            <div
              key={`h${c}`}
              style={{
                ...cellStyle(c, true),
                opacity: headerIn,
                borderBottom: `3px solid ${theme.muted}`,
                borderTopLeftRadius: c === hi ? 16 : 0,
                borderTopRightRadius: c === hi ? 16 : 0,
              }}
            >
              {h}
            </div>
          ))}
          {scene.rows.map((row, r) => {
            const t = interpolate(frame, [rowFrames[r], rowFrames[r] + fps * 0.35], [0, 1], clamp);
            const last = r === scene.rows.length - 1;
            return row.map((cell, c) => {
              const tone = cellTone(cell);
              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    ...cellStyle(c, false),
                    opacity: t,
                    transform: `translateY(${(1 - t) * 16}px)`,
                    borderBottom: last ? "none" : `1px solid ${theme.grid}`,
                    borderBottomLeftRadius: last && c === hi ? 16 : 0,
                    borderBottomRightRadius: last && c === hi ? 16 : 0,
                    ...(tone !== "plain" ? { color: tone === "yes" ? theme.good : theme.bad, fontWeight: 800, fontSize: fontSize * 1.15 } : {}),
                  }}
                >
                  {cell}
                </div>
              );
            });
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
