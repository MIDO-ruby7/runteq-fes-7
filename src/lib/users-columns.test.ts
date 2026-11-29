import { getTableColumns } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { users } from "./db/schema";

describe("users table", () => {
  it("keeps only the internal id, numeric github id, role, and created at", async () => {
    expect(Object.keys(getTableColumns(users)).sort()).toEqual(["createdAt", "githubId", "id", "role"]);
    const opened = openDatabase(":memory:");
    await migrate(opened.client);
    const info = await opened.client.execute("PRAGMA table_info(users)");
    const columns = info.rows.map((row) => String(Array.isArray(row) ? row[1] : (row as unknown as { name: string }).name));
    expect(columns.sort()).toEqual(["created_at", "github_id", "id", "role"]);
    expect(columns).not.toContain("github_login");
    expect(columns).not.toContain("name");
    expect(columns).not.toContain("avatar_url");
  });

  it("rebuilds an older users table and drops the stored login, name, and avatar", async () => {
    const opened = openDatabase(":memory:");
    await opened.client.execute(`CREATE TABLE users (
      id TEXT PRIMARY KEY,
      github_id TEXT NOT NULL UNIQUE,
      github_login TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      avatar_url TEXT,
      created_at INTEGER NOT NULL
    )`);
    await opened.client.execute({
      sql: "INSERT INTO users (id, github_id, github_login, name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      args: ["user_admin", "dev:festival-admin", "festival-admin", "祭の運営", "https://example.test/a.png", 1],
    });
    await migrate(opened.client);
    const info = await opened.client.execute("PRAGMA table_info(users)");
    const columns = info.rows.map((row) => String(Array.isArray(row) ? row[1] : (row as unknown as { name: string }).name));
    expect(columns).not.toContain("github_login");
    expect(columns).not.toContain("name");
    expect(columns).not.toContain("avatar_url");
    const kept = await opened.client.execute("SELECT github_id, role FROM users WHERE id = 'user_admin'");
    const row = kept.rows[0];
    const githubId = String(Array.isArray(row) ? row[0] : (row as unknown as { github_id: string }).github_id);
    const role = String(Array.isArray(row) ? row[1] : (row as unknown as { role: string }).role);
    expect(githubId).toMatch(/^\d+$/);
    expect(role).toBe("admin");
  });
});
