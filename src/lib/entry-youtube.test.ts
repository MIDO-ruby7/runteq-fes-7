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
    appUrl: "https://example.com/asa-youtube",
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

describe("entry youtube url", () => {
  it("is optional, stores only the video id, and rejects invalid or embed urls", () => {
    const empty = parseEntryForm(form());
    expect(empty.ok).toBe(true);
    if (empty.ok) expect(empty.value.youtubeId).toBe("");

    const watch = parseEntryForm(form({ youtubeUrl: "https://www.youtube.com/watch?v=jNQXAC9IVRw" }));
    expect(watch.ok).toBe(true);
    if (watch.ok) expect(watch.value.youtubeId).toBe("jNQXAC9IVRw");

    const short = parseEntryForm(form({ youtubeUrl: "https://youtu.be/jNQXAC9IVRw" }));
    expect(short.ok).toBe(true);
    if (short.ok) expect(short.value.youtubeId).toBe("jNQXAC9IVRw");

    const embed = parseEntryForm(form({ youtubeUrl: "https://www.youtube.com/embed/jNQXAC9IVRw" }));
    expect(embed.ok).toBe(false);
    if (!embed.ok) expect(embed.error).toBe("YouTube動画のURLを確認してください。");

    const bad = parseEntryForm(form({ youtubeUrl: "https://vimeo.com/123456789" }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBe("YouTube動画のURLを確認してください。");

    const rawId = parseEntryForm(form({ youtubeUrl: "jNQXAC9IVRw" }));
    expect(rawId.ok).toBe(false);
  });

  it("saves the id for the public entry and does not store the original url", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "424242", role: "user", createdAt: 1 });
    const saved = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: during,
      raw: form({ youtubeUrl: "https://www.youtube.com/watch?v=jNQXAC9IVRw&t=12s" }),
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const row = (await opened.db.select().from(entries).where(eq(entries.id, saved.id)))[0];
    expect(row?.youtubeId).toBe("jNQXAC9IVRw");
    expect(JSON.stringify(row)).not.toContain("watch?v=");
    const listed = await listPublicEntries(opened.db, {});
    expect(listed[0]?.youtubeId).toBe("jNQXAC9IVRw");
    const detail = await getEntryDetail(opened.db, saved.id);
    expect(publicEntry(detail!).youtubeId).toBe("jNQXAC9IVRw");
    expect(toDraft(detail!).youtubeId).toBe("jNQXAC9IVRw");
  });

  it("keeps an existing entry without a youtube url empty after an update that omits it", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "7", role: "user", createdAt: 1 });
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "作品",
      description: "説明",
      appUrl: "https://example.com/old-yt",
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
        appUrl: "https://example.com/old-yt",
        highlights: "更新した説明",
      }),
    });
    expect(saved.ok).toBe(true);
    const row = (await opened.db.select().from(entries).where(eq(entries.id, "app")))[0];
    expect(row?.youtubeId).toBe("");
  });
});
