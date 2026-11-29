import type { Client } from "@libsql/client";
import { getMaxVotesPerUser } from "../config";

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
  verified INTEGER NOT NULL DEFAULT 1,
  display_name TEXT NOT NULL DEFAULT '',
  cohort TEXT NOT NULL DEFAULT '',
  x_url TEXT,
  times_url TEXT,
  show_times TEXT NOT NULL DEFAULT 'no',
  team_name TEXT NOT NULL DEFAULT '',
  member_line TEXT NOT NULL DEFAULT '',
  rep_name TEXT NOT NULL DEFAULT '',
  member_times TEXT NOT NULL DEFAULT '',
  repo_public INTEGER NOT NULL DEFAULT 1,
  repo_none INTEGER NOT NULL DEFAULT 0,
  highlights TEXT NOT NULL DEFAULT '',
  organizer_note TEXT NOT NULL DEFAULT '',
  clip_path TEXT,
  clip_mime TEXT,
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

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vote_questions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  required INTEGER NOT NULL DEFAULT 0,
  max_picks INTEGER NOT NULL DEFAULT 3,
  sort_order INTEGER NOT NULL DEFAULT 0,
  opens_at INTEGER,
  closes_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  entry_id TEXT,
  star_value INTEGER,
  text_value TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (question_id) REFERENCES vote_questions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS stamps (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  path TEXT NOT NULL,
  mime TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  stamp TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, target_type, target_id, stamp),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS entries_owner_idx ON entries(owner_id);
CREATE INDEX IF NOT EXISTS votes_entry_idx ON votes(entry_id);
CREATE INDEX IF NOT EXISTS answers_question_idx ON answers(question_id);
CREATE INDEX IF NOT EXISTS comments_entry_idx ON comments(entry_id);
CREATE INDEX IF NOT EXISTS reactions_target_idx ON reactions(target_type, target_id);

CREATE TABLE IF NOT EXISTS login_allowlist (
  github_login TEXT PRIMARY KEY,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS video_jobs (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  status TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0,
  output_path TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);
CREATE INDEX IF NOT EXISTS video_jobs_entry_idx ON video_jobs(entry_id);

CREATE TABLE IF NOT EXISTS entry_shots (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  path TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  cover INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (entry_id) REFERENCES entries(id)
);
CREATE INDEX IF NOT EXISTS entry_shots_entry_idx ON entry_shots(entry_id);
`;

const ENTRY_COLUMNS = [
  "verified INTEGER NOT NULL DEFAULT 1",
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
];

async function addColumn(client: Client, table: string, definition: string) {
  const name = definition.split(" ")[0];
  try {
    await client.execute(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/duplicate column/i.test(message) && !message.includes(name ?? "")) {
      if (!/duplicate column name/i.test(message)) throw error;
    }
  }
}

export async function migrate(client: Client): Promise<void> {
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(SCHEMA);
  for (const definition of ENTRY_COLUMNS) {
    await addColumn(client, "entries", definition);
  }
  await addColumn(client, "video_jobs", "script TEXT");
  await addColumn(client, "comments", "parent_id TEXT");
  await client.execute(`UPDATE reactions SET stamp = 'kusa' WHERE stamp = '草w'`);
  await client.execute(`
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
  await client.execute(`UPDATE reactions SET stamp = 'tensai-arawaru' WHERE stamp = 'tensai'`);
  const maxPicks = getMaxVotesPerUser();
  await client.execute({
    sql: `INSERT INTO vote_questions (id, title, kind, required, max_picks, sort_order, opens_at, closes_at, created_at)
          SELECT 'q_default', 'いちばん使いたい', 'pick', 0, ?, 0, NULL, NULL, ?
          WHERE NOT EXISTS (SELECT 1 FROM vote_questions WHERE id = 'q_default')`,
    args: [maxPicks, Date.now()],
  });
}
