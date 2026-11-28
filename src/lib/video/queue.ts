import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { entries, videoJobs } from "../db/schema";
import { resolveIntroRenderer } from "./render";

let pumping = false;

export function kickVideoQueue() {
  if (pumping) return;
  pumping = true;
  void pump().finally(() => {
    pumping = false;
  });
}

async function pump() {
  const database = await db();
  const next = await database.select().from(videoJobs).where(eq(videoJobs.status, "queued")).limit(1);
  const job = next[0];
  if (!job) return;
  const now = Date.now();
  await database.update(videoJobs).set({ status: "running", updatedAt: now }).where(eq(videoJobs.id, job.id));
  try {
    const rows = await database.select().from(entries).where(eq(entries.id, job.entryId)).limit(1);
    const entry = rows[0];
    if (!entry) throw new Error("作品がありません");
    const highlights = entry.highlights
      .split("\n")
      .map((line) => line.replace(/^[*-]\s*/, "").trim())
      .filter(Boolean);
    const rendered = await resolveIntroRenderer().render({
      title: entry.name,
      description: entry.description,
      highlights,
      credits: entry.displayName || entry.repName || entry.teamName || "出展者",
      imageFile: entry.imageUrl,
    });
    await database
      .update(videoJobs)
      .set({ status: "ready", outputPath: rendered.relativePath, error: null, updatedAt: Date.now() })
      .where(eq(videoJobs.id, job.id));
  } catch (error) {
    await database
      .update(videoJobs)
      .set({
        status: "failed",
        error: error instanceof Error ? error.message.slice(0, 300) : "生成に失敗しました",
        updatedAt: Date.now(),
      })
      .where(eq(videoJobs.id, job.id));
  }
  await pump();
}
