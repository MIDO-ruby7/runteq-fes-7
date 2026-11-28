import type { Client } from "@libsql/client";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  github_id TEXT NOT NULL UNIQUE,
  github_login TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar_url TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  app_url TEXT NOT NULL UNIQUE,
  repo_url TEXT,
  image_url TEXT,
  tech_stack TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  team_member_names TEXT NOT NULL DEFAULT '',
  team_github_logins TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  acknowledged INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, entry_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);

CREATE INDEX IF NOT EXISTS entries_owner_idx ON entries(owner_id);
CREATE INDEX IF NOT EXISTS votes_entry_idx ON votes(entry_id);
`;

export async function migrate(client: Client): Promise<void> {
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(SCHEMA);
}
