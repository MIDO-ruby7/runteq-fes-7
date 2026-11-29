import { asc, eq, sql } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { reactions, stamps } from "./db/schema";
import { FESTIVAL_STAMPS } from "./stamps";

const MIME: Record<string, string> = {
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export function stampPublicSrc(row: { id: string; path: string }): string {
  return row.path.startsWith("/") ? row.path : `/api/stamps/${row.id}/image`;
}

const catalogReady = new WeakMap<FestivalDb, Promise<void>>();

/** One id lookup per database instance. Later calls in the same isolate wait on that lookup. */
export function ensureStampCatalog(database: FestivalDb): Promise<void> {
  let pending = catalogReady.get(database);
  if (!pending) {
    pending = fillStampCatalog(database).catch((error: unknown) => {
      catalogReady.delete(database);
      throw error;
    });
    catalogReady.set(database, pending);
  }
  return pending;
}

async function fillStampCatalog(database: FestivalDb): Promise<void> {
  const existing = await database.select({ id: stamps.id, sortOrder: stamps.sortOrder }).from(stamps);
  const have = new Set(existing.map((row) => row.id));
  const missing = FESTIVAL_STAMPS.filter((stamp) => !have.has(stamp.id));
  if (missing.length === 0) return;
  const start = existing.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;
  const now = Date.now();
  await database.insert(stamps).values(
    missing.map((stamp, index) => ({
      id: stamp.id,
      label: stamp.label,
      path: stamp.src,
      mime: MIME[stamp.src.split(".").pop() ?? ""] ?? "application/octet-stream",
      sortOrder: start + index,
      hidden: 0,
      createdAt: now,
    })),
  );
}

export async function listStampRows(database: FestivalDb) {
  return database.select().from(stamps).orderBy(asc(stamps.sortOrder), asc(stamps.id));
}

export async function visibleStampIds(database: FestivalDb): Promise<Set<string>> {
  const rows = await database.select({ id: stamps.id }).from(stamps).where(eq(stamps.hidden, 0));
  return new Set(rows.map((row) => row.id));
}

export async function reactionCountForStamp(database: FestivalDb, stampId: string): Promise<number> {
  const rows = await database.select({ total: sql<number>`count(*)` }).from(reactions).where(eq(reactions.stamp, stampId));
  return Number(rows[0]?.total ?? 0);
}
