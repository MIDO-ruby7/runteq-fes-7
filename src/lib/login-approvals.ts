import { eq } from "drizzle-orm";
import { avatarFor } from "./github-identity";
import type { FestivalDb } from "./db/client";
import { loginApprovals } from "./db/schema";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type ApprovalRow = {
  githubId: string;
  status: ApprovalStatus;
  requestedAt: number;
  decidedAt: number | null;
};

function githubIdOf(raw: string): string | null {
  const githubId = raw.trim();
  return /^\d+$/.test(githubId) ? githubId : null;
}

function asStatus(value: string): ApprovalStatus | null {
  if (value === "pending" || value === "approved" || value === "rejected") return value;
  return null;
}

export async function approvalStatus(database: FestivalDb, githubIdRaw: string): Promise<ApprovalStatus | null> {
  const githubId = githubIdOf(githubIdRaw);
  if (!githubId) return null;
  const rows = await database.select().from(loginApprovals).where(eq(loginApprovals.githubId, githubId)).limit(1);
  return rows[0] ? asStatus(rows[0].status) : null;
}

/** Creates a pending row. An existing row is left as it is. Only the GitHub ID is stored. */
export async function requestApproval(database: FestivalDb, githubIdRaw: string): Promise<ApprovalStatus | null> {
  const githubId = githubIdOf(githubIdRaw);
  if (!githubId) return null;
  const current = await approvalStatus(database, githubId);
  if (current) return current;
  await database.insert(loginApprovals).values({
    githubId,
    status: "pending",
    requestedAt: Date.now(),
    decidedAt: null,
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
    return [{ githubId: row.githubId, status, requestedAt: row.requestedAt, decidedAt: row.decidedAt }];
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
  };
}
