import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { migrate } from "./migrate";
import { NEON_SCHEMA } from "./neon-schema";

describe("embedded neon schema", () => {
  it("matches deploy/neon.sql", () => {
    const file = fs.readFileSync(path.join(process.cwd(), "deploy", "neon.sql"), "utf8");
    expect(NEON_SCHEMA).toBe(file);
  });

  it("applies the schema without reading the filesystem", async () => {
    const readFileSync = vi.spyOn(fs, "readFileSync").mockImplementation(() => {
      throw new Error("migrate read a file");
    });
    const statements: string[] = [];
    await migrate({
      async exec(statement) {
        statements.push(statement);
      },
      async query() {
        return [];
      },
    });
    expect(statements.some((statement) => statement.includes("CREATE TABLE IF NOT EXISTS users"))).toBe(true);
    expect(readFileSync).not.toHaveBeenCalled();
    readFileSync.mockRestore();
  });
});
