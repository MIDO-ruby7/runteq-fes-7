import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, type FestivalDb } from "../db/client";
import { entries, videoJobs } from "../db/schema";
import { listShots } from "../shot-store";
import { resolveIntroRenderer } from "./render";
import { buildIntroScript, ZUNDA_CREDIT } from "./script";
import { synthesizeZunda, VoiceUnavailableError } from "./voice";

function resolveShotFile(shotPath: string): string | null {
  const candidates = [
    path.join(process.cwd(), "public", shotPath.replace(/^\/+/, "")),
    path.join(process.cwd(), "data", "media", shotPath),
  ];
  return candidates.find((file) => fs.existsSync(file)) ?? null;
}

let pumping = false;

export const RENDER_WAITING = "レンダー用のコンテナはまだ接続されていません。画像のアップロードとサイトはそのまま使えます。動画はキューに残しています。";

export async function markRenderWaiting(database: FestivalDb, jobId: string) {
  await database
    .update(videoJobs)
    .set({ status: "queued", error: RENDER_WAITING, updatedAt: Date.now() })
    .where(eq(videoJobs.id, jobId));
}

export function kickVideoQueue() {
  if (process.env.CF_WORKER === "1") return;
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
      readings: [
        { surface: entry.displayName, reading: entry.nameReading },
        { surface: entry.name, reading: entry.appReading },
      ],
    });
    await database.update(videoJobs).set({ script: JSON.stringify(script), updatedAt: Date.now() }).where(eq(videoJobs.id, job.id));
    const audioParts = await synthesizeZunda(script.readings);
    const shots = await listShots(database, entry.id);
    const images = shots
      .map((shot) => resolveShotFile(shot.path))
      .filter((file): file is string => Boolean(file))
      .slice(0, 3);
    const rendered = await resolveIntroRenderer().render({
      title: entry.name,
      description: entry.description,
      highlights,
      credits: ZUNDA_CREDIT,
      imageFile: entry.imageUrl,
      images,
      lines: script.narration,
      headlines: script.slides.map((slide) => slide.headline),
      callouts: script.slides.map((slide) => slide.callout),
      audioParts,
    });
    await database
      .update(videoJobs)
      .set({ status: "ready", outputPath: rendered.relativePath, error: null, updatedAt: Date.now() })
      .where(eq(videoJobs.id, job.id));
  } catch (error) {
    const needsVoice = error instanceof VoiceUnavailableError;
    await database
      .update(videoJobs)
      .set({
        status: needsVoice ? "needs_voice" : "failed",
        error: error instanceof Error ? error.message.slice(0, 300) : "生成に失敗しました",
        updatedAt: Date.now(),
      })
      .where(eq(videoJobs.id, job.id));
  }
  await pump();
}
