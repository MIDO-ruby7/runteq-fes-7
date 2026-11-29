import fs from "node:fs";
import path from "node:path";
import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleWs } from "drizzle-orm/neon-serverless";
import { isProduction, shouldSeedOnEmpty } from "../config";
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

/** Production queries go over Neon HTTP so a new isolate skips the websocket handshake. */
export function usesNeonHttpDriver(url = databaseUrl()): boolean {
  return isProduction() && isPostgres(url);
}

function openNeonHttp(url: string): { client: SqlClient; db: FestivalDb } {
  const sql = neon(url);
  const db = drizzleHttp(sql, { schema }) as unknown as FestivalDb;
  return {
    db,
    client: {
      async exec(statement) {
        await sql.query(statement);
      },
      async query(statement, args = []) {
        const prepared = toPostgres(statement, args);
        const rows = await sql.query(prepared.text, prepared.args);
        return rows as Record<string, unknown>[];
      },
    },
  };
}

function openNeonPool(url: string): { client: SqlClient; db: FestivalDb } {
  const pool = new Pool({ connectionString: url });
  const db = drizzleWs(pool, { schema });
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

async function openNeon(url: string): Promise<{ client: SqlClient; db: FestivalDb }> {
  return usesNeonHttpDriver(url) ? openNeonHttp(url) : openNeonPool(url);
}

/**
 * Votes still need a transaction. The HTTP driver cannot open one, so production
 * borrows a websocket pool for that call only.
 */
export async function withTransaction<T>(database: FestivalDb, run: (tx: FestivalDb) => Promise<T>): Promise<T> {
  if (!usesNeonHttpDriver()) {
    return database.transaction(async (tx) => run(tx as FestivalDb));
  }
  const pool = new Pool({ connectionString: databaseUrl() });
  try {
    const db = drizzleWs(pool, { schema });
    return await db.transaction(async (tx) => run(tx as FestivalDb));
  } finally {
    await pool.end();
  }
}

/** Deploy applies neon.sql. A production isolate must not repeat that work. */
export async function prepareDatabase(client: SqlClient, database: FestivalDb): Promise<void> {
  if (isProduction()) {
    await ensureStampCatalog(database);
    return;
  }
  await migrate(client);
  await ensureStampCatalog(database);
  if (shouldSeedOnEmpty()) {
    const { ensureSeedCovers, ensureSeedFaces, ensureSeedOshi, seedIfEmpty } = await import("./seed");
    await seedIfEmpty(database);
    await ensureSeedFaces(database);
    await ensureSeedOshi(database);
    await ensureSeedCovers(database);
    await ensureDevGallery(database);
    await ensureDevTalk(database);
  }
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
      await prepareDatabase(opened.client, opened.db);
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
