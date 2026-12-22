import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CodeScene } from "../schema";
import { theme } from "../theme";
import { highlightLine, tokenColors } from "./highlight";
import { SceneHeading } from "./SceneHeading";

// Frame area for scenes is 1920 x (1080 - captionBand).
const PANEL_MAX_WIDTH = 1920 - theme.padding * 2;
const CHAR_WIDTH = 0.6; // monospace glyph width relative to font size

export const Code: React.FC<{ scene: CodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = scene.code.replace(/\s+$/, "").split("\n");
  const highlighted = new Set(scene.highlightLines ?? []);

  // Fit the code: shrink the font for long lines or many lines, never above 46px.
  const gutter = String(lines.length).length + 2;
  const longest = Math.max(...lines.map((l) => l.length)) + gutter;
  const availableHeight = 1080 - theme.captionBand - theme.padding * 1.2 - (scene.heading ? 150 : 0);
  const fontSize = Math.floor(
    Math.min(46, (PANEL_MAX_WIDTH - 96) / (longest * CHAR_WIDTH), (availableHeight - 96) / (lines.length * 1.5)),
  );

  const enter = spring({ frame, fps, config: { damping: 200 } });
  // Highlighted lines light up after the panel is in; others dim.
  const focus = highlighted.size
    ? interpolate(frame, [fps * 0.6, fps * 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  return (
    <AbsoluteFill style={{ padding: `${theme.padding * 0.6}px ${theme.padding}px`, justifyContent: "center" }}>
      {scene.heading ? <SceneHeading text={scene.heading} /> : null}
      <div
        style={{
          alignSelf: "flex-start",
          maxWidth: PANEL_MAX_WIDTH,
          background: theme.surface,
          borderRadius: 24,
          padding: "40px 48px",
          fontFamily: theme.monoFamily,
          fontVariantLigatures: "none", // show "=>" as typed, not as an arrow glyph
          fontSize,
          lineHeight: 1.5,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 30}px)`,
          boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
        }}
      >
        {lines.map((line, n) => {
          const isHi = highlighted.has(n + 1);
          return (
            <div
              key={n}
              style={{
                display: "flex",
                whiteSpace: "pre",
                margin: "0 -24px",
                padding: "0 24px",
                borderRadius: 8,
                background: isHi ? `rgba(56, 189, 248, ${0.16 * focus})` : "transparent",
                opacity: isHi ? 1 : 1 - 0.45 * focus,
              }}
            >
              <span style={{ color: "#475569", width: `${gutter}ch`, flexShrink: 0 }}>{n + 1}</span>
              <span>
                {highlightLine(line, scene.language).map((t, k) => (
                  <span key={k} style={{ color: tokenColors[t.kind] }}>
                    {t.text}
                  </span>
                ))}
                {line.length === 0 ? " " : null}
              </span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
