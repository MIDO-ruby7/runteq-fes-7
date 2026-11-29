export type AccessVia = "allowlist" | "team" | "org" | "dev-open";

export type AccessDecision =
  | { ok: true; via: AccessVia }
  | { ok: false; reason: "no-rule" | "not-member" };

export type GithubAccessInput = {
  githubId: string;
  login: string;
  token: string;
  org: string | null;
  team: string | null;
  allowlist: string[];
  failClosed: boolean;
  fetchImpl?: typeof fetch;
};

type Membership = { state?: string };

function normalize(login: string): string {
  return login.trim().toLowerCase().replace(/^@/, "");
}

export function onAllowlist(githubId: string, allowlist: string[]): boolean {
  const target = githubId.trim();
  return allowlist.some((item) => item.trim() === target);
}

async function membershipActive(url: string, token: string, fetchImpl: typeof fetch): Promise<boolean> {
  const response = await fetchImpl(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "runteq-fes",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) return false;
  const body = (await response.json()) as Membership;
  return body.state === "active";
}

/** Org or team membership is checked with the OAuth token. The token is not stored. */
export async function decideGithubAccess(input: GithubAccessInput): Promise<AccessDecision> {
  const login = normalize(input.login);
  if (onAllowlist(input.githubId, input.allowlist)) return { ok: true, via: "allowlist" };
  if (!login) return { ok: false, reason: "not-member" };

  const org = input.org?.trim() || null;
  const team = input.team?.trim() || null;
  const fetchImpl = input.fetchImpl ?? fetch;
  if (!org && !team) {
    return input.failClosed ? { ok: false, reason: "no-rule" } : { ok: true, via: "dev-open" };
  }
  if (!org) return { ok: false, reason: "no-rule" };

  if (team) {
    const teamUrl = `https://api.github.com/orgs/${encodeURIComponent(org)}/teams/${encodeURIComponent(team)}/memberships/${encodeURIComponent(login)}`;
    const inTeam = await membershipActive(teamUrl, input.token, fetchImpl);
    return inTeam ? { ok: true, via: "team" } : { ok: false, reason: "not-member" };
  }

  const orgUrl = `https://api.github.com/user/memberships/orgs/${encodeURIComponent(org)}`;
  const inOrg = await membershipActive(orgUrl, input.token, fetchImpl);
  return inOrg ? { ok: true, via: "org" } : { ok: false, reason: "not-member" };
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
