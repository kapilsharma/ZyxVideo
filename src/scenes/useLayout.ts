// Sizes for the current output format (ADR 25). The composition's shape comes from the
// project's format (src/Root.tsx calculateMetadata), so it is read back here: taller than
// wide = portrait. The draft's --scale does not change these numbers.
import { useVideoConfig } from "remotion";
import { layoutFor, type Layout } from "../format";

export const useLayout = (): Layout => {
  const { width, height } = useVideoConfig();
  return layoutFor(height > width ? "portrait" : "landscape");
};
