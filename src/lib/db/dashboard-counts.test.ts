import { describe, expect, it } from "vitest";
import { openDatabase } from "./client";
import { migrate } from "./migrate";
import { users } from "./schema";
import { dashboardCounts } from "./community";

describe("dashboard counts", () => {
  it("counts every row in the users table as registered people", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    expect(await dashboardCounts(opened.db)).toMatchObject({
      users: 0,
      submissions: 0,
      voters: 0,
    });
    await opened.db.insert(users).values([
      { id: "u1", githubId: "1999000001", role: "user", createdAt: 1 },
      { id: "u2", githubId: "1999000002", role: "user", createdAt: 2 },
      { id: "u3", githubId: "1999000003", role: "admin", createdAt: 3 },
    ]);
    expect(await dashboardCounts(opened.db)).toMatchObject({
      users: 3,
      submissions: 0,
      voters: 0,
    });
  });
});
