import { db } from "@/lib/db/client";
import { listLiveFeed } from "@/lib/db/community";

export async function GET() {
  const feed = await listLiveFeed(await db());
  return Response.json(feed);
}
