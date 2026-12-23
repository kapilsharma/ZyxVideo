import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SplitPanel, SplitScene } from "../schema";
import { splitCues, type PanelCues } from "../split";
import { useTheme } from "./useTheme";
import type { TimedScene } from "../timing";
import { SceneHeading } from "./SceneHeading";
import { useLayout } from "./useLayout";

// Two panels side by side (ADR 18): before/after, pros/cons, happy path vs failure.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Panel: React.FC<{ panel: SplitPanel; cues: PanelCues; project: string; fromLeft: boolean }> = ({
  panel,
  cues,
  project,
  fromLeft,
}) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const color = { neutral: theme.accent, good: theme.good, bad: theme.bad }[panel.tone];
  const fade = (at: number) => interpolate(frame, [at, at + fps * 0.35], [0, 1], clamp);
  const shown = fade(cues.panel);
  const count = panel.items?.length ?? 0;
  const itemSize = count > 4 ? 40 : 46;

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        background: theme.surface,
        borderRadius: 24,
        borderTop: `8px solid ${color}`,
        padding: "36px 44px",
        opacity: shown,
        transform: `translateX(${(1 - shown) * (fromLeft ? -30 : 30)}px)`,
      }}
    >
      {panel.title !== undefined ? (
        <div style={{ fontSize: 52, fontWeight: 700, color, marginBottom: 28, opacity: fade(cues.title ?? cues.panel) }}>
          {panel.title}
        </div>
      ) : null}
      {panel.items ? (
        panel.items.map((item, k) => {
          const t = fade(cues.items[k]);
          return (
            <div
              key={k}
              style={{
                display: "flex",
                alignItems: "baseline",
                fontSize: itemSize,
                color: theme.text,
                marginBottom: 22,
                lineHeight: 1.25,
                opacity: t,
                transform: `translateY(${(1 - t) * 14}px)`,
              }}
            >
              <span style={{ width: 16, height: 16, borderRadius: 8, background: color, marginRight: 24, flexShrink: 0, transform: "translateY(-4px)" }} />
              {item}
            </div>
          );
        })
      ) : (
        <div style={{ height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={staticFile(`${project}/${panel.image}`)} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </div>
      )}
    </div>
  );
};

export const Split: React.FC<{ scene: SplitScene; timed: TimedScene; project: string }> = ({ scene, timed, project }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = useLayout();
  // Portrait: panels stack top and bottom (ADR 25).
  const stack = layout.stackPanels;
  const cues = splitCues(scene, timed.words, timed.durationInFrames, fps);
  const dividerIn = interpolate(frame, [cues.right.panel - fps * 0.2, cues.right.panel + fps * 0.2], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ padding: `${layout.padding * 0.6}px ${layout.padding}px`, flexDirection: "column" }}>
      {scene.heading ? <SceneHeading text={scene.heading} marginBottom={32} /> : null}
      {/* Panels size to their content (equal height) and sit centred in the space left. */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center" }}>
      <div style={{ width: "100%", display: "flex", flexDirection: stack ? "column" : "row", alignItems: "stretch", gap: scene.divider === "vs" ? 0 : 48 }}>
        <Panel panel={scene.left} cues={cues.left} project={project} fromLeft />
        {scene.divider === "vs" ? (
          <div style={{ [stack ? "height" : "width"]: 120, display: "flex", alignItems: "center", justifyContent: "center", opacity: dividerIn }}>
            <div
              style={{
                width: 88,
                height: 88,
                borderRadius: 44,
                background: theme.background,
                border: `3px solid ${theme.muted}`,
                color: theme.text,
                fontSize: 32,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              VS
            </div>
          </div>
        ) : null}
        <Panel panel={scene.right} cues={cues.right} project={project} fromLeft={false} />
      </div>
      </div>
    </AbsoluteFill>
  );
};
