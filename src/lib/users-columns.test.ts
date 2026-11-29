import { getTableColumns } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { users } from "./db/schema";

describe("users table", () => {
  it("keeps only the internal id, numeric github id, role, and created at", async () => {
    expect(Object.keys(getTableColumns(users)).sort()).toEqual(["createdAt", "githubId", "iconKey", "id", "nickname", "role"]);
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    const info = await opened.client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'");
    const columns = info.map((row) => String(row.column_name));
    expect(columns.sort()).toEqual(["created_at", "github_id", "icon_key", "id", "nickname", "role"]);
    expect(columns).not.toContain("github_login");
    expect(columns).not.toContain("name");
    expect(columns).not.toContain("avatar_url");
  });

  it("rebuilds an older users table and drops the stored login, name, and avatar", async () => {
    const opened = await openDatabase(":memory:");
    await opened.client.exec(`CREATE TABLE users (
      id TEXT PRIMARY KEY,
      github_id TEXT NOT NULL UNIQUE,
      github_login TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      avatar_url TEXT,
      created_at BIGINT NOT NULL
    )`);
    await opened.client.query(
      "INSERT INTO users (id, github_id, github_login, name, avatar_url, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      ["user_admin", "dev:festival-admin", "festival-admin", "祭の運営", "https://example.test/a.png", 1],
    );
    await migrate(opened.client);
    const info = await opened.client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'");
    const columns = info.map((row) => String(row.column_name));
    expect(columns).not.toContain("github_login");
    expect(columns).not.toContain("name");
    expect(columns).not.toContain("avatar_url");
    const kept = await opened.client.query("SELECT github_id, role FROM users WHERE id = 'user_admin'");
    const row = kept[0];
    const githubId = String(row?.github_id);
    const role = String(row?.role);
    expect(githubId).toMatch(/^\d+$/);
    expect(role).toBe("admin");
  });
});
