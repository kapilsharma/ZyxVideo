// The contract between scenes.json and the renderer (ADR 2).
// Do not change this file without adding an ADR in docs/adr/.
import { z } from "zod";

export const transitionTypes = ["none", "fade", "slide"] as const;

// Output shape (ADR 25): landscape 1920x1080, or portrait 1080x1920 for Shorts, Reels and LinkedIn.
export const videoFormats = ["landscape", "portrait"] as const;

const sceneBase = {
  id: z.string().min(1, "id must not be empty"),
  narration: z.string().min(1, "narration must not be empty"),
  // Optional: how this scene enters, overriding the file-level transition (ADR 15).
  transition: z.enum(transitionTypes).optional(),
};

export const titleSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("title"),
  text: z.string().min(1),
  subtitle: z.string().optional(),
});

export const bulletsSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("bullets"),
  heading: z.string().min(1),
  items: z.array(z.string().min(1)).min(1, "bullets need at least one item"),
});

// Languages the built-in highlighter knows (src/scenes/highlight.ts). "text" = no highlighting.
export const codeLanguages = [
  "ts", "tsx", "js", "jsx", "python", "php", "java", "go", "sql", "json", "bash", "text",
] as const;

export const codeSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("code"),
  heading: z.string().optional(),
  language: z.enum(codeLanguages),
  code: z.string().min(1),
  // 1-based line numbers to emphasise.
  highlightLines: z.array(z.number().int().positive()).optional(),
});

// A picture inside the project folder (exported slide or diagram).
const imageFile = z
  .string()
  .min(1)
  .regex(/\.(png|jpe?g|webp|svg)$/i, "must be a .png, .jpg, .webp or .svg file")
  .refine((v) => !v.includes("..") && !/^([a-z]+:|\/|\\)/i.test(v), "must be a relative path inside the project folder");

export const imageSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("image"),
  heading: z.string().optional(),
  // File inside the project folder, e.g. "diagram.svg". PNG, JPG, WebP or SVG.
  src: imageFile,
});

export const chartSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("chart"),
  heading: z.string().optional(),
  kind: z.enum(["bar", "line"]),
  data: z
    .array(z.object({ label: z.string(), value: z.number() }))
    .min(1, "chart needs at least one data point"),
  // Shown after values, e.g. "/s" or "%".
  unit: z.string().optional(),
});

export const flowNodeKinds = ["service", "queue", "database", "client", "external"] as const;

export const flowSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("flow"),
  heading: z.string().optional(),
  // Boxes. Each appears when its label is spoken. Default layout: one row, in list order.
  nodes: z
    .array(
      z.object({
        id: z.string().regex(/^[\w-]+$/, "node id: letters, digits, - or _"),
        label: z.string().min(1),
        sublabel: z.string().optional(),
        kind: z.enum(flowNodeKinds).default("service"),
        // Optional grid position (0-based). Defaults: col = position in the list, row = 0.
        col: z.number().int().min(0).max(5).optional(),
        row: z.number().int().min(0).max(3).optional(),
      }),
    )
    .min(2, "a flow needs at least two nodes")
    .max(8, "at most 8 nodes fit on screen"),
  // Arrows. Each draws once both ends are visible (or when its label is spoken).
  edges: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
        label: z.string().optional(),
        // How far the arrow bows sideways, as a share of its length (0 = straight).
        // Default: 0, or 0.25 when an arrow runs the other way between the same nodes.
        bend: z.number().min(-0.6).max(0.6).optional(),
      }),
    )
    .default([]),
  // Optional: light up a path when a cue is spoken; other nodes dim. Played in order.
  highlights: z
    .array(
      z.object({
        path: z.array(z.string()).min(2, "a highlighted path needs at least two nodes"),
        cue: z.string().min(1),
      }),
    )
    .default([]),
  // Small dots that travel along the arrows once drawn.
  packets: z.boolean().default(true),
});

export const tableSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("table"),
  heading: z.string().optional(),
  // Header row. The first header may be "" (the row-label column).
  columns: z.array(z.string()).min(2, "a table needs at least two columns").max(4, "at most 4 columns fit"),
  // Each row: one cell per column. A row appears when its first cell is spoken.
  // Cells that are exactly ✓/✔ or ✗/✘ are coloured green/red.
  rows: z.array(z.array(z.string())).min(1, "a table needs at least one row").max(7, "at most 7 rows fit"),
  // Optional: 0-based column to emphasise (e.g. the recommended option).
  highlightColumn: z.number().int().min(0).optional(),
});

// One side of a split scene: bullet items or an image, with an optional title and tone.
const splitPanel = z
  .object({
    title: z.string().optional(),
    tone: z.enum(["neutral", "good", "bad"]).default("neutral"),
    items: z.array(z.string().min(1)).min(1).max(6).optional(),
    image: imageFile.optional(),
  })
  .refine((p) => (p.items ? 1 : 0) + (p.image ? 1 : 0) === 1, "a panel needs exactly one of: items, image");

export const splitSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("split"),
  heading: z.string().optional(),
  left: splitPanel,
  right: splitPanel,
  // Between the panels: a thin line, or a "VS" badge.
  divider: z.enum(["line", "vs"]).default("line"),
});

// Drawn 3D bar chart (ADR 22): one row of bars per series, rows one behind the other.
export const chart3dSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("chart3d"),
  heading: z.string().optional(),
  categories: z.array(z.string()).min(2, "a 3D chart needs at least two categories").max(12, "at most 12 categories fit"),
  // Front row first. Each row appears when its name is spoken.
  series: z
    .array(z.object({ name: z.string().min(1), values: z.array(z.number().min(0, "3D bars cannot be negative")) }))
    .min(1)
    .max(4, "at most 4 series (rows) fit"),
  unit: z.string().optional(),
  // "swing": the viewing angle moves slowly back and forth.
  camera: z.enum(["fixed", "swing"]).default("fixed"),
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
    title: z.string().min(1),
    fps: z.literal(30).default(30),
    voice: z.string().min(1).default("voice.mp3"),
    // Optional: landscape (default) or portrait (ADR 25). The --format flag of render,
    // preview and validate overrides it, so one project can come out in both shapes.
    format: z.enum(videoFormats).default("landscape"),
    // Optional: shorten long pauses in the recording (ADR 13). The recording itself is not changed.
    trimSilence: z
      .object({
        // Pauses longer than this are shortened to it.
        maxPauseMs: z.number().int().min(150).max(5000).default(500),
        // Audio quieter than this counts as silence. Raise it (e.g. -30) for a noisy room.
        thresholdDb: z.number().min(-80).max(-10).default(-35),
      })
      .optional(),
    // Optional transition between scenes (ADR 15). Default: none (hard cut).
    transition: z
      .object({
        type: z.enum(transitionTypes).default("fade"),
        durationMs: z.number().int().min(100).max(2000).default(400),
      })
      .default({ type: "none", durationMs: 400 }),
    // Optional caption settings (ADR 14). Omit for the defaults.
    captions: z
      .object({
        enabled: z.boolean().default(true),
        position: z.enum(["bottom", "top"]).default("bottom"),
        fontSize: z.number().int().min(28).max(96).default(52),
        // Longest caption line in characters (42 is the usual subtitle guideline).
        maxChars: z.number().int().min(16).max(80).default(42),
      })
      .default({ enabled: true, position: "bottom", fontSize: 52, maxChars: 42 }),
    scenes: z.array(sceneSchema).min(1, "add at least one scene"),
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
