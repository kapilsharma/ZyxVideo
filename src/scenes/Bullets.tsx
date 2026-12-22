import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { BulletsScene } from "../schema";
import { tokenize, wordsMatch } from "../text";
import { theme } from "../theme";
import type { SceneWord, TimedScene } from "../timing";

// When each item appears (frame, relative to the scene): at the first spoken word that
// matches one of the item's own words, in order. Items never mentioned in the narration
// are spread evenly between their neighbours.
export const revealFrames = (items: string[], words: SceneWord[], duration: number, fps: number) => {
  const lead = Math.round(fps * 0.4);
  const cues: (number | null)[] = [];
  let after = -1;
  for (const item of items) {
    const keys = tokenize(item).filter((t) => t.length >= 4);
    const hit = words.find(
      (w) => w.fromFrame > after && tokenize(w.text).some((t) => keys.some((k) => wordsMatch(t, k))),
    );
    cues.push(hit ? Math.max(0, hit.fromFrame - 4) : null);
    if (hit) after = hit.fromFrame;
  }
  // Fill gaps evenly between known neighbours. Virtual anchors: index -1 at `lead`,
  // index n at the scene end minus `lead`.
  const anchor = (i: number) =>
    i < 0 ? lead : i >= cues.length ? Math.max(lead + 1, duration - lead) : (cues[i] as number);
  return cues.map((cue, i) => {
    if (cue !== null) return cue;
    let prev = i - 1;
    while (prev >= 0 && cues[prev] === null) prev--;
    let next = i + 1;
    while (next < cues.length && cues[next] === null) next++;
    const a = anchor(prev);
    const b = anchor(next);
    return Math.round(a + ((b - a) * (i - prev)) / (next - prev));
  });
};

export const Bullets: React.FC<{ scene: BulletsScene; timed: TimedScene }> = ({ scene, timed }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reveals = revealFrames(scene.items, timed.words, timed.durationInFrames, fps);
  const headingIn = interpolate(frame, [0, fps * 0.4], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ padding: theme.padding, justifyContent: "center" }}>
      <div style={{ fontSize: 88, fontWeight: 700, color: theme.text, marginBottom: 64, opacity: headingIn }}>
        {scene.heading}
      </div>
      {scene.items.map((item, i) => {
        const t = interpolate(frame, [reveals[i], reveals[i] + fps * 0.35], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 60,
              color: theme.text,
              marginBottom: 36,
              opacity: t,
              transform: `translateX(${(1 - t) * -40}px)`,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                background: theme.accent,
                marginRight: 36,
                flexShrink: 0,
              }}
            />
            {item}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
