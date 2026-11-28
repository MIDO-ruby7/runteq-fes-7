import { db } from "@/lib/db/client";
import { listHeroBubbles } from "@/lib/db/community";
import { getAppNow } from "@/lib/time";

export async function GET(request: Request) {
  const preview = new URL(request.url).searchParams.get("preview");
  const clock = await getAppNow(preview);
  const payload = await listHeroBubbles(await db(), clock.now.getTime(), clock.calendar);
  return Response.json({ ...payload, asOf: clock.now.getTime() });
}
