import { db } from "@/lib/db/client";
import { recentActivity } from "@/lib/db/community";
import { countSince, LIVE_WINDOW_MS } from "@/lib/media-rules";

export async function GET() {
  const database = await db();
  const now = Date.now();
  const activity = await recentActivity(database, now - LIVE_WINDOW_MS);
  const voters = new Set(activity.recentVotes.map((vote) => vote.userId));
  return Response.json({
    votingNow: voters.size,
    votesRecent: countSince(
      activity.recentVotes.map((vote) => vote.createdAt),
      now,
      LIVE_WINDOW_MS,
    ),
    comments: activity.recentComments.map((comment) => ({
      id: comment.id,
      author: comment.author,
      appName: comment.appName,
      body: comment.body.slice(0, 80),
    })),
    stamps: activity.recentStamps.map((stamp) => ({
      stamp: stamp.stamp,
      appName: stamp.appName,
      createdAt: stamp.createdAt,
    })),
  });
}
