import { eq } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { answers, comments, entries, loginAllowlist, reactions, users, votes } from "./db/schema";

export const TOMBSTONE_USER_ID = "user_deleted";

const PERSONAL_ENTRY = {
  displayName: "",
  cohort: "",
  xUrl: null,
  timesUrl: null,
  memberTimes: "",
  teamMemberNames: "",
  memberLine: "",
  repName: "",
  organizerNote: "",
  showTimes: "no",
};

export async function listAllowlist(database: FestivalDb): Promise<string[]> {
  const rows = await database.select({ login: loginAllowlist.githubLogin }).from(loginAllowlist);
  return rows.map((row) => row.login);
}

export async function addAllowlist(database: FestivalDb, loginRaw: string, note = ""): Promise<void> {
  const login = loginRaw.trim().toLowerCase().replace(/^@/, "");
  if (!login) return;
  await database
    .insert(loginAllowlist)
    .values({ githubLogin: login, note: note.slice(0, 80), createdAt: Date.now() })
    .onConflictDoUpdate({ target: loginAllowlist.githubLogin, set: { note: note.slice(0, 80) } });
}

export async function removeAllowlist(database: FestivalDb, loginRaw: string): Promise<void> {
  const login = loginRaw.trim().toLowerCase().replace(/^@/, "");
  await database.delete(loginAllowlist).where(eq(loginAllowlist.githubLogin, login));
}

async function tombstone(database: FestivalDb): Promise<void> {
  const existing = await database.select({ id: users.id }).from(users).where(eq(users.id, TOMBSTONE_USER_ID)).limit(1);
  if (existing[0]) return;
  await database.insert(users).values({
    id: TOMBSTONE_USER_ID,
    githubId: "deleted",
    githubLogin: "deleted",
    name: "削除済み",
    avatarUrl: null,
    createdAt: Date.now(),
  });
}

export async function deleteUserData(database: FestivalDb, userId: string): Promise<void> {
  if (userId === TOMBSTONE_USER_ID) return;
  await tombstone(database);
  await database.delete(reactions).where(eq(reactions.userId, userId));
  await database.delete(comments).where(eq(comments.userId, userId));
  await database.delete(answers).where(eq(answers.userId, userId));
  await database.delete(votes).where(eq(votes.userId, userId));
  await database
    .update(entries)
    .set({ ownerId: TOMBSTONE_USER_ID, ...PERSONAL_ENTRY, updatedAt: Date.now() })
    .where(eq(entries.ownerId, userId));
  await database.delete(users).where(eq(users.id, userId));
}

export async function purgePersonalData(database: FestivalDb, keepLogins: string[]): Promise<number> {
  const keep = new Set(keepLogins.map((login) => login.trim().toLowerCase()));
  keep.add("deleted");
  const people = await database.select({ id: users.id, login: users.githubLogin }).from(users);
  let removed = 0;
  for (const person of people) {
    if (keep.has(person.login.toLowerCase())) continue;
    await deleteUserData(database, person.id);
    removed += 1;
  }
  return removed;
}
