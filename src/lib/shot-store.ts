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

export async function galleryPaths(database: FestivalDb, entryIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (entryIds.length === 0) return map;
  const rows = await database
    .select()
    .from(entryShots)
    .where(inArray(entryShots.entryId, entryIds))
    .orderBy(asc(entryShots.sortOrder));
  for (const row of rows) {
    const list = map.get(row.entryId) ?? [];
    list.push(row.path);
    map.set(row.entryId, list);
  }
  return map;
}

/** First registered screenshot for each entry (lowest sort_order). The cover flag is ignored. */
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
    const screens: { id: string; entryId: string; path: string; alt: string; sortOrder: number; cover: number; createdAt: number }[] = [
      ["habit-1", "entry_asagohan", "朝ごはん当番の当番表"],
      ["habit-2", "entry_asagohan", "朝ごはん当番のくじ"],
      ["habit-3", "entry_asagohan", "朝ごはん当番の週の表"],
      ["habit-4", "entry_asagohan", "朝ごはん当番の縦長画面"],
      ["chat-1", "entry_piano", "駅ピアノ日記の会話"],
      ["chat-2", "entry_piano", "駅ピアノ日記の記録"],
      ["chat-3", "entry_piano", "駅ピアノ日記の机上画面"],
      ["budget-1", "entry_register", "模擬店のレジの売上"],
      ["budget-2", "entry_register", "模擬店のレジのグラフ"],
      ["budget-3", "entry_register", "模擬店のレジの会計"],
      ["plant-1", "entry_plant", "植物のカルテ"],
      ["plant-2", "entry_plant", "植物のカルテの記録"],
      ["plant-3", "entry_plant", "植物のカルテの一覧"],
      ["quiz-1", "entry_news", "こども新聞の見出しクイズ"],
      ["quiz-2", "entry_news", "こども新聞の紙面"],
      ["quiz-3", "entry_news", "こども新聞の見出し選び"],
      ["map-1", "entry_walk", "さんぽルートくじの地図"],
      ["map-2", "entry_walk", "さんぽルートくじのルート"],
      ["map-3", "entry_walk", "さんぽルートくじの机上画面"],
      ["silly-1", "entry_key", "部室の鍵当番"],
      ["silly-2", "entry_key", "部室の鍵当番の所持"],
      ["silly-3", "entry_key", "部室の鍵当番の机上画面"],
      ["recipe-1", "entry_recipe", "レシピの置き手紙"],
      ["recipe-2", "entry_recipe", "レシピの置き手紙の手順"],
      ["recipe-3", "entry_recipe", "レシピの置き手紙の一覧"],
    ].map(([file, entryId, alt], index, all) => ({
      id: `shot_${file.replace("-", "_")}`,
      entryId,
      path: `/seed/screens/${file}.png`,
      alt,
      sortOrder: all.filter((item) => item[1] === entryId).findIndex((item) => item[0] === file),
      cover: all.filter((item) => item[1] === entryId)[0][0] === file ? 1 : 0,
      createdAt: now,
    }));
    await database.insert(entryShots).values(screens);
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
