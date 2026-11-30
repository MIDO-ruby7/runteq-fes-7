export const SHOT_LONG_EDGE = 1600;

/** Scale so the longer side is at most `max`, without cropping. */
export function fitLongEdge(width: number, height: number, max = SHOT_LONG_EDGE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= max || long <= 0) return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
  const scale = max / long;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
