import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { shouldSeedOnEmpty } from "../config";
import { migrate } from "./migrate";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";
import { ensureDevTalk } from "../dev-talk";
import { ensureStampCatalog } from "../stamp-catalog";
import { ensureDevGallery } from "../shot-store";

export type FestivalDb = LibSQLDatabase<typeof schema>;

export function openDatabase(url: string, authToken?: string): { client: Client; db: FestivalDb } {
  if (process.env.VITEST && DEV_FESTIVAL_DB.test(url)) {
    throw new Error("Tests cannot open data/festival.db. Use :memory: so fixture stamps stay out of the dev list.");
  }
  const client = createClient(authToken ? { url, authToken } : { url });
  const db = drizzle(client, { schema });
  return { client, db };
}

const DEV_FESTIVAL_DB = /(?:^|\/)festival\.db(?:\?|$)/;

export function databaseUrl(): string {
  const configured = process.env.DATABASE_URL || "file:data/festival.db";
  if (process.env.VITEST && DEV_FESTIVAL_DB.test(configured)) return "file:/tmp/runteq-fes-vitest.db";
  return configured;
}

function ensureFileDir(url: string) {
  if (!url.startsWith("file:")) return;
  const file = url.slice("file:".length);
  if (!file || file === ":memory:" || file.startsWith(":memory:")) return;
  const absolute = path.isAbsolute(file) ? file : path.resolve(file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
}

type Bundle = { client: Client; db: FestivalDb; ready: Promise<void> };

const globalForDb = globalThis as unknown as { festivalDb?: Bundle };

export function getDbBundle(): Bundle {
  if (!globalForDb.festivalDb) {
    const url = databaseUrl();
    const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;
    ensureFileDir(url);
    const opened = openDatabase(url, authToken);
    const ready = (async () => {
      await migrate(opened.client);
      await ensureStampCatalog(opened.db);
      if (shouldSeedOnEmpty()) {
        await seedIfEmpty(opened.db);
        await ensureDevGallery(opened.db);
        await ensureDevTalk(opened.db);
      }
    })();
    globalForDb.festivalDb = { ...opened, ready };
  }
  return globalForDb.festivalDb;
}

export async function db(): Promise<FestivalDb> {
  const bundle = getDbBundle();
  await bundle.ready;
  return bundle.db;
}
