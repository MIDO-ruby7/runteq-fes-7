import { bigint, integer, pgTable, text } from "drizzle-orm/pg-core";

const ts = (name: string) => bigint(name, { mode: "number" });

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  githubId: text("github_id").notNull().unique(),
  role: text("role").notNull().default("user"),
  nickname: text("nickname"),
  iconKey: text("icon_key"),
  createdAt: ts("created_at").notNull(),
});

export const entries = pgTable("entries", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  appUrl: text("app_url").notNull().unique(),
  repoUrl: text("repo_url"),
  imageUrl: text("image_url"),
  ogImage: text("og_image"),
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
  deletedAt: ts("deleted_at"),
  clipPath: text("clip_path"),
  clipMime: text("clip_mime"),
  iconPath: text("icon_path").notNull().default(""),
  iconSource: text("icon_source").notNull().default("github"),
  nameReading: text("name_reading").notNull().default(""),
  appReading: text("app_reading").notNull().default(""),
  devStyle: text("dev_style").notNull().default("solo"),
  whyMade: text("why_made").notNull().default(""),
  techComposition: text("tech_composition").notNull().default(""),
  craftPoints: text("craft_points").notNull().default(""),
  youtubeId: text("youtube_id").notNull().default(""),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
});

export const entryContacts = pgTable("entry_contacts", {
  entryId: text("entry_id").primaryKey(),
  realName: text("real_name").notNull().default(""),
  email: text("email").notNull().default(""),
  mattermostId: text("mattermost_id").notNull().default(""),
  contact: text("contact").notNull().default(""),
  cohort: text("cohort").notNull().default(""),
  consentedAt: ts("consented_at").notNull(),
});

export const votes = pgTable("votes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  entryId: text("entry_id").notNull(),
  createdAt: ts("created_at").notNull(),
  comment: text("comment"),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const voteQuestions = pgTable("vote_questions", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  required: integer("required").notNull().default(0),
  maxPicks: integer("max_picks").notNull().default(3),
  sortOrder: integer("sort_order").notNull().default(0),
  opensAt: ts("opens_at"),
  closesAt: ts("closes_at"),
  createdAt: ts("created_at").notNull(),
});

export const answers = pgTable("answers", {
  id: text("id").primaryKey(),
  questionId: text("question_id").notNull(),
  userId: text("user_id").notNull(),
  entryId: text("entry_id"),
  starValue: integer("star_value"),
  textValue: text("text_value"),
  createdAt: ts("created_at").notNull(),
});

export const comments = pgTable("comments", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  userId: text("user_id").notNull(),
  parentId: text("parent_id"),
  body: text("body").notNull(),
  hidden: integer("hidden").notNull().default(0),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at"),
  deletedAt: ts("deleted_at"),
});

export const videoJobs = pgTable("video_jobs", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  status: text("status").notNull(),
  approved: integer("approved").notNull().default(0),
  outputPath: text("output_path"),
  error: text("error"),
  script: text("script"),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
});

export const entryShots = pgTable("entry_shots", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  path: text("path").notNull(),
  alt: text("alt").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  cover: integer("cover").notNull().default(0),
  createdAt: ts("created_at").notNull(),
});

export const loginAllowlist = pgTable("login_allowlist", {
  githubId: text("github_id").primaryKey(),
  note: text("note").notNull().default(""),
  createdAt: ts("created_at").notNull(),
});

export const loginApprovals = pgTable("login_approvals", {
  githubId: text("github_id").primaryKey(),
  status: text("status").notNull(),
  requestedAt: ts("requested_at").notNull(),
  decidedAt: ts("decided_at"),
  cohort: text("cohort").notNull().default(""),
  realName: text("real_name").notNull().default(""),
});

export const stamps = pgTable("stamps", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  path: text("path").notNull(),
  mime: text("mime").notNull(),
  sortOrder: integer("sort_order").notNull(),
  hidden: integer("hidden").notNull().default(0),
  createdAt: ts("created_at").notNull(),
});

export const reactions = pgTable("reactions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  stamp: text("stamp").notNull(),
  createdAt: ts("created_at").notNull(),
});
