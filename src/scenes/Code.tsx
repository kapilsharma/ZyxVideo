import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CodeScene } from "../schema";
import { useTheme } from "./useTheme";
import { withAlpha } from "../theme";
import { highlightLine } from "./highlight";
import { codeFontSize, codeGutter } from "../fit";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

export const Code: React.FC<{ scene: CodeScene }> = ({ scene }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  const PANEL_MAX_WIDTH = layout.width - layout.padding * 2;
  const lines = scene.code.replace(/\s+$/, "").split("\n");
  const highlighted = new Set(scene.highlightLines ?? []);

  // Fit the code: shrink the font for long lines or many lines, never above 46px (src/fit.ts).
  const gutter = codeGutter(scene.code);
  const fontSize = codeFontSize(scene, layout);

  const enter = spring({ frame, fps, config: { damping: 200 } });
  // Highlighted lines light up after the panel is in; others dim.
  const focus = highlighted.size
    ? interpolate(frame, [fps * 0.6, fps * 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, justifyContent: "center" }}>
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
          boxShadow: `0 20px 60px ${theme.shadow}`,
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
                background: isHi ? withAlpha(theme.accent, 0.16 * focus) : "transparent",
                opacity: isHi ? 1 : 1 - 0.45 * focus,
              }}
            >
              <span style={{ color: theme.lineNumber, width: `${gutter}ch`, flexShrink: 0 }}>{n + 1}</span>
              <span>
                {highlightLine(line, scene.language).map((t, k) => (
                  <span key={k} style={{ color: theme.code[t.kind] }}>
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
