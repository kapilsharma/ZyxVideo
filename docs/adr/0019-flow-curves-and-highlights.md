# ADR 19: Curved arrows and path highlighting in flow diagrams

Status: Accepted (2026-12-22). Extends ADR 16.

## Context
Flow diagrams need request/response pairs (two arrows between the same nodes, which overlapped as straight lines) and a way to point at one route while explaining it ("the message goes queue → consumer").

## Decision
- **Curves** (schema change): an edge may set `"bend"` (−0.6…0.6, a share of the arrow's length, positive = bows to the left of its direction of travel). Default 0 (straight), except when an arrow runs the other way between the same two nodes: then both default to 0.25 and bow apart automatically. Arrows are quadratic Bézier curves; packets and the self-drawing animation follow the curve, and labels sit on the outside of the bow.
- **Highlights** (schema change): `"highlights": [{ "path": ["queue", "consumer"], "cue": "own pace" }]`.
  - Each step of `path` must be an existing arrow (either direction). Validation names the missing pair.
  - A highlight starts at the first word matching its `cue` that is spoken after every arrow on its path has been drawn and after the previous highlight started. If the cue is never heard, it starts 60% of the way through the remaining time.
  - While active: path arrows turn accent blue, thicker and glowing, with bold labels; packets run only on the path, faster; other nodes and arrows dim. Each highlight lasts until the next one or the end of the scene.
- Logic in `src/flow.ts` (`edgeBends`, `edgeCurve`, `bezierPoint`, `highlightCues`, `activeHighlight`), pure and unit-tested. No new dependency.

## Cost
None measurable: a few extra SVG paths per frame. Scene JSON grows by about 60 characters per highlight.

## Consequences
- Put the cue words in the narration, after the path's arrows appear.
- One highlight is shown at a time. Highlighting a single node without arrows is not supported (use a two-node path).
