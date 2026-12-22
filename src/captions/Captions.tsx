// Word-synced burned-in captions (F4). Words come from words.json (what was actually said).
import { createTikTokStyleCaptions, type TikTokPage } from "@remotion/captions";
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import type { Word } from "../words";

// Words closer together than this share one caption line.
const COMBINE_MS = 1400;
// A caption stays up this long after its last word ends.
const HOLD_MS = 500;

export const Captions: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;

  const pages = useMemo<TikTokPage[]>(
    () =>
      createTikTokStyleCaptions({
        // Leading spaces tell the helper where words start.
        captions: words.map((w, i) => ({
          text: (i === 0 ? "" : " ") + w.text,
          startMs: w.startMs,
          endMs: w.endMs,
          timestampMs: null,
          confidence: null,
          // Start a new caption line after each sentence.
          pageBreakAfter: /[.!?]$/.test(w.text),
        })),
        combineTokensWithinMilliseconds: COMBINE_MS,
        breakOnSilenceAfterMilliseconds: 600,
      }).pages,
    [words],
  );

  const page = [...pages].reverse().find((p) => p.startMs <= nowMs);
  if (!page) return null;
  const lastEnd = page.tokens[page.tokens.length - 1].toMs;
  if (nowMs > lastEnd + HOLD_MS) return null;

  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 60 }}>
      <div
        style={{
          maxWidth: 1600,
          padding: "16px 32px",
          borderRadius: 16,
          background: "rgba(2, 6, 23, 0.78)",
          fontSize: 52,
          fontWeight: 600,
          lineHeight: 1.3,
          textAlign: "center",
          whiteSpace: "pre-wrap",
        }}
      >
        {page.tokens.map((t, i) => {
          const spoken = t.fromMs <= nowMs;
          const active = spoken && nowMs < t.toMs;
          return (
            <span
              key={i}
              style={{ color: active ? theme.accent : spoken ? theme.text : theme.muted }}
            >
              {t.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
