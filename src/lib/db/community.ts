import { and, asc, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { FestivalDb } from "./client";
import { answers, comments, entries, reactions, users, videoJobs, voteQuestions, votes } from "./schema";
import { isQuestionKind, type QuestionKind } from "../vote-config";
import { countSince, LIVE_WINDOW_MS } from "../media-rules";
import { toHeroBubbles, type HeroBubbleSource } from "../hero-bubbles";
import { festivalCalendar, type FestivalCalendar } from "../phase";
import { replyParentAllowed } from "../comments";
import { loginFor, userIcon, userLabel } from "../github-identity";
import { isStamp, stampActionText, toggleStamp } from "../stamps";

export type LiveKind = "vote" | "comment" | "stamp";

export type LivePost = {
  id: string;
  kind: LiveKind;
  createdAt: number;
  name: string;
  login: string;
  avatarUrl: string | null;
  text: string;
  appId: string;
  appName: string;
  appImage: string | null;
  commentCount: number;
  reactions: { stamp: string; count: number }[];
};

export function filterLivePosts<T extends { kind: LiveKind }>(posts: T[], tab: "all" | LiveKind): T[] {
  if (tab === "all") return posts;
  return posts.filter((post) => post.kind === tab);
}

export async function listQuestions(database: FestivalDb) {
  return database.select().from(voteQuestions).orderBy(asc(voteQuestions.sortOrder), asc(voteQuestions.createdAt));
}

export async function saveQuestion(
  database: FestivalDb,
  input: {
    id?: string;
    title: string;
    kind: string;
    required: boolean;
    maxPicks: number;
    opensAt: number | null;
    closesAt: number | null;
  },
) {
  if (!isQuestionKind(input.kind)) return { ok: false as const, error: "質問の種類がわかりません。" };
  const title = input.title.trim();
  if (!title) return { ok: false as const, error: "質問の文を書いてください。" };
  const now = Date.now();
  if (input.id) {
    await database
      .update(voteQuestions)
      .set({
        title,
        kind: input.kind,
        required: input.required ? 1 : 0,
        maxPicks: input.kind === "pick" ? Math.max(1, input.maxPicks) : 1,
        opensAt: input.opensAt,
        closesAt: input.closesAt,
      })
      .where(eq(voteQuestions.id, input.id));
    return { ok: true as const, id: input.id };
  }
  const id = crypto.randomUUID();
  const existing = await listQuestions(database);
  await database.insert(voteQuestions).values({
    id,
    title,
    kind: input.kind as QuestionKind,
    required: input.required ? 1 : 0,
    maxPicks: input.kind === "pick" ? Math.max(1, input.maxPicks) : 1,
    sortOrder: existing.length,
    opensAt: input.opensAt,
    closesAt: input.closesAt,
    createdAt: now,
  });
  return { ok: true as const, id };
}

export async function deleteQuestion(database: FestivalDb, id: string) {
  if (id === "q_default") return false;
  await database.delete(answers).where(eq(answers.questionId, id));
  await database.delete(voteQuestions).where(eq(voteQuestions.id, id));
  return true;
}

export async function moveQuestion(database: FestivalDb, id: string, direction: -1 | 1) {
  const rows = await listQuestions(database);
  const index = rows.findIndex((row) => row.id === id);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= rows.length) return;
  const current = rows[index];
  const other = rows[next];
  if (!current || !other) return;
  await database.update(voteQuestions).set({ sortOrder: other.sortOrder }).where(eq(voteQuestions.id, current.id));
  await database.update(voteQuestions).set({ sortOrder: current.sortOrder }).where(eq(voteQuestions.id, other.id));
}

export async function listAnswers(database: FestivalDb, userId: string, questionId: string) {
  return database
    .select()
    .from(answers)
    .where(and(eq(answers.userId, userId), eq(answers.questionId, questionId)));
}

export async function replaceAnswers(
  database: FestivalDb,
  input: {
    questionId: string;
    userId: string;
    mode: "insert" | "replace";
    entryId: string | null;
    star: number | null;
    text: string | null;
  },
) {
  if (input.mode === "replace") {
    await database.delete(answers).where(and(eq(answers.questionId, input.questionId), eq(answers.userId, input.userId)));
  }
  await database.insert(answers).values({
    id: crypto.randomUUID(),
    questionId: input.questionId,
    userId: input.userId,
    entryId: input.entryId,
    starValue: input.star,
    textValue: input.text,
    createdAt: Date.now(),
  });
}

export async function listComments(database: FestivalDb, entryId: string, includeHidden: boolean) {
  const rows = await database
    .select({
      id: comments.id,
      parentId: comments.parentId,
      body: comments.body,
      hidden: comments.hidden,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      userId: users.id,
      githubId: users.githubId,
      nickname: users.nickname,
      iconKey: users.iconKey,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(and(eq(comments.entryId, entryId), isNull(comments.deletedAt)))
    .orderBy(asc(comments.createdAt));
  return includeHidden ? rows : rows.filter((row) => row.hidden === 0);
}

export async function updateOwnComment(
  database: FestivalDb,
  input: { id: string; userId: string; body: string },
): Promise<{ ok: true; body: string; updatedAt: number } | { ok: false; status: 400 | 403 | 404; error: string }> {
  const body = input.body.trim();
  if (!body || body.length > 500) return { ok: false, status: 400, error: "コメントは1字から500字までです。" };
  const rows = await database.select().from(comments).where(eq(comments.id, input.id)).limit(1);
  const row = rows[0];
  if (!row || row.deletedAt) return { ok: false, status: 404, error: "コメントが見つかりません。" };
  if (row.userId !== input.userId) return { ok: false, status: 403, error: "自分のコメントだけ編集できます。" };
  const updatedAt = Date.now();
  await database.update(comments).set({ body, updatedAt }).where(eq(comments.id, input.id));
  return { ok: true, body, updatedAt };
}

export async function deleteOwnComment(
  database: FestivalDb,
  input: { id: string; userId: string },
): Promise<{ ok: true } | { ok: false; status: 403 | 404; error: string }> {
  const rows = await database.select().from(comments).where(eq(comments.id, input.id)).limit(1);
  const row = rows[0];
  if (!row || row.deletedAt) return { ok: false, status: 404, error: "コメントが見つかりません。" };
  if (row.userId !== input.userId) return { ok: false, status: 403, error: "自分のコメントだけ削除できます。" };
  await database.delete(reactions).where(and(eq(reactions.targetType, "comment"), eq(reactions.targetId, input.id)));
  await database.update(comments).set({ deletedAt: Date.now() }).where(eq(comments.id, input.id));
  return { ok: true };
}

export async function addComment(
  database: FestivalDb,
  input: { entryId: string; userId: string; body: string; parentId?: string | null },
) {
  const body = input.body.trim();
  if (!body || body.length > 500) return { ok: false as const, error: "コメントは1字から500字までです。" };
  const parentId = input.parentId || null;
  if (parentId) {
    const parents = await database.select().from(comments).where(eq(comments.id, parentId)).limit(1);
    const parent = parents[0];
    const allowed = replyParentAllowed(
      parent
        ? { id: parent.id, entryId: parent.entryId, parentId: parent.parentId, hidden: parent.hidden }
        : null,
      input.entryId,
    );
    if (allowed === "too-deep") return { ok: false as const, error: "返信への返信はできません。" };
    if (allowed !== "ok") return { ok: false as const, error: "返信先が見つかりません。" };
  }
  const id = crypto.randomUUID();
  const createdAt = Date.now();
  await database.insert(comments).values({
    id,
    entryId: input.entryId,
    userId: input.userId,
    parentId,
    body,
    hidden: 0,
    createdAt,
  });
  return { ok: true as const, id, createdAt };
}

export async function commentCounts(database: FestivalDb, entryIds: string[]) {
  const grouped = new Map<string, number>();
  if (entryIds.length === 0) return grouped;
  const rows = await database
    .select({ entryId: comments.entryId, total: sql<number>`count(*)` })
    .from(comments)
    .where(and(eq(comments.hidden, 0), isNull(comments.deletedAt), inArray(comments.entryId, entryIds)))
    .groupBy(comments.entryId);
  for (const row of rows) grouped.set(row.entryId, Number(row.total));
  return grouped;
}

export async function reactionCounts(database: FestivalDb, targetType: "entry" | "comment", targetIds: string[]) {
  const grouped = new Map<string, { stamp: string; count: number }[]>();
  if (targetIds.length === 0) return grouped;
  const rows = await database
    .select({
      targetId: reactions.targetId,
      stamp: reactions.stamp,
      total: sql<number>`count(*)`,
    })
    .from(reactions)
    .where(and(eq(reactions.targetType, targetType), inArray(reactions.targetId, targetIds)))
    .groupBy(reactions.targetId, reactions.stamp);
  for (const row of rows) {
    const list = grouped.get(row.targetId) ?? [];
    list.push({ stamp: row.stamp, count: Number(row.total) });
    grouped.set(row.targetId, list);
  }
  return grouped;
}

export async function reactionMine(
  database: FestivalDb,
  userId: string,
  targetType: "entry" | "comment",
  targetIds: string[],
) {
  const grouped = new Map<string, string[]>();
  if (!userId || targetIds.length === 0) return grouped;
  const rows = await database
    .select({ targetId: reactions.targetId, stamp: reactions.stamp })
    .from(reactions)
    .where(and(eq(reactions.userId, userId), eq(reactions.targetType, targetType), inArray(reactions.targetId, targetIds)));
  for (const row of rows) {
    const list = grouped.get(row.targetId) ?? [];
    list.push(row.stamp);
    grouped.set(row.targetId, list);
  }
  return grouped;
}

export async function moderateComment(database: FestivalDb, id: string, action: "hide" | "show" | "delete") {
  if (action === "delete") {
    await database.delete(reactions).where(and(eq(reactions.targetType, "comment"), eq(reactions.targetId, id)));
    await database.delete(comments).where(eq(comments.id, id));
    return;
  }
  await database.update(comments).set({ hidden: action === "hide" ? 1 : 0 }).where(eq(comments.id, id));
}

export async function toggleReaction(
  database: FestivalDb,
  input: {
    userId: string;
    targetType: "entry" | "comment";
    targetId: string;
    stamp: string;
    allow?: (value: string) => boolean;
  },
) {
  const mine = await database
    .select({ stamp: reactions.stamp })
    .from(reactions)
    .where(
      and(
        eq(reactions.userId, input.userId),
        eq(reactions.targetType, input.targetType),
        eq(reactions.targetId, input.targetId),
      ),
    );
  const decision = toggleStamp(mine.map((row) => row.stamp), input.stamp, input.allow);
  if (!decision.ok) return decision;
  if (decision.added) {
    await database.insert(reactions).values({
      id: crypto.randomUUID(),
      userId: input.userId,
      targetType: input.targetType,
      targetId: input.targetId,
      stamp: input.stamp,
      createdAt: Date.now(),
    });
  } else {
    await database
      .delete(reactions)
      .where(
        and(
          eq(reactions.userId, input.userId),
          eq(reactions.targetType, input.targetType),
          eq(reactions.targetId, input.targetId),
          eq(reactions.stamp, input.stamp),
        ),
      );
  }
  return { ok: true as const, added: decision.added };
}

export async function reactionGroups(database: FestivalDb, targetType: "entry" | "comment", targetIds: string[]) {
  if (targetIds.length === 0) return [];
  return database
    .select({
      targetId: reactions.targetId,
      stamp: reactions.stamp,
      userId: users.id,
      githubId: users.githubId,
    })
    .from(reactions)
    .innerJoin(users, eq(reactions.userId, users.id))
    .where(and(eq(reactions.targetType, targetType), inArray(reactions.targetId, targetIds)));
}

export async function dashboardCounts(database: FestivalDb) {
  const visibleComment = and(eq(comments.hidden, 0), isNull(comments.deletedAt));
  const [userRows, submissionRows, voteRows, answerRows, voterVote, voterAnswer, commentRows, entryStampRows, commentStampRows] = await Promise.all([
    database.select({ total: sql<number>`count(*)` }).from(users),
    database.select({ total: sql<number>`count(*)` }).from(entries),
    database.select({ total: sql<number>`count(*)` }).from(votes),
    database.select({ total: sql<number>`count(*)` }).from(answers),
    database.select({ id: votes.userId }).from(votes).groupBy(votes.userId),
    database.select({ id: answers.userId }).from(answers).groupBy(answers.userId),
    database.select({ total: sql<number>`count(*)` }).from(comments).where(visibleComment),
    database.select({ total: sql<number>`count(*)` }).from(reactions).where(eq(reactions.targetType, "entry")),
    database
      .select({ total: sql<number>`count(*)` })
      .from(reactions)
      .innerJoin(comments, and(eq(reactions.targetType, "comment"), eq(reactions.targetId, comments.id)))
      .where(visibleComment),
  ]);
  const voters = new Set([...voterVote.map((row) => row.id), ...voterAnswer.map((row) => row.id)]);
  return {
    users: Number(userRows[0]?.total ?? 0),
    submissions: Number(submissionRows[0]?.total ?? 0),
    voters: voters.size,
    votes: Number(voteRows[0]?.total ?? 0) + Number(answerRows[0]?.total ?? 0),
    comments: Number(commentRows[0]?.total ?? 0),
    stamps: Number(entryStampRows[0]?.total ?? 0) + Number(commentStampRows[0]?.total ?? 0),
  };
}

export async function listLiveFeed(database: FestivalDb, now = Date.now(), limit = 40) {
  const since = now - LIVE_WINDOW_MS;
  const visible = and(eq(entries.hidden, 0), eq(entries.verified, 1), lte(votes.createdAt, now));
  const voteRows = await database
    .select({
      id: votes.id,
      createdAt: votes.createdAt,
      githubId: users.githubId,
      nickname: users.nickname,
      iconKey: users.iconKey,
      appId: entries.id,
      appName: entries.name,
      appImage: entries.imageUrl,
      userId: votes.userId,
    })
    .from(votes)
    .innerJoin(users, eq(votes.userId, users.id))
    .innerJoin(entries, eq(votes.entryId, entries.id))
    .where(visible)
    .orderBy(desc(votes.createdAt))
    .limit(limit);
  const commentRows = await database
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      githubId: users.githubId,
      nickname: users.nickname,
      iconKey: users.iconKey,
      appId: entries.id,
      appName: entries.name,
      appImage: entries.imageUrl,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .innerJoin(entries, eq(comments.entryId, entries.id))
    .where(and(eq(comments.hidden, 0), eq(entries.hidden, 0), eq(entries.verified, 1), lte(comments.createdAt, now)))
    .orderBy(desc(comments.createdAt))
    .limit(limit);
  const stampRows = await database
    .select({
      id: reactions.id,
      stamp: reactions.stamp,
      createdAt: reactions.createdAt,
      githubId: users.githubId,
      nickname: users.nickname,
      iconKey: users.iconKey,
      appId: entries.id,
      appName: entries.name,
      appImage: entries.imageUrl,
    })
    .from(reactions)
    .innerJoin(users, eq(reactions.userId, users.id))
    .innerJoin(entries, eq(reactions.targetId, entries.id))
    .where(and(eq(reactions.targetType, "entry"), eq(entries.hidden, 0), eq(entries.verified, 1), lte(reactions.createdAt, now)))
    .orderBy(desc(reactions.createdAt))
    .limit(limit);
  const people = new Map<string, { name: string; login: string; avatarUrl: string | null }>();
  for (const row of [...voteRows, ...commentRows, ...stampRows]) {
    if (people.has(row.githubId)) continue;
    const login = row.nickname?.trim() ? null : await loginFor(row.githubId);
    people.set(row.githubId, { name: userLabel(row.nickname, login), login: login ?? "", avatarUrl: userIcon(row.iconKey, row.githubId) });
  }
  const who = (id: string) => people.get(id) ?? { name: "参加者", login: "", avatarUrl: null };
  const bare = [
    ...voteRows.map((row) => ({
      id: `vote-${row.id}`,
      kind: "vote" as const,
      createdAt: row.createdAt,
      name: who(row.githubId).name,
      login: who(row.githubId).login,
      avatarUrl: who(row.githubId).avatarUrl,
      text: `${row.appName}に投票しました`,
      appId: row.appId,
      appName: row.appName,
      appImage: row.appImage,
    })),
    ...commentRows.map((row) => ({
      id: `comment-${row.id}`,
      kind: "comment" as const,
      createdAt: row.createdAt,
      name: who(row.githubId).name,
      login: who(row.githubId).login,
      avatarUrl: who(row.githubId).avatarUrl,
      text: `コメント: ${row.body}`,
      appId: row.appId,
      appName: row.appName,
      appImage: row.appImage,
    })),
    ...stampRows.map((row) => ({
      id: `stamp-${row.id}`,
      kind: "stamp" as const,
      createdAt: row.createdAt,
      name: who(row.githubId).name,
      login: who(row.githubId).login,
      avatarUrl: who(row.githubId).avatarUrl,
      text: stampActionText(row.stamp),
      appId: row.appId,
      appName: row.appName,
      appImage: row.appImage,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
  const appIds = [...new Set(bare.map((post) => post.appId))];
  const commentTotals = new Map<string, number>();
  const reactionTotals = new Map<string, { stamp: string; count: number }[]>();
  if (appIds.length > 0) {
    const commentRowsAll = await database
      .select({ entryId: comments.entryId, total: sql<number>`count(*)` })
      .from(comments)
      .where(and(eq(comments.hidden, 0), inArray(comments.entryId, appIds)))
      .groupBy(comments.entryId);
    for (const row of commentRowsAll) commentTotals.set(row.entryId, Number(row.total));
    const reactionRowsAll = await database
      .select({ targetId: reactions.targetId, stamp: reactions.stamp, total: sql<number>`count(*)` })
      .from(reactions)
      .where(and(eq(reactions.targetType, "entry"), inArray(reactions.targetId, appIds)))
      .groupBy(reactions.targetId, reactions.stamp);
    for (const row of reactionRowsAll) {
      const list = reactionTotals.get(row.targetId) ?? [];
      list.push({ stamp: row.stamp, count: Number(row.total) });
      reactionTotals.set(row.targetId, list);
    }
  }
  const posts: LivePost[] = bare.map((post) => ({
    ...post,
    commentCount: commentTotals.get(post.appId) ?? 0,
    reactions: (reactionTotals.get(post.appId) ?? []).sort((a, b) => b.count - a.count).slice(0, 3),
  }));
  const recentVoters = new Set(voteRows.filter((row) => row.createdAt >= since).map((row) => row.userId));
  return {
    posts,
    votesRecent: countSince(
      voteRows.map((row) => row.createdAt),
      now,
    ),
    votingNow: recentVoters.size,
  };
}

export async function listHeroBubbles(
  database: FestivalDb,
  now = Date.now(),
  calendar: FestivalCalendar = festivalCalendar,
  limit = 40,
) {
  const visibleEntry = and(eq(entries.hidden, 0), eq(entries.verified, 1));
  const entryRows = await database
    .select({ id: entries.id, appName: entries.name, createdAt: entries.createdAt })
    .from(entries)
    .where(and(visibleEntry, lte(entries.createdAt, now)))
    .orderBy(desc(entries.createdAt))
    .limit(limit);
  const voteRows = await database
    .select({
      id: votes.id,
      appName: entries.name,
      createdAt: votes.createdAt,
    })
    .from(votes)
    .innerJoin(entries, eq(votes.entryId, entries.id))
    .where(and(visibleEntry, lte(votes.createdAt, now)))
    .orderBy(desc(votes.createdAt))
    .limit(limit);
  const stampRows = await database
    .select({
      id: reactions.id,
      stamp: reactions.stamp,
      createdAt: reactions.createdAt,
    })
    .from(reactions)
    .innerJoin(entries, eq(reactions.targetId, entries.id))
    .where(and(eq(reactions.targetType, "entry"), visibleEntry, lte(reactions.createdAt, now)))
    .orderBy(desc(reactions.createdAt))
    .limit(limit);
  const sources: HeroBubbleSource[] = [
    ...entryRows.map((row) => ({ kind: "entry" as const, id: row.id, appName: row.appName, createdAt: row.createdAt })),
    ...voteRows.map((row) => ({ kind: "vote" as const, id: row.id, appName: row.appName, createdAt: row.createdAt })),
    ...stampRows.map((row) => ({ kind: "stamp" as const, id: row.id, stamp: row.stamp, createdAt: row.createdAt })),
  ];
  return toHeroBubbles(sources, new Date(now), calendar);
}

export async function enqueueIntro(database: FestivalDb, entryId: string) {
  const id = crypto.randomUUID();
  const now = Date.now();
  await database.insert(videoJobs).values({
    id,
    entryId,
    status: "queued",
    approved: 0,
    outputPath: null,
    error: null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function listVideoJobs(database: FestivalDb) {
  return database
    .select({
      id: videoJobs.id,
      entryId: videoJobs.entryId,
      status: videoJobs.status,
      approved: videoJobs.approved,
      outputPath: videoJobs.outputPath,
      error: videoJobs.error,
      script: videoJobs.script,
      updatedAt: videoJobs.updatedAt,
      name: entries.name,
    })
    .from(videoJobs)
    .innerJoin(entries, eq(videoJobs.entryId, entries.id))
    .orderBy(desc(videoJobs.createdAt));
}

export async function latestPlayableIntro(database: FestivalDb, entryId: string) {
  const rows = await database
    .select()
    .from(videoJobs)
    .where(and(eq(videoJobs.entryId, entryId), eq(videoJobs.status, "ready"), eq(videoJobs.approved, 1)))
    .orderBy(desc(videoJobs.updatedAt))
    .limit(1);
  return rows[0] ?? null;
}

export function stampAllowed(stamp: string) {
  return isStamp(stamp);
}
