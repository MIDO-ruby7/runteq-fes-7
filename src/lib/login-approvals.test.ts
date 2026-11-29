import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { loginApprovals } from "./db/schema";
import { decideGithubAccess } from "./github-access";
import { approvalView, decideApproval, listApprovalRows, requestApproval } from "./login-approvals";

describe("login approvals", () => {
  it("stores only the GitHub id and keeps each status", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    expect(await requestApproval(opened.db, "4242")).toBe("pending");
    expect(await requestApproval(opened.db, "4242")).toBe("pending");
    const stored = await opened.db.select().from(loginApprovals);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.githubId).toBe("4242");
    expect(stored[0]?.status).toBe("pending");
    expect(Object.keys(stored[0] ?? {}).sort()).toEqual(["decidedAt", "githubId", "requestedAt", "status"]);

    expect(await decideApproval(opened.db, "4242", "reject")).toBe(true);
    expect(await requestApproval(opened.db, "4242")).toBe("rejected");

    expect(await decideApproval(opened.db, "4242", "approve")).toBe(true);
    const decision = await decideGithubAccess({
      githubId: "4242",
      login: "private-member",
      token: "token",
      org: "runteq",
      team: null,
      allowlist: [],
      approved: (await requestApproval(opened.db, "4242")) === "approved",
      failClosed: true,
      fetchImpl: async () => {
        throw new Error("approved ids do not need a membership check");
      },
    });
    expect(decision).toEqual({ ok: true, via: "approved" });

    expect(await decideApproval(opened.db, "4242", "revoke")).toBe(true);
    expect(await requestApproval(opened.db, "4242")).toBe("rejected");
    const rows = await listApprovalRows(opened.db);
    expect(rows.map((row) => row.status)).toEqual(["rejected"]);
    expect(approvalView(rows[0]!, "private-member")).toEqual({
      githubId: "4242",
      status: "rejected",
      login: "private-member",
      avatarUrl: "https://avatars.githubusercontent.com/u/4242",
      profileUrl: "https://github.com/private-member",
    });
  });

  it("does not let a pending id through the membership check", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await requestApproval(opened.db, "99");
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
});
