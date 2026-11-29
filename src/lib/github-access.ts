/** Festival admin. Always allowed, even when membership is private. */
export const ALWAYS_ALLOWED_GITHUB_ID = "111557292";

export type AccessVia = "allowlist" | "public" | "approved" | "admin" | "dev-open";

export type AccessDenial = "no-rule" | "not-member";

export type AccessDecision =
  | { ok: true; via: AccessVia }
  | { ok: false; reason: AccessDenial };

export function accessDeniedMessage(reason: string): string {
  if (reason === "no-rule") return "ログインの条件が設定されていません。";
  return "ログインできるのは、RUNTEQのGitHub組織に所属を公開しているメンバーと、運営が承認した人だけです。";
}

export type GithubAccessInput = {
  githubId: string;
  login: string;
  token: string;
  org: string | null;
  team: string | null;
  allowlist: string[];
  /** True when ops has approved this GitHub ID. */
  approved?: boolean;
  failClosed: boolean;
  fetchImpl?: typeof fetch;
};

function normalize(login: string): string {
  return login.trim().replace(/^@/, "");
}

export function onAllowlist(githubId: string, allowlist: string[]): boolean {
  const target = githubId.trim();
  return allowlist.some((item) => item.trim() === target);
}

/** Public membership only. 204 means the login is a public member. The token is not stored. */
export async function decideGithubAccess(input: GithubAccessInput): Promise<AccessDecision> {
  const githubId = input.githubId.trim();
  if (githubId === ALWAYS_ALLOWED_GITHUB_ID) return { ok: true, via: "admin" };
  if (onAllowlist(githubId, input.allowlist)) return { ok: true, via: "allowlist" };
  if (input.approved) return { ok: true, via: "approved" };

  const org = input.org?.trim() || null;
  if (!org) return input.failClosed ? { ok: false, reason: "no-rule" } : { ok: true, via: "dev-open" };
  const login = normalize(input.login);
  if (!login) return { ok: false, reason: "not-member" };

  const url = `https://api.github.com/orgs/${encodeURIComponent(org)}/public_members/${encodeURIComponent(login)}`;
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(url, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${input.token}`,
        "User-Agent": "runteq-fes",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (response.status === 204) return { ok: true, via: "public" };
    await response.body?.cancel();
  } catch {
    return { ok: false, reason: "not-member" };
  }
  return { ok: false, reason: "not-member" };
}

export function githubAccessFromEnv(env: NodeJS.ProcessEnv = process.env): {
  org: string | null;
  team: string | null;
  allowlist: string[];
  failClosed: boolean;
} {
  const org = env.ALLOWED_GITHUB_ORG?.trim() || null;
  const team = env.ALLOWED_GITHUB_TEAM?.trim() || null;
  const allowlist = (env.ALLOWED_GITHUB_IDS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => /^\d+$/.test(item));
  const failClosed = env.NODE_ENV === "production" || env.GITHUB_ACCESS_FAIL_CLOSED === "true";
  return { org, team, allowlist, failClosed };
}
