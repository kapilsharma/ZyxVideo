// The contract between scenes.json and the renderer (ADR 2).
// Do not change this file without adding an ADR in docs/adr/.
import { z } from "zod";

export const transitionTypes = ["none", "fade", "slide"] as const;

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

export const imageSceneSchema = z.object({
  ...sceneBase,
  type: z.literal("image"),
  heading: z.string().optional(),
  // File inside the project folder, e.g. "diagram.svg". PNG, JPG, WebP or SVG.
  src: z
    .string()
    .min(1)
    .regex(/\.(png|jpe?g|webp|svg)$/i, "src must be a .png, .jpg, .webp or .svg file")
    .refine((v) => !v.includes("..") && !/^([a-z]+:|\/|\\)/i.test(v), "src must be a relative path inside the project folder"),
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

export const sceneSchema = z.discriminatedUnion("type", [
  titleSceneSchema,
  bulletsSceneSchema,
  codeSceneSchema,
  imageSceneSchema,
  chartSceneSchema,
]);

export const scenesFileSchema = z
  .object({
    title: z.string().min(1),
    fps: z.literal(30).default(30),
    voice: z.string().min(1).default("voice.mp3"),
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
export type CodeLanguage = (typeof codeLanguages)[number];
export type CaptionSettings = ScenesFile["captions"];
export type Scene = z.infer<typeof sceneSchema>;
export type ScenesFile = z.infer<typeof scenesFileSchema>;
