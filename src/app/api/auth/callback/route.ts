import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isProduction, safeNext } from "@/lib/config";
import { db } from "@/lib/db/client";
import { upsertGithubUser } from "@/lib/db/queries";
import { decideGithubAccess, githubAccessFromEnv } from "@/lib/github-access";
import { exchangeGithubCode } from "@/lib/github";
import { listAllowlist } from "@/lib/privacy";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("oauth_state")?.value;
  const next = safeNext(jar.get("oauth_next")?.value);
  jar.delete("oauth_state");
  jar.delete("oauth_next");
  if (!code || !state || !expected || state !== expected) {
    redirect("/login?error=state");
  }

  try {
    const { profile, accessToken } = await exchangeGithubCode(code);
    const database = await db();
    const configured = githubAccessFromEnv();
    const allowlist = [...configured.allowlist, ...(await listAllowlist(database))];
    const decision = await decideGithubAccess({
      login: profile.login,
      token: accessToken,
      org: configured.org,
      team: configured.team,
      allowlist,
      failClosed: configured.failClosed || isProduction(),
    });
    if (!decision.ok) redirect(`/login?error=${decision.reason}`);
    const user = await upsertGithubUser(database, profile);
    const session = await getSession();
    session.user = { userId: user.id, login: user.login, name: user.name, avatarUrl: user.avatarUrl };
    await session.save();
  } catch {
    redirect("/login?error=github");
  }
  redirect(next);
}
