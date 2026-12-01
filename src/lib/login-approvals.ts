import { eq } from "drizzle-orm";
import { avatarFor } from "./github-identity";
import type { FestivalDb } from "./db/client";
import { loginApprovals } from "./db/schema";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type ApprovalRequestFields = {
  cohort: string;
  realName: string;
};

export type ApprovalRow = {
  githubId: string;
  status: ApprovalStatus;
  requestedAt: number;
  decidedAt: number | null;
  cohort: string;
  realName: string;
};

function githubIdOf(raw: string): string | null {
  const githubId = raw.trim();
  return /^\d+$/.test(githubId) ? githubId : null;
}

function asStatus(value: string): ApprovalStatus | null {
  if (value === "pending" || value === "approved" || value === "rejected") return value;
  return null;
}

export function parseApprovalRequest(raw: {
  cohort?: unknown;
  realName?: unknown;
}): { ok: true; value: ApprovalRequestFields } | { ok: false; error: string } {
  const realName = typeof raw.realName === "string" ? raw.realName.trim() : "";
  const cohort = typeof raw.cohort === "string" ? raw.cohort.trim() : "";
  if (!realName) return { ok: false, error: "お名前を書いてください。" };
  if (realName.length > 50) return { ok: false, error: "お名前は50字までです。" };
  if (!cohort) return { ok: false, error: "RUNTEQ期を書いてください。" };
  if (cohort.length > 20) return { ok: false, error: "RUNTEQ期は20字までです。" };
  return { ok: true, value: { cohort, realName } };
}

export async function approvalStatus(database: FestivalDb, githubIdRaw: string): Promise<ApprovalStatus | null> {
  const githubId = githubIdOf(githubIdRaw);
  if (!githubId) return null;
  const rows = await database.select().from(loginApprovals).where(eq(loginApprovals.githubId, githubId)).limit(1);
  return rows[0] ? asStatus(rows[0].status) : null;
}

/** Creates a pending row with the applicant's cohort and name. An existing row is left as it is. */
export async function requestApproval(
  database: FestivalDb,
  githubIdRaw: string,
  fields: ApprovalRequestFields,
): Promise<ApprovalStatus | null> {
  const githubId = githubIdOf(githubIdRaw);
  if (!githubId) return null;
  const current = await approvalStatus(database, githubId);
  if (current) return current;
  await database.insert(loginApprovals).values({
    githubId,
    status: "pending",
    requestedAt: Date.now(),
    decidedAt: null,
    cohort: fields.cohort,
    realName: fields.realName,
  });
  return "pending";
}

export async function decideApproval(
  database: FestivalDb,
  githubIdRaw: string,
  event: "approve" | "reject" | "revoke",
): Promise<boolean> {
  const githubId = githubIdOf(githubIdRaw);
  if (!githubId) return false;
  const current = await approvalStatus(database, githubId);
  if (!current) return false;
  if (event === "revoke" && current !== "approved") return false;
  const status: ApprovalStatus = event === "approve" ? "approved" : "rejected";
  await database.update(loginApprovals).set({ status, decidedAt: Date.now() }).where(eq(loginApprovals.githubId, githubId));
  return true;
}

export async function listApprovalRows(database: FestivalDb): Promise<ApprovalRow[]> {
  const rows = await database.select().from(loginApprovals);
  return rows.flatMap((row) => {
    const status = asStatus(row.status);
    if (!status) return [];
    return [{
      githubId: row.githubId,
      status,
      requestedAt: row.requestedAt,
      decidedAt: row.decidedAt,
      cohort: row.cohort,
      realName: row.realName,
    }];
  });
}

/** Login is display-only. It is not written next to the approval. */
export function approvalView(row: ApprovalRow, login: string | null) {
  return {
    githubId: row.githubId,
    status: row.status,
    login,
    avatarUrl: avatarFor(row.githubId),
    profileUrl: login ? `https://github.com/${login}` : null,
    cohort: row.cohort,
    realName: row.realName,
  };
}

export async function clearApprovalPersonalFields(database: FestivalDb, githubIdRaw?: string): Promise<number> {
  if (githubIdRaw !== undefined) {
    const githubId = githubIdOf(githubIdRaw);
    if (!githubId) return 0;
    const rows = await database
      .select({ githubId: loginApprovals.githubId })
      .from(loginApprovals)
      .where(eq(loginApprovals.githubId, githubId))
      .limit(1);
    if (!rows[0]) return 0;
    await database.update(loginApprovals).set({ cohort: "", realName: "" }).where(eq(loginApprovals.githubId, githubId));
    return 1;
  }
  const rows = await database.select({ githubId: loginApprovals.githubId }).from(loginApprovals);
  if (rows.length === 0) return 0;
  await database.update(loginApprovals).set({ cohort: "", realName: "" });
  return rows.length;
}

/** Counts shown on the ops approval list. Rejected requests are not included. */
export function approvalCountLine(pending: number, approved: number): string {
  return `登録 ${pending + approved}人（承認済み ${approved}・未承認 ${pending}）`;
}

export function approvedToggleLabel(approved: number): string {
  return `承認済み（${approved}人）`;
}

