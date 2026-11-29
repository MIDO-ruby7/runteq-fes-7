import { describe, expect, it } from "vitest";
import { prepareDatabase, usesNeonHttpDriver, type FestivalDb } from "./client";
import type { SqlClient } from "./sql-client";
import { FESTIVAL_STAMPS } from "../stamps";

function client(): SqlClient & { statements: string[] } {
  const statements: string[] = [];
  return {
    statements,
    async exec(statement) {
      statements.push(statement);
    },
    async query() {
      return [];
    },
  };
}

function catalog(ids: { id: string; sortOrder: number }[]) {
  let selects = 0;
  const inserted: { id: string }[][] = [];
  const database = {
    select() {
      selects += 1;
      return { from: () => Promise.resolve(ids) };
    },
    insert() {
      return {
        values: async (rows: { id: string }[]) => {
          inserted.push(rows);
        },
      };
    },
  } as unknown as FestivalDb;
  return { database, inserted, selects: () => selects };
}

describe("production database startup", () => {
  it("uses the Neon HTTP driver only in production", () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    expect(usesNeonHttpDriver("postgres://user:pass@ep.neon.tech/db")).toBe(true);
    expect(usesNeonHttpDriver("file:/tmp/festival.db")).toBe(false);
    process.env.NODE_ENV = "test";
    expect(usesNeonHttpDriver("postgres://user:pass@ep.neon.tech/db")).toBe(false);
    process.env.NODE_ENV = previous;
  });

  it("skips migrate in production and looks up the stamp catalog once per database", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const sql = client();
      const stamps = catalog(FESTIVAL_STAMPS.map((stamp, index) => ({ id: stamp.id, sortOrder: index })));
      await prepareDatabase(sql, stamps.database);
      await prepareDatabase(sql, stamps.database);
      expect(sql.statements).toEqual([]);
      expect(stamps.selects()).toBe(1);
      expect(stamps.inserted).toEqual([]);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  it("inserts only the missing stamps, then reuses that result", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const stamps = catalog([]);
      await prepareDatabase(client(), stamps.database);
      await prepareDatabase(client(), stamps.database);
      expect(stamps.selects()).toBe(1);
      expect(stamps.inserted).toHaveLength(1);
      expect(stamps.inserted[0]?.map((row) => row.id)).toEqual(FESTIVAL_STAMPS.map((stamp) => stamp.id));
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  it("still migrates outside production", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "test";
    try {
      const sql = client();
      const stamps = catalog(FESTIVAL_STAMPS.map((stamp, index) => ({ id: stamp.id, sortOrder: index })));
      await prepareDatabase(sql, stamps.database);
      expect(sql.statements.some((statement) => statement.includes("CREATE TABLE IF NOT EXISTS users"))).toBe(true);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
