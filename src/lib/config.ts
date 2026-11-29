/**
 * Festival clock, vote cap, and admin allowlist.
 * Period boundaries live in `phase.ts`. Change the cap here or with MAX_VOTES_PER_USER.
 */

export const DEFAULT_MAX_VOTES_PER_USER = 3;

export function parseMaxVotes(
  raw: string | undefined,
  fallback = DEFAULT_MAX_VOTES_PER_USER,
): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 20) return fallback;
  return value;
}

export function getMaxVotesPerUser(): number {
  return parseMaxVotes(process.env.MAX_VOTES_PER_USER);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function sessionPassword(): string {
  const fromEnv = process.env.SESSION_PASSWORD;
  if (fromEnv && fromEnv.length >= 32) return fromEnv;
  if (isProduction()) {
    throw new Error("SESSION_PASSWORD must be at least 32 characters in production");
  }
  return "dev-only-session-password-change-me-please";
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://127.0.0.1:43123").replace(/\/$/, "");
}

export function isGithubOAuthConfigured(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

/** Local stand-in for GitHub OAuth. Never on in production unless explicitly enabled. */
export function isDevLoginEnabled(): boolean {
  if (process.env.ENABLE_DEV_LOGIN === "true") return true;
  if (process.env.ENABLE_DEV_LOGIN === "false") return false;
  return !isProduction() && !process.env.GITHUB_CLIENT_ID;
}

/** Lets local development preview 応募 / 投票 before those dates. Off in production. */
export function isPhasePreviewEnabled(): boolean {
  if (process.env.ENABLE_PHASE_PREVIEW === "true") return true;
  if (process.env.ENABLE_PHASE_PREVIEW === "false") return false;
  return !isProduction();
}

/** Sample apps and votes for local screenshots. Never on in production unless SEED_ON_EMPTY=true. */
export function shouldSeedOnEmpty(): boolean {
  if (process.env.SEED_ON_EMPTY === "true") return true;
  if (process.env.SEED_ON_EMPTY === "false") return false;
  return !isProduction();
}

export function getAdminIds(): string[] {
  return (process.env.ADMIN_GITHUB_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
}

export function getAdminLogins(): string[] {
  const raw = process.env.ADMIN_GITHUB_LOGINS;
  if (raw === undefined) {
    return isProduction() ? [] : ["festival-admin"];
  }
  return raw
    .split(",")
    .map((login) => login.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminLogin(login: string): boolean {
  return getAdminLogins().includes(login.trim().toLowerCase());
}

export function safeNext(value: string | null | undefined): string {
  if (!value || value.length > 300) return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  try {
    const url = new URL(value, "http://local.test");
    if (url.origin !== "http://local.test") return "/";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}
