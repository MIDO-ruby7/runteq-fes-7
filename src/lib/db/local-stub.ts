import type { FestivalDb } from "./types";
import type { SqlClient } from "./sql-client";

export async function openLocal(_url: string): Promise<{ client: SqlClient; db: FestivalDb }> {
  throw new Error("この Worker では Postgres の DATABASE_URL が必要です。");
}
