/**
 * Festival clock, vote cap, and admin allowlist.
 * Period boundaries live in `phase.ts`. Change the cap here or with MAX_VOTES_PER_USER.
 */

export const DEFAULT_MAX_VOTES_PER_USER = 3;

/** Contacts are removed once this instant is reached: the moment after 2027-01-31 in Japan. */
export const CONTACT_DELETE_AT = "2027-02-01T00:00:00+09:00";

export function contactDeletionDue(now = new Date()): boolean {
  return now.getTime() >= new Date(CONTACT_DELETE_AT).getTime();
}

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

/** Local stand-in for GitHub OAuth. Off unless DEV_LOGIN=1, and never in production. */
export function isDevLoginEnabled(): boolean {
  return !isProduction() && process.env.DEV_LOGIN === "1";
}

/** Preview 応募 / 投票 before those dates. Opt-in only. */
export function isPhasePreviewEnabled(): boolean {
  return process.env.ENABLE_PHASE_PREVIEW === "true" || process.env.ENABLE_PHASE_PREVIEW === "1";
}

/**
 * Author view of 推しポイント. Off until announcement day.
 * Set REVEAL_VOTES_TO_AUTHORS=1 to let each author read comments on their own app.
 */
export function revealVotesToAuthors(): boolean {
  return process.env.REVEAL_VOTES_TO_AUTHORS === "1" || process.env.REVEAL_VOTES_TO_AUTHORS === "true";
}

/** Sample apps and votes. Opt-in, and never in production. */
export function shouldSeedOnEmpty(): boolean {
  if (isProduction()) return false;
  return process.env.SEED_ON_EMPTY === "1" || process.env.SEED_ON_EMPTY === "true";
}

export function getAdminIds(): string[] {
  return (process.env.ADMIN_GITHUB_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
}

export function isAdminGithubId(githubId: string): boolean {
  return getAdminIds().includes(githubId.trim());
}

export function getAdminLogins(): string[] {
  return (process.env.ADMIN_GITHUB_LOGINS ?? "")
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
