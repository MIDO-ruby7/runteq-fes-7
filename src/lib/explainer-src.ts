import { mediaSrc } from "./settings";

/** 720p faststart stand-in for the 1080p explainer that production still has in R2. */
export const LIGHT_EXPLAINER_SRC = "/videos/explainer-6e55e99e4c87.mp4";

const HEAVY_FILE = "explainer-v10.mp4";

/** Self-hosted playback URL. The known heavy file is served from the hashed static copy. */
export function selfHostedExplainerSrc(stored: string): string | null {
  const src = mediaSrc(stored);
  if (!src) return null;
  const name = src.split("?")[0]?.split("/").pop() ?? "";
  if (name === HEAVY_FILE) return LIGHT_EXPLAINER_SRC;
  return src;
}
