import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { databaseUrl, openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { stamps } from "./db/schema";
import { FESTIVAL_STAMPS } from "./stamps";

describe("stamp fixtures stay out of the dev database", () => {
  it("does not seed the colored verification squares", () => {
    const labels = FESTIVAL_STAMPS.map((stamp) => stamp.label);
    expect(labels).not.toContain("青札");
    expect(labels).not.toContain("青丸");
    expect(labels).toContain("ビジュ良");
  });

  it("refuses the dev database and writes a fixture stamp only in memory", async () => {
    expect(databaseUrl()).not.toContain("festival.db");
    await expect(openDatabase("file:data/festival.db")).rejects.toThrow(/festival\.db/);
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(stamps).values({
      id: "s_fixture_blue",
      label: "青札",
      path: "stamps/s_fixture_blue.png",
      mime: "image/png",
      sortOrder: 99,
      hidden: 0,
      createdAt: 1,
    });
    const stored = await opened.db.select({ label: stamps.label }).from(stamps).where(eq(stamps.id, "s_fixture_blue"));
    expect(stored.map((row) => row.label)).toEqual(["青札"]);
  });
});
