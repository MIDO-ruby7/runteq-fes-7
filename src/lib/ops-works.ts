import { asc, desc, isNull } from "drizzle-orm";
import { formatTokyo } from "./format";
import type { FestivalDb } from "./db/client";
import { entries } from "./db/schema";

export type OpsWork = {
  id: string;
  name: string;
  displayName: string;
  submittedOn: string;
};

export async function listOpsWorks(database: FestivalDb): Promise<OpsWork[]> {
  const rows = await database
    .select({
      id: entries.id,
      name: entries.name,
      displayName: entries.displayName,
      createdAt: entries.createdAt,
    })
    .from(entries)
    .where(isNull(entries.deletedAt))
    .orderBy(desc(entries.createdAt), asc(entries.id));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    displayName: row.displayName,
    submittedOn: formatTokyo(new Date(row.createdAt), false),
  }));
}
