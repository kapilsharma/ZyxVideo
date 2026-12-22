// The contract between scenes.json and the renderer (ADR 2).
// Do not change this file without adding an ADR in docs/adr/.
import { z } from "zod";

const sceneBase = {
  id: z.string().min(1, "id must not be empty"),
  narration: z.string().min(1, "narration must not be empty"),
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

export const sceneSchema = z.discriminatedUnion("type", [
  titleSceneSchema,
  bulletsSceneSchema,
]);

export const scenesFileSchema = z
  .object({
    title: z.string().min(1),
    fps: z.literal(30).default(30),
    voice: z.string().min(1).default("voice.mp3"),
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
    });
  });

export type TitleScene = z.infer<typeof titleSceneSchema>;
export type BulletsScene = z.infer<typeof bulletsSceneSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type ScenesFile = z.infer<typeof scenesFileSchema>;
