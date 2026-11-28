import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/config";
import { db } from "@/lib/db/client";
import { upsertGithubUser } from "@/lib/db/queries";
import { exchangeGithubCode } from "@/lib/github";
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
    const profile = await exchangeGithubCode(code);
    const database = await db();
    const user = await upsertGithubUser(database, profile);
    const session = await getSession();
    session.user = { userId: user.id, login: user.login, name: user.name, avatarUrl: user.avatarUrl };
    await session.save();
  } catch {
    redirect("/login?error=github");
  }
  redirect(next);
}
