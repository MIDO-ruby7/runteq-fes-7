import fs from "node:fs";
import path from "node:path";
import { getMaxVotesPerUser } from "../config";
import { devGithubId } from "../github-identity";
import { splitSql, type SqlClient } from "./sql-client";

const ENTRY_COLUMNS = [
  "display_name TEXT NOT NULL DEFAULT ''",
  "cohort TEXT NOT NULL DEFAULT ''",
  "x_url TEXT",
  "times_url TEXT",
  "show_times TEXT NOT NULL DEFAULT 'no'",
  "team_name TEXT NOT NULL DEFAULT ''",
  "member_line TEXT NOT NULL DEFAULT ''",
  "rep_name TEXT NOT NULL DEFAULT ''",
  "member_times TEXT NOT NULL DEFAULT ''",
  "repo_public INTEGER NOT NULL DEFAULT 1",
  "repo_none INTEGER NOT NULL DEFAULT 0",
  "highlights TEXT NOT NULL DEFAULT ''",
  "organizer_note TEXT NOT NULL DEFAULT ''",
  "clip_path TEXT",
  "clip_mime TEXT",
  "verified INTEGER NOT NULL DEFAULT 1",
  "category TEXT NOT NULL DEFAULT ''",
  "team_member_names TEXT NOT NULL DEFAULT ''",
  "team_github_logins TEXT NOT NULL DEFAULT ''",
];

async function addColumn(client: SqlClient, table: string, definition: string) {
  const name = definition.split(" ")[0];
  try {
    await client.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate column/i.test(message) && !message.includes(name ?? "")) throw error;
  }
}

async function columnNames(client: SqlClient, table: string): Promise<string[]> {
  const rows = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name = $1",
    [table],
  );
  return rows.map((row) => String(row.column_name ?? ""));
}

function cell(row: Record<string, unknown>, key: string): string {
  return String(row[key] ?? "");
}

async function shrinkUsers(client: SqlClient): Promise<void> {
  const columns = await columnNames(client, "users");
  if (!columns.includes("github_login")) return;
  await client.exec("ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'");
  const people = await client.query("SELECT id, github_id, github_login, created_at, role FROM users");
  for (const row of people) {
    const login = cell(row, "github_login");
    const storedId = cell(row, "github_id");
    const githubId = /^\d+$/.test(storedId) ? storedId : devGithubId(login);
    const role = login.toLowerCase() === "festival-admin" || cell(row, "role") === "admin" ? "admin" : "user";
    await client.query("UPDATE users SET github_id = $1, role = $2 WHERE id = $3", [githubId, role, cell(row, "id")]);
  }
  await client.exec("ALTER TABLE users DROP COLUMN IF EXISTS avatar_url");
  await client.exec("ALTER TABLE users DROP COLUMN IF EXISTS name");
  await client.exec("ALTER TABLE users DROP COLUMN IF EXISTS github_login");
}

export async function migrate(client: SqlClient): Promise<void> {
  await shrinkUsers(client);
  const file = path.join(process.cwd(), "deploy", "neon.sql");
  const script = fs.readFileSync(file, "utf8");
  for (const statement of splitSql(script)) {
    await client.exec(statement);
  }
  if ((await columnNames(client, "entries")).length > 0) {
    for (const definition of ENTRY_COLUMNS) await addColumn(client, "entries", definition);
  }
  if ((await columnNames(client, "video_jobs")).length > 0) await addColumn(client, "video_jobs", "script TEXT");
  if ((await columnNames(client, "comments")).length > 0) await addColumn(client, "comments", "parent_id TEXT");
  if ((await columnNames(client, "reactions")).includes("stamp")) {
    await client.exec(`UPDATE reactions SET stamp = 'kusa' WHERE stamp = '草w'`);
    await client.exec(`
      DELETE FROM reactions
      WHERE stamp = 'tensai'
        AND EXISTS (
          SELECT 1 FROM reactions AS kept
          WHERE kept.user_id = reactions.user_id
            AND kept.target_type = reactions.target_type
            AND kept.target_id = reactions.target_id
            AND kept.stamp = 'tensai-arawaru'
            AND kept.id != reactions.id
        )
    `);
    await client.exec(`UPDATE reactions SET stamp = 'tensai-arawaru' WHERE stamp = 'tensai'`);
  }
  const maxPicks = getMaxVotesPerUser();
  await client.query(
    `INSERT INTO vote_questions (id, title, kind, required, max_picks, sort_order, opens_at, closes_at, created_at)
     SELECT 'q_default', 'いちばん使いたい', 'pick', 0, $1, 0, NULL, NULL, $2
     WHERE NOT EXISTS (SELECT 1 FROM vote_questions WHERE id = 'q_default')`,
    [maxPicks, Date.now()],
  );
}
