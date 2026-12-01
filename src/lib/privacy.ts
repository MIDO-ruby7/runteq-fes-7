import { eq } from "drizzle-orm";
import { deleteContactsForEntries } from "./contacts";
import type { FestivalDb } from "./db/client";
import { answers, comments, entries, loginAllowlist, reactions, users, votes } from "./db/schema";
import { clearApprovalPersonalFields } from "./login-approvals";
import { isAdminGithubId } from "./config";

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
  iconPath: "",
  iconSource: "github",
  nameReading: "",
  appReading: "",
};

export async function listAllowlist(database: FestivalDb): Promise<string[]> {
  const rows = await database.select({ githubId: loginAllowlist.githubId }).from(loginAllowlist);
  return rows.map((row) => row.githubId);
}

export async function addAllowlist(database: FestivalDb, githubIdRaw: string, note = ""): Promise<void> {
  const githubId = githubIdRaw.trim();
  if (!/^\d+$/.test(githubId)) return;
  await database
    .insert(loginAllowlist)
    .values({ githubId, note: note.slice(0, 80), createdAt: Date.now() })
    .onConflictDoUpdate({ target: loginAllowlist.githubId, set: { note: note.slice(0, 80) } });
}

export async function removeAllowlist(database: FestivalDb, githubIdRaw: string): Promise<void> {
  const githubId = githubIdRaw.trim();
  await database.delete(loginAllowlist).where(eq(loginAllowlist.githubId, githubId));
}

async function tombstone(database: FestivalDb): Promise<void> {
  const existing = await database.select({ id: users.id }).from(users).where(eq(users.id, TOMBSTONE_USER_ID)).limit(1);
  if (existing[0]) return;
  await database.insert(users).values({
    id: TOMBSTONE_USER_ID,
    githubId: "0",
    role: "user",
    createdAt: Date.now(),
  });
}

export async function deleteUserData(database: FestivalDb, userId: string): Promise<void> {
  if (userId === TOMBSTONE_USER_ID) return;
  const person = await database.select({ githubId: users.githubId }).from(users).where(eq(users.id, userId)).limit(1);
  await tombstone(database);
  await database.delete(reactions).where(eq(reactions.userId, userId));
  await database.delete(comments).where(eq(comments.userId, userId));
  await database.delete(answers).where(eq(answers.userId, userId));
  await database.delete(votes).where(eq(votes.userId, userId));
  const owned = await database.select({ id: entries.id }).from(entries).where(eq(entries.ownerId, userId));
  await deleteContactsForEntries(database, owned.map((row) => row.id));
  await database
    .update(entries)
    .set({ ownerId: TOMBSTONE_USER_ID, ...PERSONAL_ENTRY, updatedAt: Date.now() })
    .where(eq(entries.ownerId, userId));
  await database.delete(users).where(eq(users.id, userId));
  if (person[0]?.githubId) await clearApprovalPersonalFields(database, person[0].githubId);
}

export async function purgePersonalData(database: FestivalDb): Promise<number> {
  const people = await database.select({ id: users.id, githubId: users.githubId }).from(users);
  let removed = 0;
  for (const person of people) {
    if (person.id === TOMBSTONE_USER_ID || isAdminGithubId(person.githubId)) continue;
    await deleteUserData(database, person.id);
    removed += 1;
  }
  await clearApprovalPersonalFields(database);
  return removed;
}
