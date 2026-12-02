import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { reactions, users } from "./db/schema";
import { NEUTRAL_LABEL } from "./github-identity";
import {
  adjustStampReactors,
  formatStampReactors,
  listStampReactors,
  publicReactorName,
  STAMP_REACTOR_NAME_CAP,
} from "./stamp-reactors";

describe("stamp reactor labels", () => {
  it("uses the public nickname or GitHub login, and skips the generic fallback", () => {
    expect(publicReactorName("みお", "")).toBe("みお");
    expect(publicReactorName(null, "sato-ren")).toBe("sato-ren");
    expect(publicReactorName("  ", "")).toBeNull();
    expect(publicReactorName(null, null)).toBeNull();
    expect(publicReactorName(null, null)).not.toBe(NEUTRAL_LABEL);
  });

  it("formats a Slack-like list and caps remaining people", () => {
    expect(formatStampReactors(["みお", "はる"], 0)).toBe("みお、はる");
    expect(formatStampReactors(["みお", "はる"], 3)).toBe("みお、はる、ほか3人");
    expect(formatStampReactors([], 4)).toBe("4人");
    expect(formatStampReactors([], 0)).toBe("");
  });

  it("adds and removes the current user without inventing a name", () => {
    const added = adjustStampReactors([], "kusa", "ゆい", true);
    expect(added).toEqual([{ stamp: "kusa", names: ["ゆい"], more: 0 }]);
    expect(adjustStampReactors(added, "kusa", "ゆい", false)).toEqual([]);
    expect(adjustStampReactors([], "kusa", null, true)).toEqual([{ stamp: "kusa", names: [], more: 1 }]);
  });
});

describe("listStampReactors", () => {
  const targetId = "1999000030";
  const logins: Record<string, string> = { "1999000042": "sato-ren" };

  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const id = url.split("/").pop() ?? "";
    if (logins[id]) return new Response(JSON.stringify({ login: logins[id] }), { status: 200, headers: { "content-type": "application/json" } });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;

  async function setup() {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    return opened;
  }

  it("returns only public names, caps at 10, and never includes ids or emails", async () => {
    const opened = await setup();
    const now = Date.now();
    const named = Array.from({ length: 11 }, (_, index) => ({
      id: `reactor_nick_${1999000031 + index}`,
      githubId: String(1999000031 + index),
      nickname: `名前${index + 1}`,
    }));
    await opened.db.insert(users).values([
      ...named.map((row, index) => ({
        id: row.id,
        githubId: row.githubId,
        role: "user",
        nickname: row.nickname,
        createdAt: now,
      })),
      { id: "reactor_login", githubId: "1999000042", role: "user", nickname: null, createdAt: now },
      { id: "reactor_blank", githubId: "1999000043", role: "user", nickname: null, createdAt: now },
    ]);
    await opened.db.insert(reactions).values([
      ...named.map((row, index) => ({
        id: `rx_kusa_${index}`,
        userId: row.id,
        targetType: "entry" as const,
        targetId,
        stamp: "kusa",
        createdAt: now + index,
      })),
      { id: "rx_lgtm_login", userId: "reactor_login", targetType: "entry", targetId, stamp: "lgtm", createdAt: now },
      { id: "rx_lgtm_blank", userId: "reactor_blank", targetType: "entry", targetId, stamp: "lgtm", createdAt: now + 1 },
      { id: "rx_comment", userId: "reactor_login", targetType: "comment", targetId, stamp: "kusa", createdAt: now },
    ]);

    const listed = await listStampReactors(opened.db, "entry", targetId, fetchImpl);
    const kusa = listed.find((item) => item.stamp === "kusa");
    const lgtm = listed.find((item) => item.stamp === "lgtm");
    expect(kusa?.names).toEqual(named.slice(0, STAMP_REACTOR_NAME_CAP).map((row) => row.nickname));
    expect(kusa?.more).toBe(1);
    expect(lgtm).toEqual({ stamp: "lgtm", names: ["sato-ren"], more: 1 });
    const payload = JSON.stringify(listed);
    expect(payload).not.toMatch(/reactor_|githubId|userId|email|19990000/i);
    expect(payload).not.toContain(NEUTRAL_LABEL);
  });
});
