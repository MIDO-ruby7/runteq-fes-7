import fs from "node:fs";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { shouldSeedOnEmpty } from "../config";
import { ensureDevTalk } from "../dev-talk";
import { ensureDevGallery } from "../shot-store";
import { ensureStampCatalog } from "../stamp-catalog";
import { migrate } from "./migrate";
import { openLocal } from "#db-local";
import * as schema from "./schema";
import { toPostgres, type SqlClient } from "./sql-client";
import type { FestivalDb } from "./types";

export type { FestivalDb } from "./types";
export type { SqlClient } from "./sql-client";

const DEV_FESTIVAL_DB = /(?:^|\/)festival\.db(?:\?|$)/;

export function databaseUrl(): string {
  const configured = process.env.DATABASE_URL || "";
  if (process.env.VITEST && DEV_FESTIVAL_DB.test(configured)) return ":memory:";
  return configured;
}

function isPostgres(url: string): boolean {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

async function openNeon(url: string): Promise<{ client: SqlClient; db: FestivalDb }> {
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  return {
    db,
    client: {
      async exec(statement) {
        await pool.query(statement);
      },
      async query(statement, args = []) {
        const prepared = toPostgres(statement, args);
        const result = await pool.query(prepared.text, prepared.args);
        return result.rows as Record<string, unknown>[];
      },
    },
  };
}

export async function openDatabase(url = databaseUrl()): Promise<{ client: SqlClient; db: FestivalDb }> {
  if (DEV_FESTIVAL_DB.test(url)) {
    throw new Error("Tests cannot open data/festival.db. Use :memory: so fixture stamps stay out of the dev list.");
  }
  if (isPostgres(url)) return openNeon(url);
  if (process.env.CF_WORKER === "1") {
    throw new Error("DATABASE_URL は postgresql:// で始めてください。");
  }
  return openLocal(url || ":memory:");
}

type Bundle = { client: SqlClient; db: FestivalDb; ready: Promise<void> };

const globalForDb = globalThis as unknown as { festivalDb?: Bundle };

export function getDbBundle(): Bundle {
  if (!globalForDb.festivalDb) {
    let client: SqlClient | undefined;
    let db: FestivalDb | undefined;
    const ready = (async () => {
      const opened = await openDatabase();
      client = opened.client;
      db = opened.db;
      await migrate(opened.client);
      await ensureStampCatalog(opened.db);
      if (shouldSeedOnEmpty()) {
        const { seedIfEmpty } = await import("./seed");
        await seedIfEmpty(opened.db);
        await ensureDevGallery(opened.db);
        await ensureDevTalk(opened.db);
      }
    })();
    globalForDb.festivalDb = {
      ready,
      get client() {
        if (!client) throw new Error("database is not ready");
        return client;
      },
      get db() {
        if (!db) throw new Error("database is not ready");
        return db;
      },
    };
  }
  return globalForDb.festivalDb;
}

export async function db(): Promise<FestivalDb> {
  const bundle = getDbBundle();
  await bundle.ready;
  return bundle.db;
}

export function ensureFileDir(url: string) {
  if (!url.startsWith("file:")) return;
  const file = url.slice("file:".length);
  if (!file) return;
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
}
