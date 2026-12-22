// Live preview props (ADR 20). `npm run preview` writes src/generated/preview-props.json and
// rewrites it whenever the project changes; webpack hot reload then refreshes Remotion Studio.
// require.context (not a static import) so bundling still works when the file does not exist
// (fresh clone, normal renders, which pass --props anyway).
import type { VideoProps } from "./Video";

type WebpackContext = { keys(): string[]; (key: string): unknown };
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace NodeJS {
    interface Require {
      context(directory: string, useSubdirectories: boolean, filter: RegExp): WebpackContext;
    }
  }
}

export const loadPreviewProps = (): VideoProps | null => {
  const ctx = require.context("./generated", false, /^\.\/preview-props\.json$/);
  const key = ctx.keys()[0];
  return key ? (ctx(key) as VideoProps) : null;
};
