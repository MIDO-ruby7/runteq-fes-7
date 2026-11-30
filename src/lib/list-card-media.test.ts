import { describe, expect, it } from "vitest";
import { firstShotPath, listCardMedia } from "./list-card-media";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { coverPaths, replaceShots } from "./shot-store";
import { entries, users } from "./db/schema";

describe("list card media", () => {
  it("prefers a valid YouTube id, then a screenshot, then the emoji fallback", () => {
    expect(listCardMedia({ youtubeId: "jNQXAC9IVRw", imageUrl: "/seed/screens/habit-1.png" })).toEqual({
      kind: "youtube",
      id: "jNQXAC9IVRw",
      poster: "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg",
    });
    expect(listCardMedia({ youtubeId: "", imageUrl: "/seed/screens/habit-1.png" })).toEqual({
      kind: "image",
      src: "/seed/screens/habit-1.png",
    });
    expect(listCardMedia({ youtubeId: "not-an-id", imageUrl: "" })).toEqual({ kind: "fallback" });
    expect(listCardMedia({})).toEqual({ kind: "fallback" });
  });

  it("picks the first screenshot by sort_order even when another shot is marked cover", () => {
    const shots = [
      { path: "/shots/second.png", sortOrder: 1, cover: true },
      { path: "/shots/first.png", sortOrder: 0, cover: false },
    ];
    expect(firstShotPath(shots)).toBe("/shots/first.png");
  });

  it("stores and reads the first shot by sort_order, ignoring the cover flag", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "1", role: "user", createdAt: 1 });
    await opened.db.insert(entries).values({
      id: "entry-1",
      ownerId: "owner",
      name: "朝ごはん当番",
      description: "当番を回します。",
      appUrl: "https://example.com/list-thumb",
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      createdAt: 1,
      updatedAt: 1,
    });
    const saved = await replaceShots(opened.db, "entry-1", [
      { path: "/shots/first.png", cover: false },
      { path: "/shots/cover.png", cover: true },
    ]);
    expect(saved.ok).toBe(true);
    const covers = await coverPaths(opened.db, ["entry-1"]);
    expect(covers.get("entry-1")).toBe("/shots/first.png");
  });
});
