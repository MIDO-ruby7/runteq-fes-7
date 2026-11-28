import { appUrl } from "./config";

export type GithubProfile = {
  githubId: string;
  login: string;
  name: string;
  avatarUrl: string | null;
};

export function githubAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID ?? "",
    redirect_uri: `${appUrl()}/api/auth/callback`,
    scope: "read:user read:org",
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export function toStoredProfile(user: {
  id?: number;
  login?: string;
  name?: string | null;
  avatar_url?: string | null;
  email?: string | null;
}): GithubProfile {
  if (!user.id || !user.login) throw new Error("github_user");
  return {
    githubId: String(user.id),
    login: user.login,
    name: user.name?.trim() || user.login,
    avatarUrl: user.avatar_url ?? null,
  };
}

export async function exchangeGithubCode(code: string): Promise<{ profile: GithubProfile; accessToken: string }> {
  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${appUrl()}/api/auth/callback`,
    }),
  });
  const tokenJson = (await tokenResponse.json()) as { access_token?: string; error?: string };
  if (!tokenResponse.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error || "github_token");
  }

  const userResponse = await fetch("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${tokenJson.access_token}`,
      "User-Agent": "runteq-fes",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!userResponse.ok) throw new Error("github_user");
  const user = (await userResponse.json()) as {
    id?: number;
    login?: string;
    name?: string | null;
    avatar_url?: string | null;
    email?: string | null;
  };
  return { profile: toStoredProfile(user), accessToken: tokenJson.access_token };
}
