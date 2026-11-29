import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  githubId: text("github_id").notNull().unique(),
  githubLogin: text("github_login").notNull().unique(),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url"),
  createdAt: integer("created_at").notNull(),
});

export const entries = sqliteTable("entries", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  appUrl: text("app_url").notNull().unique(),
  repoUrl: text("repo_url"),
  imageUrl: text("image_url"),
  techStack: text("tech_stack").notNull(),
  entryType: text("entry_type").notNull(),
  teamMemberNames: text("team_member_names").notNull().default(""),
  teamGithubLogins: text("team_github_logins").notNull().default(""),
  category: text("category").notNull().default(""),
  acknowledged: integer("acknowledged").notNull(),
  hidden: integer("hidden").notNull().default(0),
  verified: integer("verified").notNull().default(1),
  displayName: text("display_name").notNull().default(""),
  cohort: text("cohort").notNull().default(""),
  xUrl: text("x_url"),
  timesUrl: text("times_url"),
  showTimes: text("show_times").notNull().default("no"),
  teamName: text("team_name").notNull().default(""),
  memberLine: text("member_line").notNull().default(""),
  repName: text("rep_name").notNull().default(""),
  memberTimes: text("member_times").notNull().default(""),
  repoPublic: integer("repo_public").notNull().default(1),
  repoNone: integer("repo_none").notNull().default(0),
  highlights: text("highlights").notNull().default(""),
  organizerNote: text("organizer_note").notNull().default(""),
  clipPath: text("clip_path"),
  clipMime: text("clip_mime"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const votes = sqliteTable("votes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  entryId: text("entry_id").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const voteQuestions = sqliteTable("vote_questions", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  required: integer("required").notNull().default(0),
  maxPicks: integer("max_picks").notNull().default(3),
  sortOrder: integer("sort_order").notNull().default(0),
  opensAt: integer("opens_at"),
  closesAt: integer("closes_at"),
  createdAt: integer("created_at").notNull(),
});

export const answers = sqliteTable("answers", {
  id: text("id").primaryKey(),
  questionId: text("question_id").notNull(),
  userId: text("user_id").notNull(),
  entryId: text("entry_id"),
  starValue: integer("star_value"),
  textValue: text("text_value"),
  createdAt: integer("created_at").notNull(),
});

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  userId: text("user_id").notNull(),
  parentId: text("parent_id"),
  body: text("body").notNull(),
  hidden: integer("hidden").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const videoJobs = sqliteTable("video_jobs", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  status: text("status").notNull(),
  approved: integer("approved").notNull().default(0),
  outputPath: text("output_path"),
  error: text("error"),
  script: text("script"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const entryShots = sqliteTable("entry_shots", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  path: text("path").notNull(),
  alt: text("alt").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  cover: integer("cover").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const loginAllowlist = sqliteTable("login_allowlist", {
  githubLogin: text("github_login").primaryKey(),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at").notNull(),
});

export const stamps = sqliteTable("stamps", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  path: text("path").notNull(),
  mime: text("mime").notNull(),
  sortOrder: integer("sort_order").notNull(),
  hidden: integer("hidden").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const reactions = sqliteTable("reactions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  stamp: text("stamp").notNull(),
  createdAt: integer("created_at").notNull(),
});
