import { describe, expect, it } from "vitest";
import { migrate } from "./db/migrate";
import { openDatabase } from "./db/client";
import { entries, users } from "./db/schema";
import { formatTokyo } from "./format";
import { listOpsWorks } from "./ops-works";

async function setup() {
  const opened = await openDatabase(":memory:");
  await migrate(opened.client);
  await opened.db.insert(users).values({
    id: "ops_works_owner",
    githubId: "1999000001",
    role: "user",
    createdAt: 1,
  });
  return opened;
}

function work(values: { id: string; name: string; displayName: string; createdAt: number; appUrl: string; hidden?: number; deletedAt?: number }) {
  return {
    id: values.id,
    ownerId: "ops_works_owner",
    name: values.name,
    description: "説明",
    appUrl: values.appUrl,
    techStack: "ミニアプリ",
    entryType: "individual",
    acknowledged: 1,
    displayName: values.displayName,
    hidden: values.hidden ?? 0,
    createdAt: values.createdAt,
    updatedAt: values.createdAt,
    ...(values.deletedAt ? { deletedAt: values.deletedAt } : {}),
  };
}

describe("ops works list", () => {
  it("lists submitted works by date without clock time, and skips deleted ones", async () => {
    const opened = await setup();
    const morning = Date.UTC(2026, 10, 30, 3, 0, 0);
    const nextTokyoDay = Date.UTC(2026, 10, 30, 15, 30, 0);
    await opened.db.insert(entries).values([
      work({ id: "older", name: "朝ごはん当番", displayName: "田中ゆい", createdAt: morning, appUrl: "https://example.com/ops-works-older" }),
      work({ id: "newer", name: "レシピ帳", displayName: "佐藤れん", createdAt: nextTokyoDay, appUrl: "https://example.com/ops-works-newer" }),
      work({ id: "gone", name: "消した作品", displayName: "山田", createdAt: nextTokyoDay + 1, appUrl: "https://example.com/ops-works-gone", deletedAt: nextTokyoDay + 2 }),
      work({ id: "hidden", name: "非公開の作品", displayName: "鈴木みお", createdAt: morning - 1000, appUrl: "https://example.com/ops-works-hidden", hidden: 1 }),
    ]);

    const listed = await listOpsWorks(opened.db);
    expect(listed.map((row) => row.id)).toEqual(["newer", "older", "hidden"]);
    expect(listed[0]).toEqual({
      id: "newer",
      name: "レシピ帳",
      displayName: "佐藤れん",
      submittedOn: formatTokyo(new Date(nextTokyoDay), false),
    });
    expect(listed[0].submittedOn).toBe("2026年12月1日(火)");
    expect(listed[1].submittedOn).toBe("2026年11月30日(月)");
    expect(listed[0].submittedOn).not.toMatch(/\d{1,2}:\d{2}/);
    expect(listed.every((row) => !("contact" in row) && !("email" in row) && !("realName" in row))).toBe(true);
  });
});
