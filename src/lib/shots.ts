export const SHOT_LIMIT = 8;
export const SHOT_MAX_BYTES = 5 * 1024 * 1024;
export const SHOT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export type ShotInput = { path: string; alt?: string; cover?: boolean };

export function validateShotFile(input: { size: number; mime: string }): { ok: true } | { ok: false; error: string } {
  if (!SHOT_TYPES.includes(input.mime as (typeof SHOT_TYPES)[number])) {
    return { ok: false, error: "画像は JPEG、PNG、WebP、GIF のいずれかです。" };
  }
  if (input.size <= 0 || input.size > SHOT_MAX_BYTES) {
    return { ok: false, error: "画像は1枚5MBまでです。" };
  }
  return { ok: true };
}

export function normalizeShots(shots: ShotInput[]): { ok: true; shots: { path: string; alt: string; cover: boolean }[] } | { ok: false; error: string } {
  if (shots.length > SHOT_LIMIT) return { ok: false, error: `画像は${SHOT_LIMIT}枚までです。` };
  const cleaned = shots
    .map((shot) => ({
      path: shot.path.trim(),
      alt: (shot.alt ?? "").trim().slice(0, 120),
      cover: Boolean(shot.cover),
    }))
    .filter((shot) => shot.path.length > 0 && shot.path.length <= 300 && !shot.path.includes(".."));
  if (cleaned.length !== shots.length) return { ok: false, error: "画像の指定が不正です。" };
  if (cleaned.length === 0) return { ok: true, shots: [] };
  const coverAt = Math.max(0, cleaned.findIndex((shot) => shot.cover));
  return {
    ok: true,
    shots: cleaned.map((shot, index) => ({ ...shot, cover: index === coverAt })),
  };
}
