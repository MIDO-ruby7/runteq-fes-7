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
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const votes = sqliteTable("votes", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  entryId: text("entry_id").notNull(),
  createdAt: integer("created_at").notNull(),
});
