export type AccessVia = "allowlist" | "team" | "org" | "dev-open";

export type AccessDenial = "no-rule" | "not-member" | "needs-approval";

export type AccessDecision =
  | { ok: true; via: AccessVia }
  | { ok: false; reason: AccessDenial };

export function accessDeniedMessage(reason: string): string {
  if (reason === "needs-approval") {
    return "RUNTEQのGitHub Organizationが、このOAuthアプリのアクセスを制限しています。Organizationの管理者に、アプリの承認を依頼してください。";
  }
  return "ログインできるのは、RUNTEQのGitHub Organizationに所属しているメンバーだけです。";
}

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
type MembershipResult = "active" | "missing" | "restricted";

function normalize(login: string): string {
  return login.trim().toLowerCase().replace(/^@/, "");
}

export function onAllowlist(githubId: string, allowlist: string[]): boolean {
  const target = githubId.trim();
  return allowlist.some((item) => item.trim() === target);
}

function orgRestrictsApp(status: number, body: string): boolean {
  return status === 403 && /oauth app access restrictions|restricting access to your organization/i.test(body);
}

async function membershipStatus(url: string, token: string, fetchImpl: typeof fetch): Promise<MembershipResult> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "runteq-fes",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch {
    return "missing";
  }
  const text = await response.text();
  if (orgRestrictsApp(response.status, text)) return "restricted";
  if (!response.ok) return "missing";
  try {
    const body = JSON.parse(text) as Membership;
    return body.state === "active" ? "active" : "missing";
  } catch {
    return "missing";
  }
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
    const inTeam = await membershipStatus(teamUrl, input.token, fetchImpl);
    if (inTeam === "active") return { ok: true, via: "team" };
    return { ok: false, reason: inTeam === "restricted" ? "needs-approval" : "not-member" };
  }

  const orgUrl = `https://api.github.com/user/memberships/orgs/${encodeURIComponent(org)}`;
  const inOrg = await membershipStatus(orgUrl, input.token, fetchImpl);
  if (inOrg === "active") return { ok: true, via: "org" };
  return { ok: false, reason: inOrg === "restricted" ? "needs-approval" : "not-member" };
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
