import { and, asc, count, desc, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { entryMatchesQuery } from "../list-search";
import { canEditEntry, isVotingOpen, type FestivalCalendar } from "../phase";
import { loadVotingOpen } from "../settings";
import type { AdminEntry, EntryDetail, EntryDraft, PublicEntry, VotingEntry } from "../types";
import { parseEntryForm } from "../validators";
import { isGithubLogin } from "../urls";
import { getAdminIds, getAdminLogins } from "../config";
import { avatarFor, devGithubId, loginFor, rememberLogin, userIcon, userLabel } from "../github-identity";
import { evaluateVote, ownershipBlock, type VoteDecision } from "../vote-rules";
import { withTransaction, type FestivalDb } from "./client";
import { saveContact } from "../contacts";
import { entries, users, votes } from "./schema";

export type DbUser = {
  id: string;
  githubId: string;
  role: "admin" | "user";
  nickname: string | null;
  iconKey: string | null;
};

type EntryRow = {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string | null;
  imageUrl: string | null;
  ogImage: string | null;
  techStack: string;
  entryType: string;
  teamMemberNames: string;
  teamGithubLogins: string;
  category: string;
  hidden: number;
  verified: number;
  displayName: string;
  cohort: string;
  xUrl: string | null;
  timesUrl: string | null;
  showTimes: string;
  teamName: string;
  memberLine: string;
  repName: string;
  memberTimes: string;
  repoPublic: number;
  repoNone: number;
  highlights: string;
  organizerNote: string;
  clipPath: string | null;
  clipMime: string | null;
  iconPath: string;
  iconSource: string;
  nameReading: string;
  appReading: string;
  devStyle: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
  youtubeId: string;
  createdAt: number;
  ownerGithubId: string;
  ownerIconKey: string | null;
};

function iconUrl(row: EntryRow): string {
  if (row.iconSource === "upload" && row.iconPath) {
    if (row.iconPath.startsWith("/") || row.iconPath.startsWith("https://")) return row.iconPath;
    return `/api/media/${row.iconPath}`;
  }
  return avatarFor(row.ownerGithubId) ?? "";
}

function publicTimes(row: EntryRow): string | null {
  if (row.showTimes === "no" || row.showTimes === "none") return null;
  if (row.showTimes === "rep" || row.showTimes === "yes") return row.timesUrl;
  const lines = [row.timesUrl, row.memberTimes].filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

function splitLogins(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function toPublic(row: EntryRow): PublicEntry {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    appUrl: row.appUrl,
    imageUrl: row.imageUrl,
    ogImage: row.ogImage,
    techStack: row.techStack,
    entryType: row.entryType === "team" ? "team" : "individual",
    teamMemberNames: row.teamMemberNames,
    category: row.category,
    ownerName: "",
    ownerLogin: "",
    createdAt: row.createdAt,
    displayName: row.displayName,
    devStyle: row.devStyle === "team" ? "team" : "solo",
    iconUrl: iconUrl(row),
    authorIcon: userIcon(row.ownerIconKey, row.ownerGithubId) ?? iconUrl(row),
    nameReading: row.nameReading,
    appReading: row.appReading,
    xUrl: row.xUrl,
    publicTimes: publicTimes(row),
    highlights: row.highlights,
    whyMade: row.whyMade,
    techComposition: row.techComposition,
    craftPoints: row.craftPoints,
    youtubeId: row.youtubeId,
    teamName: row.teamName,
    memberLine: row.memberLine,
    repName: row.repName,
    clipPath: row.clipPath,
    clipMime: row.clipMime,
    repoUrl: row.repoNone === 1 || row.repoPublic !== 1 ? null : row.repoUrl,
  };
}

function toDetail(row: EntryRow): EntryDetail {
  return {
    ...toPublic(row),
    hidden: row.hidden === 1,
    verified: row.verified !== 0,
    ownerId: row.ownerId,
    teamGithubLogins: splitLogins(row.teamGithubLogins),
    iconPath: row.iconPath,
    iconSource: row.iconSource,
    cohort: row.cohort,
    timesUrl: row.timesUrl,
    showTimes: row.showTimes,
    memberTimes: row.memberTimes,
    repoPublic: row.repoPublic === 1,
    repoNone: row.repoNone === 1,
    organizerNote: row.organizerNote,
  };
}

const entryColumns = {
  id: entries.id,
  ownerId: entries.ownerId,
  name: entries.name,
  description: entries.description,
  appUrl: entries.appUrl,
  repoUrl: entries.repoUrl,
  imageUrl: entries.imageUrl,
  ogImage: entries.ogImage,
  techStack: entries.techStack,
  entryType: entries.entryType,
  teamMemberNames: entries.teamMemberNames,
  teamGithubLogins: entries.teamGithubLogins,
  category: entries.category,
  hidden: entries.hidden,
  verified: entries.verified,
  displayName: entries.displayName,
  cohort: entries.cohort,
  xUrl: entries.xUrl,
  timesUrl: entries.timesUrl,
  showTimes: entries.showTimes,
  teamName: entries.teamName,
  memberLine: entries.memberLine,
  repName: entries.repName,
  memberTimes: entries.memberTimes,
  repoPublic: entries.repoPublic,
  repoNone: entries.repoNone,
  highlights: entries.highlights,
  organizerNote: entries.organizerNote,
  iconPath: entries.iconPath,
  iconSource: entries.iconSource,
  nameReading: entries.nameReading,
  appReading: entries.appReading,
  devStyle: entries.devStyle,
  whyMade: entries.whyMade,
  techComposition: entries.techComposition,
  craftPoints: entries.craftPoints,
  youtubeId: entries.youtubeId,
  clipPath: entries.clipPath,
  clipMime: entries.clipMime,
  createdAt: entries.createdAt,
  ownerGithubId: users.githubId,
  ownerIconKey: users.iconKey,
};

export async function findUserById(database: FestivalDb, id: string): Promise<DbUser | null> {
  const rows = await database.select().from(users).where(eq(users.id, id)).limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    githubId: row.githubId,
    role: row.role === "admin" ? "admin" : "user",
    nickname: row.nickname,
    iconKey: row.iconKey,
  };
}

function roleFor(login: string, githubId: string): "admin" | "user" {
  if (getAdminIds().includes(githubId.trim())) return "admin";
  return getAdminLogins().includes(login.trim().toLowerCase()) ? "admin" : "user";
}

export async function upsertDevUser(
  database: FestivalDb,
  loginRaw: string,
): Promise<{ ok: true; user: DbUser } | { ok: false; error: string }> {
  const login = loginRaw.trim().toLowerCase();
  if (!isGithubLogin(login)) {
    return { ok: false, error: "GitHubのユーザー名の形ではありません。" };
  }
  const githubId = devGithubId(login);
  rememberLogin(githubId, login);
  const found = await database.select().from(users).where(eq(users.githubId, githubId)).limit(1);
  const role = roleFor(login, githubId);
  if (found[0]) {
    if (found[0].role !== role) {
      await database.update(users).set({ role }).where(eq(users.id, found[0].id));
    }
    return { ok: true, user: { id: found[0].id, githubId, role, nickname: found[0].nickname, iconKey: found[0].iconKey } };
  }
  const id = crypto.randomUUID();
  await database.insert(users).values({ id, githubId, role, createdAt: Date.now() });
  return { ok: true, user: { id, githubId, role, nickname: null, iconKey: null } };
}

export async function upsertGithubUser(
  database: FestivalDb,
  profile: { githubId: string; login: string },
): Promise<DbUser> {
  const login = profile.login.trim().toLowerCase();
  rememberLogin(profile.githubId, login);
  const role = roleFor(login, profile.githubId);
  const byGithub = await database.select().from(users).where(eq(users.githubId, profile.githubId)).limit(1);
  if (byGithub[0]) {
    if (byGithub[0].role !== role) {
      await database.update(users).set({ role }).where(eq(users.id, byGithub[0].id));
    }
    return { id: byGithub[0].id, githubId: profile.githubId, role, nickname: byGithub[0].nickname, iconKey: byGithub[0].iconKey };
  }
  const id = crypto.randomUUID();
  await database.insert(users).values({ id, githubId: profile.githubId, role, createdAt: Date.now() });
  return { id, githubId: profile.githubId, role, nickname: null, iconKey: null };
}

export async function saveUserProfile(
  database: FestivalDb,
  userId: string,
  profile: { nickname: string | null; iconKey: string | null },
): Promise<void> {
  await database.update(users).set({ nickname: profile.nickname, iconKey: profile.iconKey }).where(eq(users.id, userId));
}

export type EntryFilters = {
  q?: string;
  category?: string;
  entryType?: string;
  sort?: string;
  includeHidden?: boolean;
};

async function selectEntries(database: FestivalDb, filters: EntryFilters): Promise<EntryRow[]> {
  const conditions = [];
  conditions.push(isNull(entries.deletedAt));
  if (!filters.includeHidden) {
    conditions.push(eq(entries.hidden, 0));
    conditions.push(eq(entries.verified, 1));
  }
  if (filters.entryType === "individual" || filters.entryType === "team") {
    conditions.push(eq(entries.entryType, filters.entryType));
  }
  if (filters.category) conditions.push(eq(entries.category, filters.category));
  const oldest = filters.sort === "old";
  const rows = await database
    .select(entryColumns)
    .from(entries)
    .innerJoin(users, eq(entries.ownerId, users.id))
    .where(and(...conditions))
    .orderBy(oldest ? asc(entries.createdAt) : desc(entries.createdAt), asc(entries.id));
  const query = filters.q?.trim() ?? "";
  if (!query) return rows;
  return rows.filter((row) => entryMatchesQuery(row, query));
}

export async function listPublicEntries(database: FestivalDb, filters: EntryFilters): Promise<PublicEntry[]> {
  const rows = await selectEntries(database, { ...filters, includeHidden: false });
  return rows.map(toPublic);
}

export async function listCategories(database: FestivalDb): Promise<string[]> {
  const rows = await database
    .select({ category: entries.category })
    .from(entries)
    .where(eq(entries.hidden, 0));
  return [...new Set(rows.map((row) => row.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
}

export async function listForVoting(
  database: FestivalDb,
  viewer: { id: string; githubId: string } | null,
): Promise<{ entries: VotingEntry[]; used: number }> {
  const rows = await selectEntries(database, {});
  let voted = new Set<string>();
  const mineComments = new Map<string, string | null>();
  const viewerLogin = viewer ? (await loginFor(viewer.githubId)) ?? "" : "";
  if (viewer) {
    const mine = await database.select({ entryId: votes.entryId, comment: votes.comment }).from(votes).where(eq(votes.userId, viewer.id));
    voted = new Set(mine.map((row) => row.entryId));
    for (const row of mine) mineComments.set(row.entryId, row.comment);
  }
  const ownerLogins = new Map<string, string>();
  for (const row of rows) {
    if (!ownerLogins.has(row.ownerGithubId)) ownerLogins.set(row.ownerGithubId, (await loginFor(row.ownerGithubId)) ?? "");
  }
  return {
    used: voted.size,
    entries: rows.map((row) => ({
      ...toPublic(row),
      votedByMe: voted.has(row.id),
      myComment: mineComments.get(row.id) ?? null,
      block: viewer
        ? ownershipBlock(
            { id: viewer.id, githubLogin: viewerLogin },
            {
              ownerId: row.ownerId,
              ownerGithubLogin: ownerLogins.get(row.ownerGithubId) ?? "",
              teamGithubLogins: splitLogins(row.teamGithubLogins),
            },
          )
        : null,
    })),
  };
}

export async function getEntryDetail(database: FestivalDb, id: string): Promise<EntryDetail | null> {
  const rows = await database
    .select(entryColumns)
    .from(entries)
    .innerJoin(users, eq(entries.ownerId, users.id))
    .where(eq(entries.id, id))
    .limit(1);
  const row = rows[0];
  return row ? toDetail(row) : null;
}

export function toDraft(entry: EntryDetail): EntryDraft {
  return {
    name: entry.name,
    description: entry.description,
    appUrl: entry.appUrl,
    repoUrl: entry.repoUrl ?? "",
    imageUrl: entry.imageUrl?.startsWith("https://") ? entry.imageUrl : "",
    techStack: entry.techStack,
    entryType: entry.entryType,
    teamMemberNames: entry.teamMemberNames,
    teamGithubLogins: entry.teamGithubLogins.join(", "),
    category: entry.category,
    displayName: entry.displayName,
    nameReading: entry.nameReading,
    appReading: entry.appReading,
    iconPath: entry.iconPath,
    iconSource: entry.iconSource,
    cohort: entry.cohort,
    xUrl: entry.xUrl ?? "",
    timesUrl: entry.timesUrl ?? "",
    showTimes: entry.showTimes,
    teamName: entry.teamName,
    memberLine: entry.memberLine,
    repName: entry.repName,
    memberTimes: entry.memberTimes,
    repoPublic: entry.repoPublic,
    repoNone: entry.repoNone,
    highlights: entry.highlights,
    organizerNote: entry.organizerNote,
    whyMade: entry.whyMade,
    techComposition: entry.techComposition,
    craftPoints: entry.craftPoints,
    youtubeId: entry.youtubeId,
  };
}

export async function listOwnedEntries(database: FestivalDb, ownerId: string): Promise<{ id: string; name: string }[]> {
  return database
    .select({ id: entries.id, name: entries.name })
    .from(entries)
    .where(eq(entries.ownerId, ownerId))
    .orderBy(desc(entries.createdAt));
}

export async function findOwnedEntry(database: FestivalDb, ownerId: string, entryId?: string): Promise<EntryDetail | null> {
  const filters = [eq(entries.ownerId, ownerId)];
  if (entryId) filters.push(eq(entries.id, entryId));
  const rows = await database
    .select(entryColumns)
    .from(entries)
    .innerJoin(users, eq(entries.ownerId, users.id))
    .where(and(...filters))
    .limit(1);
  return rows[0] ? toDetail(rows[0]) : null;
}

export async function saveEntry(
  database: FestivalDb,
  input: { owner: { id: string }; now: Date; raw: Record<string, string>; calendar?: FestivalCalendar },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!canEditEntry(input.now, input.calendar)) {
    return { ok: false, error: "応募期間のあいだだけ、出品と編集ができます。" };
  }
  const parsed = parseEntryForm(input.raw);
  if (!parsed.ok) return parsed;

  const editingId = input.raw.id?.trim() ?? "";
  const owned = editingId ? await findOwnedEntry(database, input.owner.id, editingId) : null;
  if (editingId && !owned) return { ok: false, error: "この応募は編集できません。" };
  const duplicate = await database
    .select({ id: entries.id })
    .from(entries)
    .where(eq(entries.appUrl, parsed.value.appUrl))
    .limit(1);
  if (duplicate[0] && duplicate[0].id !== owned?.id) {
    return { ok: false, error: "このURLのアプリは、すでに応募されています。" };
  }

  const now = Date.now();
  const imageUrl = parsed.value.imageProvided ? parsed.value.imageUrl : (owned?.imageUrl ?? null);
  const stored = {
    name: parsed.value.name,
    description: parsed.value.description,
    appUrl: parsed.value.appUrl,
    repoUrl: parsed.value.repoUrl,
    imageUrl,
    techStack: parsed.value.techStack,
    entryType: parsed.value.entryType,
    teamMemberNames: parsed.value.teamMemberNames,
    teamGithubLogins: parsed.value.teamGithubLogins.join(","),
    category: parsed.value.category,
    displayName: parsed.value.displayName,
    devStyle: parsed.value.devStyle,
    nameReading: parsed.value.nameReading,
    appReading: parsed.value.appReading,
    iconPath: parsed.value.iconPath,
    iconSource: parsed.value.iconSource,
    cohort: "",
    xUrl: parsed.value.xUrl,
    timesUrl: parsed.value.timesUrl,
    showTimes: parsed.value.showTimes,
    teamName: parsed.value.teamName,
    memberLine: parsed.value.memberLine,
    repName: parsed.value.repName,
    memberTimes: parsed.value.memberTimes,
    repoPublic: parsed.value.repoPublic ? 1 : 0,
    repoNone: parsed.value.repoNone ? 1 : 0,
    highlights: parsed.value.highlights,
    organizerNote: parsed.value.organizerNote,
    whyMade: parsed.value.whyMade,
    techComposition: parsed.value.techComposition,
    craftPoints: parsed.value.craftPoints,
    youtubeId: parsed.value.youtubeId,
    acknowledged: 1,
    updatedAt: now,
  };

  if (owned) {
    await database.update(entries).set(stored).where(eq(entries.id, owned.id));
    await saveContact(database, owned.id, parsed.value.contact, now);
    return { ok: true, id: owned.id };
  }

  const id = crypto.randomUUID();
  await database.insert(entries).values({
    id,
    ownerId: input.owner.id,
    hidden: 0,
    verified: 1,
    createdAt: now,
    ...stored,
  });
  await saveContact(database, id, parsed.value.contact, now);
  return { ok: true, id };
}

async function loadVoteContext(database: FestivalDb, voterId: string, entryId: string) {
  const entryRows = await database
    .select({
      id: entries.id,
      ownerId: entries.ownerId,
      hidden: entries.hidden,
      verified: entries.verified,
      teamGithubLogins: entries.teamGithubLogins,
      ownerGithubId: users.githubId,
    })
    .from(entries)
    .innerJoin(users, eq(entries.ownerId, users.id))
    .where(eq(entries.id, entryId))
    .limit(1);
  const voterRows = await database.select().from(users).where(eq(users.id, voterId)).limit(1);
  const existing = await database.select({ entryId: votes.entryId }).from(votes).where(eq(votes.userId, voterId));
  return { entry: entryRows[0] ?? null, voter: voterRows[0] ?? null, existing };
}

export async function castVote(
  database: FestivalDb,
  input: { now: Date; voterId: string; entryId: string; maxVotes: number; comment?: string | null },
): Promise<VoteDecision> {
  if (!(await loadVotingOpen(database))) return { ok: false, reason: "not_started" };
  try {
    return await withTransaction(database, async (tx) => {
      const { entry, voter, existing } = await loadVoteContext(tx as unknown as FestivalDb, input.voterId, input.entryId);
      if (!voter) return { ok: false, reason: "missing" };
      const decision = evaluateVote({
        now: input.now,
        maxVotes: input.maxVotes,
        voter: { id: voter.id, githubLogin: await loginFor(voter.githubId) ?? "" },
        existingEntryIds: existing.map((row) => row.entryId),
        entry: entry
          ? {
              id: entry.id,
              ownerId: entry.ownerId,
              ownerGithubLogin: await loginFor(entry.ownerGithubId) ?? "",
              teamGithubLogins: splitLogins(entry.teamGithubLogins),
              hidden: entry.hidden === 1 || entry.verified === 0,
            }
          : null,
      });
      if (!decision.ok) {
        if (decision.reason === "duplicate" && input.comment !== undefined) {
          await tx
            .update(votes)
            .set({ comment: input.comment })
            .where(and(eq(votes.userId, input.voterId), eq(votes.entryId, input.entryId)));
          return { ok: true, updated: true };
        }
        return decision;
      }
      await tx.insert(votes).values({
        id: crypto.randomUUID(),
        userId: input.voterId,
        entryId: input.entryId,
        createdAt: Date.now(),
        comment: input.comment ?? null,
      });
      return { ok: true };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("UNIQUE") || message.includes("unique")) {
      return { ok: false, reason: "duplicate" };
    }
    throw error;
  }
}

export async function withdrawVote(
  database: FestivalDb,
  input: { now: Date; voterId: string; entryId: string },
): Promise<{ ok: true } | { ok: false; reason: "not_started" | "outside_period" | "missing" }> {
  if (!(await loadVotingOpen(database))) return { ok: false, reason: "not_started" };
  if (!isVotingOpen(input.now)) return { ok: false, reason: "outside_period" };
  const existing = await database
    .select({ id: votes.id })
    .from(votes)
    .where(and(eq(votes.userId, input.voterId), eq(votes.entryId, input.entryId)))
    .limit(1);
  if (!existing[0]) return { ok: false, reason: "missing" };
  await database.delete(votes).where(eq(votes.id, existing[0].id));
  return { ok: true };
}

export type VoteNote = { entryId: string; entryName: string; author: string; voter: string; comment: string };

/** 推しポイント for admins, or for one app when the author view is explicitly enabled. */
export async function listVoteNotes(database: FestivalDb, entryId?: string): Promise<VoteNote[]> {
  const filters = [isNotNull(votes.comment), ne(votes.comment, "")];
  if (entryId) filters.push(eq(votes.entryId, entryId));
  const rows = await database
    .select({
      entryId: entries.id,
      entryName: entries.name,
      author: entries.displayName,
      comment: votes.comment,
      nickname: users.nickname,
      githubId: users.githubId,
      createdAt: votes.createdAt,
    })
    .from(votes)
    .innerJoin(entries, eq(votes.entryId, entries.id))
    .innerJoin(users, eq(votes.userId, users.id))
    .where(and(...filters))
    .orderBy(asc(entries.name), asc(votes.createdAt));
  const notes: VoteNote[] = [];
  for (const row of rows) {
    if (!row.comment) continue;
    const login = row.nickname?.trim() ? null : await loginFor(row.githubId);
    notes.push({ entryId: row.entryId, entryName: row.entryName, author: row.author.trim(), voter: userLabel(row.nickname, login), comment: row.comment });
  }
  return notes;
}

export async function voteCountForUser(database: FestivalDb, userId: string): Promise<number> {
  const rows = await database.select({ total: count() }).from(votes).where(eq(votes.userId, userId));
  return Number(rows[0]?.total ?? 0);
}

export async function userVotedFor(database: FestivalDb, userId: string, entryId: string): Promise<boolean> {
  const rows = await database
    .select({ id: votes.id })
    .from(votes)
    .where(and(eq(votes.userId, userId), eq(votes.entryId, entryId)))
    .limit(1);
  return Boolean(rows[0]);
}

export async function listAdminEntries(database: FestivalDb): Promise<AdminEntry[]> {
  const rows = await selectEntries(database, { includeHidden: true, sort: "new" });
  const totals = await database
    .select({ entryId: votes.entryId, total: count() })
    .from(votes)
    .groupBy(votes.entryId);
  const byEntry = new Map(totals.map((row) => [row.entryId, Number(row.total)]));
  return rows.map((row) => ({ ...toDetail(row), voteCount: byEntry.get(row.id) ?? 0 }));
}

/** Soft-delete. Allowed only while applications are open. Related rows stay, but the entry leaves public pages. */
export async function deleteOwnEntry(
  database: FestivalDb,
  input: { id: string; userId: string; now: Date; calendar?: FestivalCalendar },
): Promise<{ ok: true } | { ok: false; status: 403 | 404; error: string }> {
  if (!canEditEntry(input.now, input.calendar)) {
    return { ok: false, status: 403, error: "応募期間のあいだだけ削除できます。" };
  }
  const rows = await database.select().from(entries).where(eq(entries.id, input.id)).limit(1);
  const row = rows[0];
  if (!row || row.deletedAt) return { ok: false, status: 404, error: "作品が見つかりません。" };
  if (row.ownerId !== input.userId) return { ok: false, status: 403, error: "自分の作品だけ削除できます。" };
  const now = Date.now();
  await database.update(entries).set({ deletedAt: now, hidden: 1, updatedAt: now }).where(eq(entries.id, input.id));
  return { ok: true };
}

export async function setEntryHidden(database: FestivalDb, id: string, hidden: boolean): Promise<boolean> {
  const existing = await database.select({ id: entries.id }).from(entries).where(eq(entries.id, id)).limit(1);
  if (!existing[0]) return false;
  await database.update(entries).set({ hidden: hidden ? 1 : 0, updatedAt: Date.now() }).where(eq(entries.id, id));
  return true;
}

export async function entriesCsvRows(database: FestivalDb) {
  const rows = await listAdminEntries(database);
  return rows;
}

export async function votesCsvRows(database: FestivalDb) {
  const voter = users;
  return database
    .select({
      id: votes.id,
      createdAt: votes.createdAt,
      voterGithubId: voter.githubId,
      entryId: entries.id,
      entryName: entries.name,
      appUrl: entries.appUrl,
    })
    .from(votes)
    .innerJoin(voter, eq(votes.userId, voter.id))
    .innerJoin(entries, eq(votes.entryId, entries.id))
    .orderBy(asc(votes.createdAt));
}
