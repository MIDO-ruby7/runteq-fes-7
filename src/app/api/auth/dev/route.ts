import { redirect } from "next/navigation";
import { isDevLoginEnabled, safeNext } from "@/lib/config";
import { db } from "@/lib/db/client";
import { upsertDevUser } from "@/lib/db/queries";
import { getSession } from "@/lib/session";

export async function POST(request: Request) {
  if (!isDevLoginEnabled()) {
    return new Response("開発用ログインは無効です。", { status: 403 });
  }
  const form = await request.formData();
  const login = String(form.get("login") ?? "");
  const name = String(form.get("name") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));
  const database = await db();
  const result = await upsertDevUser(database, login, name);
  if (!result.ok) redirect("/login?error=dev");
  const session = await getSession();
  session.user = {
    userId: result.user.id,
    login: result.user.login,
    name: result.user.name,
    avatarUrl: result.user.avatarUrl,
  };
  await session.save();
  redirect(next);
}
