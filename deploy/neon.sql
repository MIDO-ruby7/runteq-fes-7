-- Postgres schema for 第7回 RUNTEQ祭.
-- Production applies this from deploy.sh. Local tests use the same file through PGlite.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  github_id TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  app_url TEXT NOT NULL UNIQUE,
  repo_url TEXT,
  image_url TEXT,
  og_image TEXT,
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
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS entry_shots (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id),
  path TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  cover INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  entry_id TEXT NOT NULL REFERENCES entries(id),
  created_at BIGINT NOT NULL,
  comment TEXT,
  UNIQUE (user_id, entry_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  parent_id TEXT,
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS stamps (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  path TEXT NOT NULL,
  mime TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS reactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  stamp TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  UNIQUE (user_id, target_type, target_id, stamp)
);

CREATE TABLE IF NOT EXISTS video_jobs (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id),
  status TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0,
  output_path TEXT,
  error TEXT,
  script TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_allowlist (
  github_id TEXT PRIMARY KEY,
  note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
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
  opens_at BIGINT,
  closes_at BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS answers (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  entry_id TEXT,
  star_value INTEGER,
  text_value TEXT,
  created_at BIGINT NOT NULL
);

ALTER TABLE entries ADD COLUMN IF NOT EXISTS icon_path TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS icon_source TEXT NOT NULL DEFAULT 'github';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS name_reading TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS app_reading TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS dev_style TEXT NOT NULL DEFAULT 'solo';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'entries_dev_style_check'
  ) THEN
    ALTER TABLE entries
      ADD CONSTRAINT entries_dev_style_check CHECK (dev_style IN ('solo', 'team'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS entry_contacts (
  entry_id TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  real_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  mattermost_id TEXT NOT NULL DEFAULT '',
  cohort TEXT NOT NULL DEFAULT '',
  consented_at BIGINT NOT NULL
);

ALTER TABLE entry_contacts ADD COLUMN IF NOT EXISTS contact TEXT NOT NULL DEFAULT '';

ALTER TABLE users DROP COLUMN IF EXISTS github_login;
ALTER TABLE users DROP COLUMN IF EXISTS name;
ALTER TABLE users DROP COLUMN IF EXISTS avatar_url;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS icon_key TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'login_allowlist' AND column_name = 'github_login'
  ) THEN
    DROP TABLE login_allowlist;
    CREATE TABLE login_allowlist (
      github_id TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      created_at BIGINT NOT NULL
    );
  END IF;
END $$;

INSERT INTO stamps (id, label, path, mime, sort_order, hidden, created_at) VALUES
('sai', '祭', '/stamps/sai.png', 'image/png', 0, 0, 0),
('thanks', '大感謝', '/stamps/thanks.svg', 'image/svg+xml', 1, 0, 0),
('sugoi', 'すごい', '/stamps/sugoi.png', 'image/png', 2, 0, 0),
('use', '使いたい', '/stamps/use.png', 'image/png', 3, 0, 0),
('wakari', 'わかりみが深い', '/stamps/wakari.png', 'image/png', 4, 0, 0),
('kusa', '草', '/stamps/kusa.png', 'image/png', 5, 0, 0),
('tensai-arawaru', '天才現る', '/stamps/tensai-arawaru.png', 'image/png', 6, 0, 0),
('be-open', 'Be Open', '/stamps/be-open.png', 'image/png', 7, 0, 0),
('nice-active', 'Nice Active', '/stamps/nice-active.png', 'image/png', 8, 0, 0),
('give-first', 'Give First', '/stamps/give-first.png', 'image/png', 9, 0, 0),
('geek-out', 'Geek Out', '/stamps/geek-out.png', 'image/png', 10, 0, 0),
('take-ownership', 'Take Ownership', '/stamps/take-ownership.png', 'image/png', 11, 0, 0),
('lgtm', 'LGTM', '/stamps/lgtm.png', 'image/png', 12, 0, 0),
('move-fast', 'Move Fast', '/stamps/move-fast.png', 'image/png', 13, 0, 0),
('gorilla', 'ゴリラ', '/stamps/gorilla.gif', 'image/gif', 14, 0, 0),
('sense-oni', 'センス鬼', '/stamps/sense-oni.png', 'image/png', 15, 0, 0),
('odoroki-neko', 'びっくり猫', '/stamps/odoroki-neko.gif', 'image/gif', 16, 0, 0),
('paisen', 'パイセン', '/stamps/paisen.png', 'image/png', 17, 0, 0),
('kami', '神', '/stamps/kami.gif', 'image/gif', 18, 0, 0),
('party-parrot', 'パーティーパロット', '/stamps/party-parrot.gif', 'image/gif', 19, 0, 0),
('sake', '酒', '/stamps/sake.png', 'image/png', 20, 0, 0),
('bijuyoi', 'ビジュ良', '/stamps/bijuyoi.gif', 'image/gif', 21, 0, 0)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS login_approvals (
  github_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  requested_at BIGINT NOT NULL,
  decided_at BIGINT
);

ALTER TABLE votes ADD COLUMN IF NOT EXISTS comment TEXT;

ALTER TABLE entries ADD COLUMN IF NOT EXISTS og_image TEXT;

-- Submitted apps are public immediately. Older rows saved with verified = 0 never appeared.
-- Idempotent: rows that are already 1 stay 1. The hidden flag is left alone.
UPDATE entries SET verified = 1 WHERE verified = 0;

ALTER TABLE comments ADD COLUMN IF NOT EXISTS updated_at BIGINT;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS deleted_at BIGINT;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS deleted_at BIGINT;

ALTER TABLE entries ADD COLUMN IF NOT EXISTS why_made TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS tech_composition TEXT NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS craft_points TEXT NOT NULL DEFAULT '';

ALTER TABLE entries ADD COLUMN IF NOT EXISTS youtube_id TEXT NOT NULL DEFAULT '';

ALTER TABLE login_approvals ADD COLUMN IF NOT EXISTS cohort TEXT NOT NULL DEFAULT '';
ALTER TABLE login_approvals ADD COLUMN IF NOT EXISTS real_name TEXT NOT NULL DEFAULT '';
