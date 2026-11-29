export const CLIP_MAX_BYTES = 20 * 1024 * 1024;
export const CLIP_MAX_SECONDS = 30;
export const CLIP_MIME = ["video/mp4", "video/webm", "image/gif"] as const;
export const LIVE_WINDOW_MS = 15 * 60 * 1000;

export function validateClip(input: {
  size: number;
  mime: string;
  durationSec: number | null;
}): { ok: true } | { ok: false; error: string } {
  if (!CLIP_MIME.includes(input.mime as (typeof CLIP_MIME)[number])) {
    return { ok: false, error: "作者クリップは MP4、WebM、GIF のいずれかです。" };
  }
  if (input.size <= 0 || input.size > CLIP_MAX_BYTES) {
    return { ok: false, error: "作者クリップは20MBまでです。" };
  }
  if (input.durationSec !== null && input.durationSec > CLIP_MAX_SECONDS) {
    return { ok: false, error: "作者クリップは30秒までです。" };
  }
  return { ok: true };
}

export function topStamps(rows: { stamp: string; count: number }[], limit = 3) {
  return [...rows].sort((a, b) => b.count - a.count || a.stamp.localeCompare(b.stamp)).slice(0, limit);
}

export function countSince(times: number[], now: number, windowMs = LIVE_WINDOW_MS): number {
  return times.filter((time) => now - time >= 0 && now - time <= windowMs).length;
}

/** Prefer apps the viewer has neither opened nor voted for. */
export function pickRandomApp(input: {
  ids: string[];
  seen: string[];
  voted: string[];
  currentId?: string | null;
}): string | null {
  const pool = input.ids.filter((id) => id !== input.currentId);
  if (pool.length === 0) return null;
  const fresh = pool.filter((id) => !input.seen.includes(id) && !input.voted.includes(id));
  const source = fresh.length > 0 ? fresh : pool;
  const index = Math.floor(Math.random() * source.length);
  return source[index] ?? null;
}

export type JobStatus = "queued" | "running" | "ready" | "needs_voice" | "failed" | "hidden";

export function canPlayIntro(job: { status: string; approved: boolean } | null): boolean {
  return Boolean(job && job.status === "ready" && job.approved);
}

export function transitionJob(
  status: JobStatus,
  event: "start" | "succeed" | "fail" | "hide" | "regenerate" | "needs_voice",
): JobStatus {
  if (event === "regenerate") return "queued";
  if (event === "hide") return status === "ready" || status === "hidden" ? "hidden" : status;
  if (status === "queued" && event === "start") return "running";
  if (status === "running" && event === "succeed") return "ready";
  if (status === "running" && event === "needs_voice") return "needs_voice";
  if (status === "running" && event === "fail") return "failed";
  return status;
}
