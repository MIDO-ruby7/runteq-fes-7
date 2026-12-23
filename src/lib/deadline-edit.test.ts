import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { getEntryDetail, saveEntry } from "./db/queries";
import { entries, users } from "./db/schema";
import { applySubmitDisabled, canEditEntry, canSubmitEntry } from "./phase";

const during = new Date("2026-12-10T12:00:00+09:00");
const afterDeadline = new Date("2026-12-27T00:00:00+09:00");

function form(extra: Record<string, string> = {}): Record<string, string> {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/deadline-edit",
    entryType: "individual",
    category: "ミニアプリ",
    repoNone: "1",
    displayName: "ゆい",
    devStyle: "solo",
    appReading: "あさごはんとうばん",
    acknowledged: "1",
    deployed: "1",
    publicConsent: "1",
    contactConsent: "1",
    contact: "yui@example.com",
    ...extra,
  };
}

describe("deadline keeps edits and closes new submissions", () => {
  it("closes new submissions at 2026-12-27 00:00 JST and still allows editing", async () => {
    expect(canSubmitEntry(afterDeadline)).toBe(false);
    expect(canEditEntry(afterDeadline)).toBe(true);
    expect(applySubmitDisabled({ editing: false, deployed: true, phase: "voting" })).toBe(true);
    expect(applySubmitDisabled({ editing: true, deployed: true, phase: "voting" })).toBe(false);

    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "424243", role: "user", createdAt: 1 });

    const created = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: during,
      raw: form(),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const blocked = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: afterDeadline,
      raw: form({ appUrl: "https://example.com/deadline-new", name: "新しい作品" }),
    });
    expect(blocked.ok).toBe(false);

    const edited = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: afterDeadline,
      raw: form({ id: created.id, name: "朝ごはん当番・改", description: "締切後も直します。" }),
    });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.id).toBe(created.id);

    const detail = await getEntryDetail(opened.db, created.id);
    expect(detail?.name).toBe("朝ごはん当番・改");
    expect(detail?.description).toBe("締切後も直します。");

    const leftover = await opened.db.select({ id: entries.id }).from(entries).where(eq(entries.name, "新しい作品"));
    expect(leftover).toEqual([]);
  });
});
