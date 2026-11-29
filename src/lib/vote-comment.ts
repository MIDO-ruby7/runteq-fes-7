const MAX = 200;

export function sanitizeVoteComment(raw: unknown): { ok: true; comment: string | null } | { ok: false; error: string } {
  if (raw == null) return { ok: true, comment: null };
  if (typeof raw !== "string") return { ok: false, error: "推しポイントは200文字までです。" };
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (!text) return { ok: true, comment: null };
  if ([...text].length > MAX) return { ok: false, error: "推しポイントは200文字までです。" };
  return { ok: true, comment: text };
}
