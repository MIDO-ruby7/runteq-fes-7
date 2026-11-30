import { describe, expect, it } from "vitest";
import { parseEntryForm } from "./validators";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { getEntryDetail, listPublicEntries, saveEntry, toDraft } from "./db/queries";
import { entries, users } from "./db/schema";
import { publicEntry } from "./public-entry";
import { eq } from "drizzle-orm";

const during = new Date("2026-12-10T12:00:00+09:00");

function form(extra: Record<string, string> = {}): Record<string, string> {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/asa-story",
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

describe("apply form story fields", () => {
  it("treats why-made, tech composition, and craft points as optional up to 1000 characters", () => {
    const empty = parseEntryForm(form());
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.value.whyMade).toBe("");
      expect(empty.value.techComposition).toBe("");
      expect(empty.value.craftPoints).toBe("");
    }

    const filled = parseEntryForm(
      form({
        whyMade: "  当番でもめないようにしたかった  ",
        techComposition: "HonoとReact",
        craftPoints: "公平なくじにする",
      }),
    );
    expect(filled.ok).toBe(true);
    if (filled.ok) {
      expect(filled.value.whyMade).toBe("当番でもめないようにしたかった");
      expect(filled.value.techComposition).toBe("HonoとReact");
      expect(filled.value.craftPoints).toBe("公平なくじにする");
      expect(filled.value.techStack).toBe("ミニアプリ");
    }

    const tooLong = parseEntryForm(form({ whyMade: "あ".repeat(1001) }));
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.error).toBe("なぜ作ったかは1000字までです。");
  });

  it("saves the fields for the owner and keeps them off public payloads", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "424242", role: "user", createdAt: 1 });
    const saved = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: during,
      raw: form({
        whyMade: "当番でもめないようにしたかった",
        techComposition: "HonoとReact",
        craftPoints: "公平なくじにする",
      }),
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const row = (await opened.db.select().from(entries).where(eq(entries.id, saved.id)))[0];
    expect(row?.whyMade).toBe("当番でもめないようにしたかった");
    expect(row?.techComposition).toBe("HonoとReact");
    expect(row?.craftPoints).toBe("公平なくじにする");
    expect(row?.techStack).toBe("ミニアプリ");

    const detail = await getEntryDetail(opened.db, saved.id);
    expect(detail?.whyMade).toBe("当番でもめないようにしたかった");
    expect(toDraft(detail!).whyMade).toBe("当番でもめないようにしたかった");
    expect(toDraft(detail!).techComposition).toBe("HonoとReact");
    expect(toDraft(detail!).craftPoints).toBe("公平なくじにする");

    const listed = await listPublicEntries(opened.db, {});
    const body = JSON.stringify({
      listed: listed.map((entry) => publicEntry(entry)),
      detail: detail ? publicEntry(detail) : null,
    });
    expect(body).not.toContain("当番でもめないようにしたかった");
    expect(body).not.toContain("HonoとReact");
    expect(body).not.toContain("公平なくじにする");
    expect(listed[0]).not.toHaveProperty("whyMade");
    expect(listed[0]).not.toHaveProperty("techComposition");
    expect(listed[0]).not.toHaveProperty("craftPoints");
    expect(publicEntry(detail!)).not.toHaveProperty("whyMade");
    expect(publicEntry(detail!)).not.toHaveProperty("techComposition");
    expect(publicEntry(detail!)).not.toHaveProperty("craftPoints");
  });

  it("accepts an existing entry update that omits the new fields", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "7", role: "user", createdAt: 1 });
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "作品",
      description: "説明",
      appUrl: "https://example.com/old-app",
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      displayName: "ゆい",
      highlights: "旧い説明",
      createdAt: 1,
      updatedAt: 1,
    });
    const saved = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: during,
      raw: form({
        id: "app",
        appUrl: "https://example.com/old-app",
        highlights: "更新した説明",
      }),
    });
    expect(saved.ok).toBe(true);
    const row = (await opened.db.select().from(entries).where(eq(entries.id, "app")))[0];
    expect(row?.highlights).toBe("更新した説明");
    expect(row?.whyMade).toBe("");
    expect(row?.techComposition).toBe("");
    expect(row?.craftPoints).toBe("");
  });
});
