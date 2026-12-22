# ADR 15: Scene transitions as an overlap after the boundary, without @remotion/transitions

Status: Accepted (2026-12-22)

## Context
F7 (phase 1 "Could"): simple fade or slide between scenes. Scene start frames come from the speech (ADR 8) and must not move. `@remotion/transitions` (`TransitionSeries`) overlaps scenes by shortening the timeline, which shifts every later scene earlier relative to the voice. It is also a new dependency.

## Decision
- **No new dependency.** `src/transitions.ts` (pure, unit-tested) computes opacity and a horizontal offset per frame. `Video.tsx` wraps each scene in a `SceneTransition`.
- **Overlap after the boundary:** each scene keeps its speech-derived `from`. The outgoing scene's `<Sequence>` is extended by the transition length, so during the first frames of the incoming scene both are on screen: the incoming one fades (or slides from the right) in while the outgoing one fades (or slides to the left) out. Opacities sum to 1 throughout a fade. The total length and every scene start are unchanged.
- **Length:** `durationMs` (default 400 ms), capped at a third of either scene so short scenes stay readable.
- **Settings (schema change):**
  ```json
  "transition": { "type": "fade", "durationMs": 400 }
  ```
  at file level (`type`: `none`, `fade` or `slide`; without the field: `none`, hard cuts), plus an optional per-scene `"transition": "slide"` that overrides how that scene enters.
- Scene components are unaware of transitions. Their own frame 0 is still the scene start, so enter animations and speech cues are unaffected.

## Consequences
- Transitions can be switched per project and per scene without touching timing or re-transcribing.
- A crossfade between two text-heavy slides briefly shows both (0.4 s). A "dip to background" transition would avoid that, and could be added as another `type`.
- The incoming scene's own enter animation plays during the transition; together they read as one motion.
