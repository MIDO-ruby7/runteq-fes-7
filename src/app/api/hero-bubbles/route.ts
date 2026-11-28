import { db } from "@/lib/db/client";
import { listHeroBubbles } from "@/lib/db/community";

export async function GET() {
  const payload = await listHeroBubbles(await db());
  return Response.json(payload);
}
