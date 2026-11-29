import { asc, eq, inArray } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { entryShots } from "./db/schema";
import { normalizeShots, type ShotInput } from "./shots";
import { buildIntroScript } from "./video/script";
import { shouldSeedOnEmpty } from "./config";
import { videoJobs } from "./db/schema";

export type StoredShot = { id: string; path: string; alt: string; cover: boolean; sortOrder: number };

export async function listShots(database: FestivalDb, entryId: string): Promise<StoredShot[]> {
  const rows = await database.select().from(entryShots).where(eq(entryShots.entryId, entryId)).orderBy(asc(entryShots.sortOrder));
  return rows.map((row) => ({
    id: row.id,
    path: row.path,
    alt: row.alt,
    cover: row.cover === 1,
    sortOrder: row.sortOrder,
  }));
}

export async function coverPaths(database: FestivalDb, entryIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (entryIds.length === 0) return map;
  const rows = await database
    .select()
    .from(entryShots)
    .where(inArray(entryShots.entryId, entryIds))
    .orderBy(asc(entryShots.sortOrder));
  for (const row of rows) {
    if (!map.has(row.entryId)) map.set(row.entryId, row.path);
  }
  return map;
}

export async function replaceShots(database: FestivalDb, entryId: string, input: ShotInput[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const normalized = normalizeShots(input);
  if (!normalized.ok) return normalized;
  await database.delete(entryShots).where(eq(entryShots.entryId, entryId));
  if (normalized.shots.length === 0) return { ok: true };
  const now = Date.now();
  await database.insert(entryShots).values(
    normalized.shots.map((shot, index) => ({
      id: crypto.randomUUID(),
      entryId,
      path: shot.path,
      alt: shot.alt,
      sortOrder: index,
      cover: shot.cover ? 1 : 0,
      createdAt: now,
    })),
  );
  return { ok: true };
}

export async function ensureDevGallery(database: FestivalDb): Promise<void> {
  if (!shouldSeedOnEmpty()) return;
  const existing = await database.select({ id: entryShots.id }).from(entryShots).limit(1);
  if (existing.length === 0) {
    const now = Date.now();
    await database.insert(entryShots).values([
      { id: "shot_asa_1", entryId: "entry_asagohan", path: "/seed/asagohan.svg", alt: "朝ごはん当番の画面", sortOrder: 0, cover: 1, createdAt: now },
      { id: "shot_asa_2", entryId: "entry_asagohan", path: "/seed/recipe.svg", alt: "別の画面", sortOrder: 1, cover: 0, createdAt: now },
      { id: "shot_asa_3", entryId: "entry_asagohan", path: "/seed/register.svg", alt: "", sortOrder: 2, cover: 0, createdAt: now },
      { id: "shot_key_1", entryId: "entry_key", path: "/seed/key.svg", alt: "部室の鍵当番", sortOrder: 0, cover: 1, createdAt: now },
    ]);
  }
  const jobs = await database.select({ id: videoJobs.id }).from(videoJobs).where(eq(videoJobs.id, "job_asa_demo")).limit(1);
  if (jobs.length > 0) return;
  const script = await buildIntroScript(
    {
      name: "朝ごはん当番",
      description: "シェアハウスの朝ごはん当番を、公平なくじと履歴で回すアプリです。",
      highlights: "- 公平なくじ",
      repoUrl: null,
    },
    async () => new Response("", { status: 404 }),
  );
  const now = Date.now();
  await database.insert(videoJobs).values({
    id: "job_asa_demo",
    entryId: "entry_asagohan",
    status: "ready",
    approved: 0,
    outputPath: null,
    error: null,
    script: JSON.stringify(script),
    createdAt: now,
    updatedAt: now,
  });
}
