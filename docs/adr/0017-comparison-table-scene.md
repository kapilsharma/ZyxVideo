# ADR 17: Comparison table scene

Status: Accepted (2026-12-22)

## Context
System design videos often compare options (direct call vs queue, SQL vs NoSQL). Bullets cannot show two or three options side by side.

## Decision
- New scene type `table` (schema change):
  ```json
  { "type": "table", "heading": "Direct call vs queue",
    "columns": ["", "Direct call", "Queue"],
    "rows": [["Decouples services", "✗", "✓"], ["Absorbs traffic spikes", "✗", "✓"]],
    "highlightColumn": 2 }
  ```
  - 2–4 columns, 1–7 rows. Every row must have one cell per column (validation names the row).
  - `highlightColumn` (0-based, optional) tints that column and its header, for the option being recommended.
  - A cell that is exactly ✓/✔ or ✗/✘ is shown as a large green or red mark. Any other text is plain.
- **Cues:** the header shows at the start, and each row appears when its first cell (the row label) is spoken, in order. This reuses the bullet rule (`revealFrames`).
- **Layout:** a CSS grid. The label column is wider when its header is empty. The font size fits the longest cell and the row count (26–48 px).
- Pure helpers in `src/table.ts`, unit-tested; no new dependency.

## Consequences
- Name each row label in the narration so rows appear on cue.
- Long cell text shrinks the whole table's font; keep cells short (a few words).
- The demo's s3 (previously bullets) is now a table on the same recording; s8 remains the bullets sample.
