import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAdminLogins } from "@/lib/config";
import { db } from "@/lib/db/client";
import { purgePersonalData } from "@/lib/privacy";
import { getPhase } from "@/lib/phase";
import { getAppNow } from "@/lib/time";

export async function POST() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return NextResponse.json({ error: "運営だけが実行できます。" }, { status: 403 });
  const clock = await getAppNow();
  if (getPhase(clock.now, clock.calendar) !== "after") {
    return NextResponse.json({ error: "祭が終わってから実行できます。" }, { status: 409 });
  }
  const removed = await purgePersonalData(await db(), getAdminLogins());
  return NextResponse.json({ ok: true, removed });
}
