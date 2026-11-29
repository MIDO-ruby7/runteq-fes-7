import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "./schema";
import { toPostgres, type SqlClient } from "./sql-client";
import type { FestivalDb } from "./types";

export async function openLocal(url: string): Promise<{ client: SqlClient; db: FestivalDb }> {
  const client = url === ":memory:" || url === "" ? new PGlite() : new PGlite(url);
  const db = drizzle(client, { schema }) as unknown as FestivalDb;
  return {
    db,
    client: {
      async exec(statement) {
        await client.exec(statement);
      },
      async query(statement, args = []) {
        const prepared = toPostgres(statement, args);
        const result = await client.query(prepared.text, prepared.args);
        return result.rows as Record<string, unknown>[];
      },
    },
  };
}
