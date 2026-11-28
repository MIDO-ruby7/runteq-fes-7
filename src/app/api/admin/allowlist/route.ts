import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { addAllowlist, listAllowlist, removeAllowlist } from "@/lib/privacy";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return null;
  return user;
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "運営だけが開けます。" }, { status: 403 });
  return NextResponse.json({ logins: await listAllowlist(await db()) });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "運営だけが開けます。" }, { status: 403 });
  const body = (await request.json()) as { login?: string; note?: string };
  if (!body.login?.trim()) return NextResponse.json({ error: "GitHubのユーザー名を書いてください。" }, { status: 400 });
  const database = await db();
  await addAllowlist(database, body.login, body.note ?? "");
  return NextResponse.json({ logins: await listAllowlist(database) });
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "運営だけが開けます。" }, { status: 403 });
  const login = new URL(request.url).searchParams.get("login") ?? "";
  const database = await db();
  await removeAllowlist(database, login);
  return NextResponse.json({ logins: await listAllowlist(database) });
}
