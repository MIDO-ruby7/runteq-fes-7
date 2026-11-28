import { NextResponse } from "next/server";
import { getDbUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { deleteUserData } from "@/lib/privacy";
import { getSession } from "@/lib/session";

export async function POST() {
  const user = await getDbUser();
  if (!user) return NextResponse.json({ error: "ログインしてください。" }, { status: 401 });
  await deleteUserData(await db(), user.id);
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ ok: true });
}
