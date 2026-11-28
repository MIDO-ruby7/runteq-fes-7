"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDbUser } from "@/lib/auth";
import { isAdminLogin, isPhasePreviewEnabled, getMaxVotesPerUser } from "@/lib/config";
import { db } from "@/lib/db/client";
import { castVote, findUserById, saveEntry, setEntryHidden, withdrawVote } from "@/lib/db/queries";
import { isPreviewId } from "@/lib/phase";
import { getAppNow } from "@/lib/time";
import { voteDenialMessage } from "@/lib/vote-rules";

export type ActionState = {
  error?: string;
  message?: string;
  celebrate?: boolean;
};

function readFields(formData: FormData): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") raw[key] = value;
  }
  return raw;
}

export async function saveEntryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getDbUser();
  if (!user) return { error: "ログインしてください。" };
  const raw = readFields(formData);
  const clock = await getAppNow(raw.preview);
  const database = await db();
  const result = await saveEntry(database, { owner: user, now: clock.now, calendar: clock.calendar, raw });
  if (!result.ok) return { error: result.error };
  if (raw.clipId) {
    const { attachClip } = await import("@/lib/video/clips");
    await attachClip(database, result.id, raw.clipId);
  }
  const { enqueueIntro } = await import("@/lib/db/community");
  const { kickVideoQueue } = await import("@/lib/video/queue");
  await enqueueIntro(database, result.id);
  kickVideoQueue();
  revalidatePath("/");
  revalidatePath("/apps");
  revalidatePath("/apply");
  revalidatePath("/vote");
  revalidatePath(`/apps/${result.id}`);
  redirect(`/apps/${result.id}?saved=1`);
}

export async function castVoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getDbUser();
  if (!user) return { error: "ログインしてください。" };
  const entryId = String(formData.get("entryId") ?? "");
  const clock = await getAppNow(String(formData.get("preview") ?? ""));
  const database = await db();
  const maxVotes = getMaxVotesPerUser();
  const result = await castVote(database, { now: clock.now, voterId: user.id, entryId, maxVotes });
  if (!result.ok) return { error: voteDenialMessage(result.reason, maxVotes) };
  revalidatePath("/vote");
  revalidatePath(`/apps/${entryId}`);
  revalidatePath("/admin");
  return { message: "投票しました。", celebrate: true };
}

export async function withdrawVoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getDbUser();
  if (!user) return { error: "ログインしてください。" };
  const entryId = String(formData.get("entryId") ?? "");
  const clock = await getAppNow(String(formData.get("preview") ?? ""));
  const database = await db();
  const result = await withdrawVote(database, { now: clock.now, voterId: user.id, entryId });
  if (!result.ok) {
    return {
      error: result.reason === "outside_period" ? "投票期間のあいだだけ、取り消せます。" : "取り消す投票がありません。",
    };
  }
  revalidatePath("/vote");
  revalidatePath(`/apps/${entryId}`);
  revalidatePath("/admin");
  return { message: "投票を取り消しました。" };
}

export async function setEntryHiddenAction(formData: FormData): Promise<void> {
  const user = await getDbUser();
  if (!user || !isAdminLogin(user.login)) return;
  const id = String(formData.get("id") ?? "");
  const hidden = String(formData.get("hidden") ?? "") === "1";
  const database = await db();
  const actor = await findUserById(database, user.id);
  if (!actor || !isAdminLogin(actor.login)) return;
  await setEntryHidden(database, id, hidden);
  revalidatePath("/");
  revalidatePath("/apps");
  revalidatePath("/vote");
  revalidatePath("/admin");
  revalidatePath(`/apps/${id}`);
}

export async function setPhasePreview(formData: FormData): Promise<void> {
  if (!isPhasePreviewEnabled()) return;
  const phase = String(formData.get("phase") ?? "");
  const jar = await cookies();
  if (!isPreviewId(phase)) {
    jar.delete("fes_phase_preview");
  } else {
    jar.set("fes_phase_preview", phase, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
  }
}
