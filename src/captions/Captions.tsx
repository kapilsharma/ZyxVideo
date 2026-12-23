// Word-synced burned-in captions (F4). Text is the script narration, timed by the
// recording (ADR 10); lines come from src/caption-pages.ts (ADR 14).
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { paginate } from "../caption-pages";
import { captionLineChars } from "../format";
import { useLayout } from "../scenes/useLayout";
import type { CaptionSettings } from "../schema";
import { useTheme } from "../scenes/useTheme";
import type { Word } from "../words";

export const Captions: React.FC<{ words: Word[]; settings: CaptionSettings }> = ({ words, settings }) => {
  const theme = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;
  const layout = useLayout();
  // Never longer than fits on one line of the caption box (portrait is narrower, ADR 25).
  const maxChars = captionLineChars(settings.maxChars, settings.fontSize, layout);
  const pages = useMemo(() => paginate(words, { maxChars }), [words, maxChars]);

  if (!settings.enabled) return null;
  const page = pages.find((p) => p.startMs <= nowMs && nowMs < p.endMs);
  if (!page) return null;

  const top = settings.position === "top";
  return (
    <AbsoluteFill
      style={{
        justifyContent: top ? "flex-start" : "flex-end",
        alignItems: "center",
        padding: top ? `${layout.captionGapTop}px 0 0` : `0 0 ${layout.captionGapBottom}px`,
      }}
    >
      <div
        style={{
          maxWidth: layout.captionMaxWidth,
          padding: "14px 32px",
          borderRadius: 16,
          background: theme.captionBackground,
          fontSize: settings.fontSize,
          fontWeight: 600,
          lineHeight: 1.3,
          textAlign: "center",
        }}
      >
        {page.words.map((w, i) => {
          const spoken = w.startMs <= nowMs;
          const next = page.words[i + 1]?.startMs ?? page.endMs;
          const active = spoken && nowMs < Math.max(w.endMs, Math.min(next, w.endMs + 200));
          return (
            <span key={i} style={{ color: active ? theme.captionActive : spoken ? theme.captionText : theme.captionMuted }}>
              {i > 0 ? " " : ""}
              {w.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
