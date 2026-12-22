# ADR 16: Animated flow diagram scene

Status: Accepted (2026-12-22)

## Context
The first real use is a system design video series. Its core visual is boxes and arrows (services, queues, databases) that build up as they are explained. A static image scene (ADR 9) cannot follow the narration.

## Decision
- New scene type `flow` (schema change):
  ```json
  { "type": "flow", "heading": "…",
    "nodes": [{ "id": "producer", "label": "Producer", "sublabel": "order service", "kind": "service", "col": 0, "row": 0 }],
    "edges": [{ "from": "producer", "to": "queue", "label": "send" }],
    "packets": true }
  ```
  - `kind`: `service` (default), `queue` (message slots), `database` (cylinder), `client` (pill shape), `external` (dashed). Each kind has its own colour.
  - Layout: one row in list order by default. Optional `col`/`row` (0-based) place nodes on a grid. Empty rows and columns are dropped. 2–8 nodes.
  - Validation: unique node ids, edges must reference existing nodes, no self-arrows, no two nodes in one grid cell.
- **Speech cues** (`src/flow.ts`, pure and unit-tested):
  - A node appears when its label is spoken, in list order (the bullet rule).
  - An arrow draws itself once both ends are visible. If it has a label spoken after that, it waits for that word.
  - Packets (small dots in the source node's colour) then loop along each arrow. `"packets": false` turns them off.
- Drawn in plain SVG; no new dependency.

## Consequences
- Name each node in the narration (in the order listed) so it appears on cue. Unmentioned nodes are spread evenly through the scene.
- Arrows are straight lines between box borders; crossing arrows on dense grids are possible. Curved routing would be a later addition.
- The demo splits the old image scene: a flow scene for "A producer sends… A consumer receives…", and a short image scene (`diagram-offline.svg`) for "Neither side needs the other to be online." It uses the same recording.
