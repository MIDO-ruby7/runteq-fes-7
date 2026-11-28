import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { entries, videoJobs } from "../db/schema";
import { resolveIntroRenderer } from "./render";
import { buildIntroScript, ZUNDA_CREDIT } from "./script";
import { synthesizeZunda } from "./voice";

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
    const script = await buildIntroScript({
      name: entry.name,
      description: entry.description,
      highlights: entry.highlights,
      repoUrl: entry.repoUrl,
    });
    await database.update(videoJobs).set({ script: JSON.stringify(script), updatedAt: Date.now() }).where(eq(videoJobs.id, job.id));
    const audioWav = await synthesizeZunda(script.narration);
    const rendered = await resolveIntroRenderer().render({
      title: entry.name,
      description: entry.description,
      highlights,
      credits: ZUNDA_CREDIT,
      imageFile: entry.imageUrl,
      audioWav,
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
