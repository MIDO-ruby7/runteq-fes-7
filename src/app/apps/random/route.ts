import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { entries, votes } from "@/lib/db/schema";
import { pickRandomApp } from "@/lib/media-rules";
import { and, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const database = await db();
  const rows = await database
    .select({ id: entries.id })
    .from(entries)
    .where(and(eq(entries.hidden, 0), eq(entries.verified, 1)));
  const jar = await cookies();
  const seen = (jar.get("fes_seen")?.value ?? "").split(",").filter(Boolean);
  const user = await getCurrentUser();
  const voted = user
    ? (await database.select({ id: votes.entryId }).from(votes).where(eq(votes.userId, user.id))).map((row) => row.id)
    : [];
  const current = new URL(request.url).searchParams.get("from");
  const next = pickRandomApp({ ids: rows.map((row) => row.id), seen, voted, currentId: current });
  if (!next) redirect("/apps");
  const memory = [...seen.filter((id) => id !== next), next].slice(-40);
  jar.set("fes_seen", memory.join(","), { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(`/apps/${next}`);
}
