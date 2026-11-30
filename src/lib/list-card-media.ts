import { isYoutubeVideoId, youtubePoster } from "./youtube";

export type ListCardMedia =
  | { kind: "youtube"; id: string; poster: string }
  | { kind: "image"; src: string }
  | { kind: "fallback" };

/**
 * List thumbnail source: a YouTube id wins, then the first registered
 * screenshot (already resolved onto imageUrl). og_image is not used.
 */
export function listCardMedia(input: { youtubeId?: string | null; imageUrl?: string | null }): ListCardMedia {
  const id = input.youtubeId?.trim() ?? "";
  if (isYoutubeVideoId(id)) return { kind: "youtube", id, poster: youtubePoster(id) };
  const image = (input.imageUrl ?? "").trim();
  if (image) return { kind: "image", src: image };
  return { kind: "fallback" };
}

/** First screenshot by sort_order. The cover flag is ignored. */
export function firstShotPath(shots: { path: string; sortOrder: number }[]): string | null {
  if (shots.length === 0) return null;
  return [...shots].sort((a, b) => a.sortOrder - b.sortOrder)[0]?.path ?? null;
}
