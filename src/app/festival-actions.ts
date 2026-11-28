"use server";

import { revalidatePath } from "next/cache";
import { getDbUser } from "@/lib/auth";
import { isAdminLogin } from "@/lib/config";
import {
  addComment,
  deleteQuestion,
  enqueueIntro,
  moderateComment,
  moveQuestion,
  replaceAnswers,
  saveQuestion,
  toggleReaction,
} from "@/lib/db/community";
import { db } from "@/lib/db/client";
import { answers, entries, users, videoJobs, voteQuestions } from "@/lib/db/schema";
import { answerDenialMessage, evaluateConfiguredAnswer } from "@/lib/vote-config";
import { ownershipBlock, type VoteSubject } from "@/lib/vote-rules";
import { getAppNow } from "@/lib/time";
import { parseTokyoInput, saveSettings, settingKeys } from "@/lib/settings";
import { kickVideoQueue } from "@/lib/video/queue";
import { and, eq } from "drizzle-orm";

async function requireAdmin() {
  const user = await getDbUser();
  if (!user || !isAdminLogin(user.login)) return null;
  return user;
}

export async function saveQuestionAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const database = await db();
  const opens = String(formData.get("opensAt") ?? "");
  const closes = String(formData.get("closesAt") ?? "");
  await saveQuestion(database, {
    id: String(formData.get("id") ?? "") || undefined,
    title: String(formData.get("title") ?? ""),
    kind: String(formData.get("kind") ?? "pick"),
    required: formData.get("required") === "on",
    maxPicks: Number(formData.get("maxPicks") ?? 3),
    opensAt: opens ? parseTokyoInput(opens)?.getTime() ?? null : null,
    closesAt: closes ? parseTokyoInput(closes)?.getTime() ?? null : null,
  });
  revalidatePath("/admin/questions");
  revalidatePath("/vote");
}

export async function deleteQuestionAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  await deleteQuestion(await db(), String(formData.get("id") ?? ""));
  revalidatePath("/admin/questions");
}

export async function moveQuestionAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const direction = String(formData.get("direction")) === "up" ? -1 : 1;
  await moveQuestion(await db(), String(formData.get("id") ?? ""), direction);
  revalidatePath("/admin/questions");
}

export async function savePeriodsAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const database = await db();
  const pairs = [
    [settingKeys.applicationsStart, "applicationsStart"],
    [settingKeys.applicationsEnd, "applicationsEnd"],
    [settingKeys.votingStart, "votingStart"],
    [settingKeys.votingEnd, "votingEnd"],
    [settingKeys.eventStart, "eventStart"],
    [settingKeys.eventEnd, "eventEnd"],
    [settingKeys.mattermostUrl, "mattermostUrl"],
    [settingKeys.contactUrl, "contactUrl"],
  ] as const;
  const values: Record<string, string> = {};
  for (const [key, field] of pairs) {
    const raw = String(formData.get(field) ?? "").trim();
    if (key.endsWith("_url")) {
      values[key] = raw;
      continue;
    }
    if (!raw) continue;
    const date = parseTokyoInput(raw);
    if (date) values[key] = date.toISOString();
  }
  await saveSettings(database, values);
  revalidatePath("/");
  revalidatePath("/admin/periods");
}

export async function setVerifiedAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const id = String(formData.get("id") ?? "");
  const verified = String(formData.get("verified") ?? "") === "1" ? 1 : 0;
  await (await db()).update(entries).set({ verified, updatedAt: Date.now() }).where(eq(entries.id, id));
  revalidatePath("/apps");
  revalidatePath("/admin");
  revalidatePath(`/apps/${id}`);
}

export async function moderateCommentAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const action = String(formData.get("action") ?? "");
  if (action !== "hide" && action !== "show" && action !== "delete") return;
  await moderateComment(await db(), String(formData.get("id") ?? ""), action);
  revalidatePath("/admin/comments");
}

export async function commentAction(formData: FormData): Promise<void> {
  const user = await getDbUser();
  if (!user) return;
  const entryId = String(formData.get("entryId") ?? "");
  const result = await addComment(await db(), { entryId, userId: user.id, body: String(formData.get("body") ?? "") });
  if (!result.ok) return;
  revalidatePath(`/apps/${entryId}`);
}

export async function reactAction(formData: FormData) {
  const user = await getDbUser();
  if (!user) return;
  const targetType = String(formData.get("targetType") ?? "");
  if (targetType !== "entry" && targetType !== "comment") return;
  const targetId = String(formData.get("targetId") ?? "");
  await toggleReaction(await db(), {
    userId: user.id,
    targetType,
    targetId,
    stamp: String(formData.get("stamp") ?? ""),
  });
  revalidatePath("/apps");
  revalidatePath("/apps", "layout");
}

export async function answerQuestionAction(formData: FormData) {
  const user = await getDbUser();
  if (!user) return { error: "ログインしてください。" };
  const questionId = String(formData.get("questionId") ?? "");
  const entryId = String(formData.get("entryId") ?? "");
  const database = await db();
  const clock = await getAppNow(String(formData.get("preview") ?? ""));
  const questions = await database.select().from(voteQuestions).where(eq(voteQuestions.id, questionId)).limit(1);
  const question = questions[0];
  if (!question) return { error: "質問が見つかりません。" };
  const existing = await database
    .select()
    .from(answers)
    .where(and(eq(answers.questionId, questionId), eq(answers.userId, user.id)));
  let subject: VoteSubject | null = null;
  if (entryId) {
    const rows = await database
      .select({
        id: entries.id,
        ownerId: entries.ownerId,
        hidden: entries.hidden,
        verified: entries.verified,
        teamGithubLogins: entries.teamGithubLogins,
        ownerLogin: users.githubLogin,
      })
      .from(entries)
      .innerJoin(users, eq(entries.ownerId, users.id))
      .where(eq(entries.id, entryId))
      .limit(1);
    const row = rows[0];
    if (row) {
      subject = {
        id: row.id,
        ownerId: row.ownerId,
        ownerGithubLogin: row.ownerLogin,
        teamGithubLogins: row.teamGithubLogins.split(",").filter(Boolean),
        hidden: row.hidden === 1,
        verified: row.verified !== 0,
      };
    }
  }
  const decision = evaluateConfiguredAnswer({
    now: clock.now,
    calendar: clock.calendar,
    question: {
      id: question.id,
      title: question.title,
      kind: question.kind as "pick" | "single" | "stars" | "text",
      required: question.required === 1,
      maxPicks: question.maxPicks,
      opensAt: question.opensAt,
      closesAt: question.closesAt,
    },
    voter: { id: user.id, githubLogin: user.login },
    entry: subject,
    alreadyEntryIds: existing.map((row) => row.entryId).filter((id): id is string => Boolean(id)),
    star: Number(formData.get("star") ?? 0),
    text: String(formData.get("text") ?? ""),
  });
  if (!decision.ok) return;
  if (subject) {
    const block = ownershipBlock(
      { id: user.id, githubLogin: user.login },
      subject,
    );
    if (block && question.kind !== "text") return;
  }
  await replaceAnswers(database, {
    questionId,
    userId: user.id,
    mode: decision.mode,
    entryId: entryId || null,
    star: question.kind === "stars" ? Number(formData.get("star")) : null,
    text: question.kind === "text" ? String(formData.get("text") ?? "").trim() : null,
  });
  revalidatePath("/vote");
}

export async function videoJobAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const database = await db();
  const id = String(formData.get("id") ?? "");
  const event = String(formData.get("event") ?? "");
  if (event === "regenerate") {
    const row = await database.select().from(videoJobs).where(eq(videoJobs.id, id)).limit(1);
    if (row[0]) await enqueueIntro(database, row[0].entryId);
    kickVideoQueue();
  } else if (event === "approve") {
    await database.update(videoJobs).set({ approved: 1, status: "ready", updatedAt: Date.now() }).where(eq(videoJobs.id, id));
  } else if (event === "hide") {
    await database.update(videoJobs).set({ status: "hidden", approved: 0, updatedAt: Date.now() }).where(eq(videoJobs.id, id));
  } else if (event === "generate") {
    await enqueueIntro(database, String(formData.get("entryId") ?? ""));
    kickVideoQueue();
  }
  revalidatePath("/admin/videos");
}

export async function adminUpdateEntryAction(formData: FormData) {
  if (!(await requireAdmin())) return;
  const id = String(formData.get("id") ?? "");
  const database = await db();
  await database
    .update(entries)
    .set({
      name: String(formData.get("name") ?? "").slice(0, 32),
      description: String(formData.get("description") ?? "").slice(0, 80),
      highlights: String(formData.get("highlights") ?? "").slice(0, 2000),
      organizerNote: String(formData.get("organizerNote") ?? "").slice(0, 1000),
      hidden: formData.get("hidden") === "on" ? 1 : 0,
      verified: formData.get("verified") === "on" ? 1 : 0,
      updatedAt: Date.now(),
    })
    .where(eq(entries.id, id));
  revalidatePath(`/apps/${id}`);
  revalidatePath("/admin/entries");
}
