import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { loginApprovals } from "./db/schema";
import { decideGithubAccess } from "./github-access";
import {
  approvalView,
  clearApprovalPersonalFields,
  decideApproval,
  listApprovalRows,
  approvalCountLine,
  approvedToggleLabel,
  parseApprovalRequest,
  requestApproval,
} from "./login-approvals";

const fields = { realName: "高橋みどり", cohort: "52" };

describe("login approvals", () => {
  it("stores the GitHub id with the applicant's name and cohort", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    expect(await requestApproval(opened.db, "4242", fields)).toBe("pending");
    expect(await requestApproval(opened.db, "4242", { realName: "別の名前", cohort: "1" })).toBe("pending");
    const stored = await opened.db.select().from(loginApprovals);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.githubId).toBe("4242");
    expect(stored[0]?.status).toBe("pending");
    expect(stored[0]?.realName).toBe("高橋みどり");
    expect(stored[0]?.cohort).toBe("52");

    expect(await decideApproval(opened.db, "4242", "reject")).toBe(true);
    expect(await requestApproval(opened.db, "4242", fields)).toBe("rejected");

    expect(await decideApproval(opened.db, "4242", "approve")).toBe(true);
    const decision = await decideGithubAccess({
      githubId: "4242",
      login: "private-member",
      token: "token",
      org: "runteq",
      team: null,
      allowlist: [],
      approved: (await requestApproval(opened.db, "4242", fields)) === "approved",
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("approved ids do not need a membership check");
      },
    });
    expect(decision).toEqual({ ok: true, via: "approved" });

    expect(await decideApproval(opened.db, "4242", "revoke")).toBe(true);
    expect(await requestApproval(opened.db, "4242", fields)).toBe("rejected");
    const rows = await listApprovalRows(opened.db);
    expect(rows.map((row) => row.status)).toEqual(["rejected"]);
    expect(rows[0]?.realName).toBe("高橋みどり");
    expect(rows[0]?.cohort).toBe("52");
    expect(approvalView(rows[0]!, "private-member")).toEqual({
      githubId: "4242",
      status: "rejected",
      login: "private-member",
      avatarUrl: "https://avatars.githubusercontent.com/u/4242",
      profileUrl: "https://github.com/private-member",
      realName: "高橋みどり",
      cohort: "52",
    });
  });

  it("does not let a pending id through the membership check", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await requestApproval(opened.db, "99", fields);
    const decision = await decideGithubAccess({
      githubId: "99",
      login: "waiting",
      token: "token",
      org: "runteq",
      team: null,
      allowlist: [],
      approved: false,
      failClosed: true,
      fetchImpl: async () => new Response(null, { status: 404 }),
    });
    expect(decision).toEqual({ ok: false, reason: "not-member" });
  });

  it("rejects empty or too-long name and cohort", () => {
    expect(parseApprovalRequest({})).toEqual({ ok: false, error: "お名前を書いてください。" });
    expect(parseApprovalRequest({ realName: "   ", cohort: "52" })).toEqual({ ok: false, error: "お名前を書いてください。" });
    expect(parseApprovalRequest({ realName: "みどり", cohort: "" })).toEqual({ ok: false, error: "RUNTEQ期を書いてください。" });
    expect(parseApprovalRequest({ realName: "あ".repeat(51), cohort: "52" })).toEqual({ ok: false, error: "お名前は50字までです。" });
    expect(parseApprovalRequest({ realName: "みどり", cohort: "1".repeat(21) })).toEqual({ ok: false, error: "RUNTEQ期は20字までです。" });
    expect(parseApprovalRequest({ realName: " みどり ", cohort: " 52 " })).toEqual({
      ok: true,
      value: { realName: "みどり", cohort: "52" },
    });
  });

  it("clears name and cohort while keeping the approval row", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await requestApproval(opened.db, "4242", fields);
    expect(await clearApprovalPersonalFields(opened.db, "4242")).toBe(1);
    const stored = await opened.db.select().from(loginApprovals);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.status).toBe("pending");
    expect(stored[0]?.realName).toBe("");
    expect(stored[0]?.cohort).toBe("");
  });
});

describe("approval roster counts", () => {
  it("writes the ops count line from pending and approved totals", () => {
    expect(approvalCountLine(2, 3)).toBe("登録 5人（承認済み 3・未承認 2）");
    expect(approvalCountLine(0, 0)).toBe("登録 0人（承認済み 0・未承認 0）");
    expect(approvalCountLine(1, 0)).toBe("登録 1人（承認済み 0・未承認 1）");
    expect(approvedToggleLabel(3)).toBe("承認済み（3人）");
    expect(approvedToggleLabel(1)).toBe("承認済み（1人）");
  });
});

