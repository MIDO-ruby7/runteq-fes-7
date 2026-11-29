const TTL_MS = 10 * 60 * 1000;

type CachedLogin = { login: string; exp: number };

const cache = new Map<string, CachedLogin>();

export const NEUTRAL_LABEL = "参加者";

export function devGithubId(login: string): string {
  let hash = 2166136261;
  for (const char of login.trim().toLowerCase()) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return String(800000000 + ((hash >>> 0) % 100000000));
}

export function rememberLogin(githubId: string, login: string): void {
  const handle = login.trim().replace(/^@/, "");
  if (!githubId || !handle) return;
  cache.set(githubId, { login: handle, exp: Date.now() + TTL_MS });
}

export function avatarFor(githubId: string): string | null {
  return /^\d+$/.test(githubId) ? `https://avatars.githubusercontent.com/u/${githubId}` : null;
}

/** Public label. A saved nickname wins. Otherwise the GitHub login, never the numeric id. */
export function userLabel(nickname: string | null | undefined, login: string | null | undefined): string {
  const nick = (nickname ?? "").trim();
  if (nick) return nick;
  const handle = (login ?? "").trim().replace(/^@/, "");
  return handle || NEUTRAL_LABEL;
}

const ICON_KEY = /^icons\/[0-9a-f-]{36}\.webp$/;
const SEED_ICON = /^seed\/avatars\/[a-z0-9-]+\.svg$/;

export function userIcon(iconKey: string | null | undefined, githubId: string): string | null {
  if (iconKey && ICON_KEY.test(iconKey)) return `/api/media/${iconKey}`;
  if (iconKey && SEED_ICON.test(iconKey)) return `/${iconKey}`;
  return avatarFor(githubId);
}

export function sanitizeNickname(raw: string): string | null {
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return [...text].slice(0, 30).join("");
}

export async function loginFor(githubId: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const hit = cache.get(githubId);
  if (hit && hit.exp > Date.now()) return hit.login;
  if (!/^\d+$/.test(githubId) || githubId === "0") return null;
  try {
    const response = await fetchImpl(`https://api.github.com/user/${githubId}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "runteq-fes" },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { login?: string };
    if (!body.login) return null;
    rememberLogin(githubId, body.login);
    return body.login;
  } catch {
    return null;
  }
}

export async function githubIdForLogin(login: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const handle = login.trim().replace(/^@/, "");
  if (!handle) return null;
  try {
    const response = await fetchImpl(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "runteq-fes" },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { id?: number; login?: string };
    if (typeof body.id !== "number") return null;
    const githubId = String(body.id);
    if (body.login) rememberLogin(githubId, body.login);
    return githubId;
  } catch {
    return null;
  }
}

export async function displayFor(githubId: string, fetchImpl: typeof fetch = fetch): Promise<{ name: string; login: string; avatarUrl: string | null }> {
  const login = await loginFor(githubId, fetchImpl);
  return {
    name: login ?? NEUTRAL_LABEL,
    login: login ?? "",
    avatarUrl: avatarFor(githubId),
  };
}
