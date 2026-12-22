// Scene transitions (F7, ADR 15). Pure functions, unit-tested in tests/transitions.test.ts.
//
// A scene keeps its speech-derived start frame. The outgoing scene stays on screen for
// `overlap` extra frames, so the two scenes overlap after the boundary: the incoming scene
// fades (or slides) in during its first `overlap` frames while the outgoing one fades (or
// slides) out. No scene starts earlier or later than ADR 8 says.

export type TransitionType = "none" | "fade" | "slide";

// How far a sliding scene moves, in px on the 1920-wide canvas.
const SLIDE_PX = 120;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
// Ease in-out (smoothstep).
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// Overlap length for the boundary between two scenes: the requested length, but never more
// than a third of either scene (short scenes stay readable).
export const overlapFrames = (requested: number, outgoingLen: number, incomingLen: number): number =>
  Math.max(0, Math.min(requested, Math.floor(outgoingLen / 3), Math.floor(incomingLen / 3)));

export type TransitionState = { opacity: number; translateX: number };

// Look of a scene at `frame` (relative to its own start), given:
// - inType/inFrames: how it enters (0 frames for the first scene or "none"),
// - outType/outFrames: how it leaves (the next scene's transition; 0 for the last scene),
// - duration: the scene's own length (it stays up outFrames longer than that).
export const transitionState = (
  frame: number,
  duration: number,
  inType: TransitionType,
  inFrames: number,
  outType: TransitionType,
  outFrames: number,
): TransitionState => {
  let opacity = 1;
  let translateX = 0;
  if (inType !== "none" && inFrames > 0 && frame < inFrames) {
    const p = ease(frame / inFrames);
    opacity *= p;
    if (inType === "slide") translateX += (1 - p) * SLIDE_PX;
  }
  if (outType !== "none" && outFrames > 0 && frame >= duration) {
    const p = ease((frame - duration) / outFrames);
    opacity *= 1 - p;
    if (outType === "slide") translateX -= p * SLIDE_PX;
  }
  return { opacity, translateX };
};
