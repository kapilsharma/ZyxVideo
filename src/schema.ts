// The contract between scenes.json and the renderer (ADR 2).
// Do not change this file without adding an ADR in docs/adr/.
import { z } from "zod";

export const transitionTypes = ["none", "fade", "slide"] as const;

// Output shape (ADR 25): landscape 1920x1080, or portrait 1080x1920 for Shorts, Reels and LinkedIn.
export const videoFormats = ["landscape", "portrait"] as const;

// Colour presets (ADR 27, issue #3). "dark" is the original look.
export const themePresets = ["dark", "light"] as const;

// The theme colours a project may override (src/theme.ts has the full set per preset).
export const themeColorNames = ["background", "surface", "text", "muted", "accent", "good", "bad"] as const;

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "colour must be #rrggbb, e.g. \"#38bdf8\"");

const themeColorHelp: Record<(typeof themeColorNames)[number], string> = {
  background: "Behind everything.",
  surface: "Panels, code boxes and flow boxes.",
  text: "Main text.",
  muted: "Secondary text: sublabels, axis labels, arrows, words not yet spoken in captions.",
  accent: "Highlights: bullets, the spoken caption word, highlighted columns and paths, service boxes, the first chart row.",
  good: "✓ cells and \"good\" split panels.",
  bad: "✗ cells and \"bad\" split panels.",
};

export const themeSettingsSchema = z
  .object({
    preset: z.enum(themePresets).default("dark").describe("Starting colours: dark (default) or light. colors and palette change it further."),
    colors: z
      .object(Object.fromEntries(themeColorNames.map((n) => [n, hexColor.optional().describe(themeColorHelp[n])])) as Record<(typeof themeColorNames)[number], z.ZodOptional<typeof hexColor>>)
      .default({})
      .describe("Override single colours of the preset, as #rrggbb."),
    palette: z.array(hexColor).min(1).max(8).optional().describe("Chart colours in order: 3D chart rows, front first. Repeats when there are more rows."),
  })
  .describe("Colours of the video (issue #3). Omit for the original dark look.");

const sceneBase = {
  id: z.string().min(1, "id must not be empty").describe("Unique short name for the scene, e.g. \"s3\". Used by --scene."),
  narration: z.string().min(1, "narration must not be empty").describe("Exactly what you say during this scene. Must match the recording; the scene lasts as long as you take to say it."),
  // Optional: how this scene enters, overriding the file-level transition (ADR 15).
  transition: z.enum(transitionTypes).optional().describe("How this scene enters, overriding the file-level transition."),
};

export const titleSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("title").describe("Big centred title with an optional subtitle."),
  text: z.string().min(1).describe("The title."),
  subtitle: z.string().optional().describe("Smaller line under the title."),
});

export const bulletsSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("bullets").describe("Heading plus a list; each item appears when one of its words is said."),
  heading: z.string().min(1).describe("Text at the top of the scene."),
  items: z.array(z.string().min(1)).min(1, "bullets need at least one item").describe("List items, in the order you mention them."),
});

// Languages the built-in highlighter knows (src/scenes/highlight.ts). "text" = no highlighting.
export const codeLanguages = [
  "ts", "tsx", "js", "jsx", "python", "php", "java", "go", "sql", "json", "bash", "text",
] as const;

export const codeSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("code").describe("A code listing with syntax highlighting."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  language: z.enum(codeLanguages).describe("Highlighting rules; \"text\" = none."),
  code: z.string().min(1).describe("The code. Use \\n for new lines. Portrait: keep lines to about 43 characters."),
  // 1-based line numbers to emphasise.
  highlightLines: z.array(z.number().int().positive()).optional().describe("Line numbers to emphasise, counting from 1."),
});

// A picture inside the project folder (exported slide or diagram).
const imageFile = z
  .string()
  .min(1)
  .regex(/\.(png|jpe?g|webp|svg)$/i, "must be a .png, .jpg, .webp or .svg file")
  .refine((v) => !v.includes("..") && !/^([a-z]+:|\/|\\)/i.test(v), "must be a relative path inside the project folder");

export const imageSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("image").describe("A picture from the project folder (exported slide or diagram)."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  // File inside the project folder, e.g. "diagram.svg". PNG, JPG, WebP or SVG.
  src: imageFile.describe("File in the project folder, e.g. \"diagram.svg\". PNG, JPG, WebP or SVG."),
});

export const chartSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("chart").describe("2D bar or line chart."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  kind: z.enum(["bar", "line"]).describe("Bar chart or line chart (a line needs at least two points)."),
  data: z
    .array(z.object({ label: z.string(), value: z.number(), color: hexColor.optional().describe("Own colour (#rrggbb) for this bar, instead of the chart colour.") }))
    .min(1, "chart needs at least one data point")
    .describe("Points in order: { \"label\": \"10:00\", \"value\": 200 }."),
  // Shown after values, e.g. "/s" or "%".
  unit: z.string().optional().describe("Shown after values, e.g. \"/s\" or \"%\"."),
  color: hexColor.optional().describe("Own colour (#rrggbb) for this chart's bars or line, instead of the accent."),
});

export const flowNodeKinds = ["service", "queue", "database", "client", "external"] as const;

export const flowSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("flow").describe("Boxes and arrows; each box appears when its label is said."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  // Boxes. Each appears when its label is spoken. Default layout: one row, in list order.
  nodes: z
    .array(
      z.object({
        id: z.string().regex(/^[\w-]+$/, "node id: letters, digits, - or _").describe("Name used by edges and highlights."),
        label: z.string().min(1).describe("Text in the box; the box appears when you say it."),
        sublabel: z.string().optional().describe("Small second line in the box."),
        kind: z.enum(flowNodeKinds).default("service").describe("Box style: service, queue, database, client or external."),
        // Optional grid position (0-based). Defaults: col = position in the list, row = 0.
        col: z.number().int().min(0).max(5).optional().describe("Grid column, from 0. Default: position in the list."),
        row: z.number().int().min(0).max(3).optional().describe("Grid row, from 0. Default: 0."),
        color: hexColor.optional().describe("Own colour (#rrggbb) for this box's outline and the dots leaving it, instead of its kind's colour."),
      }),
    )
    .min(2, "a flow needs at least two nodes")
    .max(8, "at most 8 nodes fit on screen"),
  // Arrows. Each draws once both ends are visible (or when its label is spoken).
  edges: z
    .array(
      z.object({
        from: z.string().describe("Node id the arrow starts at."),
        to: z.string().describe("Node id the arrow points to."),
        label: z.string().optional().describe("Text on the arrow."),
        // How far the arrow bows sideways, as a share of its length (0 = straight).
        // Default: 0, or 0.25 when an arrow runs the other way between the same nodes.
        bend: z.number().min(-0.6).max(0.6).optional().describe("Sideways curve as a share of the length (0 = straight). Arrows both ways curve apart by themselves."),
      }),
    )
    .default([]),
  // Optional: light up a path when a cue is spoken; other nodes dim. Played in order.
  highlights: z
    .array(
      z.object({
        path: z.array(z.string()).min(2, "a highlighted path needs at least two nodes").describe("Node ids along existing arrows, in order."),
        cue: z.string().min(1).describe("Words in the narration that light the path."),
      }),
    )
    .default([]),
  // Small dots that travel along the arrows once drawn.
  packets: z.boolean().default(true).describe("Small dots travel along the arrows."),
});

export const tableSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("table").describe("A comparison table; each row appears when its first cell is said."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  // Header row. The first header may be "" (the row-label column).
  columns: z.array(z.string()).min(2, "a table needs at least two columns").max(4, "at most 4 columns fit").describe("Header row (2-4). The first may be \"\" for the row-label column."),
  // Each row: one cell per column. A row appears when its first cell is spoken.
  // Cells that are exactly ✓/✔ or ✗/✘ are coloured green/red.
  rows: z.array(z.array(z.string())).min(1, "a table needs at least one row").max(7, "at most 7 rows fit").describe("1-7 rows, one cell per column. ✓ and ✗ cells turn green and red."),
  // Optional: 0-based column to emphasise (e.g. the recommended option).
  highlightColumn: z.number().int().min(0).optional().describe("Column to emphasise, counting from 0."),
});

// One side of a split scene: bullet items or an image, with an optional title and tone.
const splitPanel = z
  .object({
    title: z.string().optional().describe("Panel title."),
    tone: z.enum(["neutral", "good", "bad"]).default("neutral").describe("Colour: neutral (blue), good (green) or bad (red)."),
    items: z.array(z.string().min(1)).min(1).max(6).optional().describe("1-6 bullet items. Use either items or image."),
    image: imageFile.optional().describe("A picture instead of items."),
    color: hexColor.optional().describe("Own colour (#rrggbb) for this panel, instead of its tone's colour."),
  })
  .refine((p) => (p.items ? 1 : 0) + (p.image ? 1 : 0) === 1, "a panel needs exactly one of: items, image");

export const splitSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("split").describe("Two panels side by side (stacked in portrait)."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  left: splitPanel.describe("Left (portrait: top) panel."),
  right: splitPanel.describe("Right (portrait: bottom) panel."),
  // Between the panels: a thin line, or a "VS" badge.
  divider: z.enum(["line", "vs"]).default("line").describe("Between the panels: a thin line or a \"VS\" badge."),
});

// Drawn 3D bar chart (ADR 22): one row of bars per series, rows one behind the other.
export const chart3dSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("chart3d").describe("Drawn 3D bar chart; each row appears when its name is said."),
  heading: z.string().optional().describe("Text at the top of the scene."),
  categories: z.array(z.string()).min(2, "a 3D chart needs at least two categories").max(12, "at most 12 categories fit").describe("Labels along the front (2-12; portrait: up to 5)."),
  // Front row first. Each row appears when its name is spoken.
  series: z
    .array(
      z.object({
        name: z.string().min(1).describe("Row name; the row appears when you say it."),
        values: z.array(z.number().min(0, "3D bars cannot be negative")).describe("One value per category, 0 or more."),
        color: hexColor.optional().describe("Own colour (#rrggbb) for this row, instead of the theme palette."),
      }),
    )
    .min(1)
    .max(4, "at most 4 series (rows) fit")
    .describe("1-4 rows of bars, front row first."),
  unit: z.string().optional().describe("Shown after values, e.g. \"k\"."),
  // "swing": the viewing angle moves slowly back and forth.
  camera: z.enum(["fixed", "swing"]).default("fixed").describe("\"swing\" slowly moves the viewing angle."),
});

export const sceneSchema = z.discriminatedUnion("type", [
  titleSceneSchema,
  bulletsSceneSchema,
  codeSceneSchema,
  imageSceneSchema,
  chartSceneSchema,
  flowSceneSchema,
  tableSceneSchema,
  splitSceneSchema,
  chart3dSceneSchema,
]);

export const scenesFileSchema = z
  .object({
    title: z.string().min(1).describe("Video title."),
    fps: z.literal(30).default(30).describe("Frames per second (always 30)."),
    voice: z.string().min(1).default("voice.mp3").describe("Recording in the project folder."),
    // Optional: landscape (default) or portrait (ADR 25). The --format flag of render,
    // preview and validate overrides it, so one project can come out in both shapes.
    format: z.enum(videoFormats).default("landscape").describe("landscape (1920x1080) or portrait (1080x1920, Shorts/Reels/LinkedIn). The --format flag overrides it."),
    // Optional colours (ADR 27). Omit for the original dark look.
    theme: themeSettingsSchema.optional(),
    // Optional: shorten long pauses in the recording (ADR 13). The recording itself is not changed.
    trimSilence: z
      .object({
        // Pauses longer than this are shortened to it.
        maxPauseMs: z.number().int().min(150).max(5000).default(500).describe("Pauses longer than this (ms) are shortened to it."),
        // Audio quieter than this counts as silence. Raise it (e.g. -30) for a noisy room.
        thresholdDb: z.number().min(-80).max(-10).default(-35).describe("Quieter than this counts as silence. Raise it (e.g. -30) in a noisy room."),
      })
      .optional()
      .describe("Shorten long pauses in the recording (the file itself is not changed)."),
    // Optional transition between scenes (ADR 15). Default: none (hard cut).
    transition: z
      .object({
        type: z.enum(transitionTypes).default("fade").describe("fade, slide or none."),
        durationMs: z.number().int().min(100).max(2000).default(400).describe("Length of the transition in ms."),
      })
      .default({ type: "none", durationMs: 400 })
      .describe("How scenes change. Default: hard cut."),
    // Optional caption settings (ADR 14). Omit for the defaults.
    captions: z
      .object({
        enabled: z.boolean().default(true).describe("Show captions."),
        position: z.enum(["bottom", "top"]).default("bottom").describe("Where captions sit."),
        fontSize: z.number().int().min(28).max(96).default(52).describe("Caption text size."),
        // Longest caption line in characters (42 is the usual subtitle guideline).
        maxChars: z.number().int().min(16).max(80).default(42).describe("Longest caption line in characters."),
      })
      .default({ enabled: true, position: "bottom", fontSize: 52, maxChars: 42 })
      .describe("Caption settings. Omit for the defaults."),
    scenes: z.array(sceneSchema).min(1, "add at least one scene").describe("The scenes, in order. Type { for a ready-made scene."),
  })
  .superRefine((file, ctx) => {
    const seen = new Set<string>();
    file.scenes.forEach((scene, i) => {
      if (seen.has(scene.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", i, "id"],
          message: `duplicate scene id "${scene.id}"`,
        });
      }
      seen.add(scene.id);
      if (scene.type === "code" && scene.highlightLines) {
        const lines = scene.code.split("\n").length;
        for (const n of scene.highlightLines) {
          if (n > lines) {
            ctx.addIssue({
              code: "custom",
              path: ["scenes", i, "highlightLines"],
              message: `line ${n} does not exist (code has ${lines} lines)`,
            });
          }
        }
      }
      if (scene.type === "flow") {
        const ids = new Set<string>();
        const cells = new Set<string>();
        scene.nodes.forEach((n, k) => {
          if (ids.has(n.id)) {
            ctx.addIssue({ code: "custom", path: ["scenes", i, "nodes", k, "id"], message: `duplicate node id "${n.id}"` });
          }
          ids.add(n.id);
          const cell = `${n.col ?? k},${n.row ?? 0}`;
          if (cells.has(cell)) {
            ctx.addIssue({ code: "custom", path: ["scenes", i, "nodes", k], message: `node "${n.id}" is in the same grid cell (${cell}) as another node` });
          }
          cells.add(cell);
        });
        scene.edges.forEach((e, k) => {
          for (const end of ["from", "to"] as const) {
            if (!ids.has(e[end])) {
              ctx.addIssue({ code: "custom", path: ["scenes", i, "edges", k, end], message: `no node with id "${e[end]}"` });
            }
          }
          if (e.from === e.to) {
            ctx.addIssue({ code: "custom", path: ["scenes", i, "edges", k], message: "an arrow cannot point to its own node" });
          }
        });
        const linked = (a: string, b: string) => scene.edges.some((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
        scene.highlights.forEach((h, k) => {
          h.path.forEach((id, n) => {
            if (!ids.has(id)) {
              ctx.addIssue({ code: "custom", path: ["scenes", i, "highlights", k, "path", n], message: `no node with id "${id}"` });
            } else if (n > 0 && ids.has(h.path[n - 1]) && !linked(h.path[n - 1], id)) {
              ctx.addIssue({
                code: "custom",
                path: ["scenes", i, "highlights", k, "path", n],
                message: `no arrow between "${h.path[n - 1]}" and "${id}"`,
              });
            }
          });
        });
      }
      if (scene.type === "table") {
        scene.rows.forEach((row, k) => {
          if (row.length !== scene.columns.length) {
            ctx.addIssue({
              code: "custom",
              path: ["scenes", i, "rows", k],
              message: `row ${k + 1} has ${row.length} cells, expected ${scene.columns.length} (one per column)`,
            });
          }
        });
        if (scene.highlightColumn !== undefined && scene.highlightColumn >= scene.columns.length) {
          ctx.addIssue({
            code: "custom",
            path: ["scenes", i, "highlightColumn"],
            message: `column ${scene.highlightColumn} does not exist (table has ${scene.columns.length} columns, counting from 0)`,
          });
        }
      }
      if (scene.type === "chart3d") {
        scene.series.forEach((sr, k) => {
          if (sr.values.length !== scene.categories.length) {
            ctx.addIssue({
              code: "custom",
              path: ["scenes", i, "series", k, "values"],
              message: `series "${sr.name}" has ${sr.values.length} values, expected ${scene.categories.length} (one per category)`,
            });
          }
        });
      }
      if (scene.type === "chart" && scene.kind === "line" && scene.data.length < 2) {
        ctx.addIssue({ code: "custom", path: ["scenes", i, "data"], message: "a line chart needs at least two points" });
      }
    });
  });

export type TitleScene = z.infer<typeof titleSceneSchema>;
export type BulletsScene = z.infer<typeof bulletsSceneSchema>;
export type CodeScene = z.infer<typeof codeSceneSchema>;
export type ImageScene = z.infer<typeof imageSceneSchema>;
export type ChartScene = z.infer<typeof chartSceneSchema>;
export type FlowScene = z.infer<typeof flowSceneSchema>;
export type TableScene = z.infer<typeof tableSceneSchema>;
export type SplitScene = z.infer<typeof splitSceneSchema>;
export type Chart3dScene = z.infer<typeof chart3dSceneSchema>;
export type SplitPanel = SplitScene["left"];
export type FlowNode = FlowScene["nodes"][number];
export type FlowNodeKind = (typeof flowNodeKinds)[number];
export type CodeLanguage = (typeof codeLanguages)[number];
export type CaptionSettings = ScenesFile["captions"];
export type Scene = z.infer<typeof sceneSchema>;
export type ScenesFile = z.infer<typeof scenesFileSchema>;
export type VideoFormat = (typeof videoFormats)[number];
export type ThemePreset = (typeof themePresets)[number];
export type ThemeSettings = z.infer<typeof themeSettingsSchema>;
