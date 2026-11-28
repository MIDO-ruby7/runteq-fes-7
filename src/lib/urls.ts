const GITHUB_LOGIN = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/;

export function normalizeHttpUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!url.hostname || url.hostname === "localhost") {
    // localhost is allowed for student experiments; still a real URL.
  }
  if ((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443")) {
    url.port = "";
  }
  url.hash = "";
  const path = url.pathname.replace(/\/+$/, "") || "";
  const base = `${url.protocol}//${url.host}${path}`;
  return url.search ? `${base}${url.search}` : base;
}

export function normalizeRepoUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const normalized = normalizeHttpUrl(trimmed);
  if (!normalized) return null;
  const host = new URL(normalized).hostname;
  if (host !== "github.com" && host !== "www.github.com") return null;
  return normalized;
}

export function parseGithubLogins(raw: string): { ok: true; logins: string[] } | { ok: false; error: string } {
  const parts = raw
    .split(/[\s,、]+/)
    .map((part) => part.trim().replace(/^@/, "").toLowerCase())
    .filter(Boolean);
  const logins: string[] = [];
  for (const part of parts) {
    if (!GITHUB_LOGIN.test(part)) {
      return { ok: false, error: `GitHubユーザー名として読めません: ${part}` };
    }
    if (!logins.includes(part)) logins.push(part);
  }
  if (logins.length > 12) {
    return { ok: false, error: "GitHubユーザー名は12人までにしてください。" };
  }
  return { ok: true, logins };
}

export function isGithubLogin(value: string): boolean {
  return GITHUB_LOGIN.test(value);
}

export function safeImageSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith("/seed/") && !src.includes("..")) return src;
  if (src.startsWith("https://")) return src;
  if (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(src) && src.length < 1_200_000) {
    return src;
  }
  return null;
}
