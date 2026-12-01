import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchHostPageViews, PAGE_VIEWS_HOST, PAGE_VIEWS_LABEL, pageViewWindows, resetPageViewsCache } from "./web-analytics";

afterEach(() => {
  resetPageViewsCache();
});

describe("page view windows", () => {
  it("splits the 184-day lookback into spans of at most 93 days", () => {
    const windows = pageViewWindows(new Date("2026-12-01T15:00:00.000Z"));
    expect(windows).toEqual([
      { start: "2026-06-01", end: "2026-09-01" },
      { start: "2026-09-02", end: "2026-12-01" },
    ]);
    for (const window of windows) {
      const start = Date.parse(`${window.start}T00:00:00.000Z`);
      const end = Date.parse(`${window.end}T00:00:00.000Z`);
      const days = (end - start) / 86400000 + 1;
      expect(days).toBeLessThanOrEqual(93);
    }
  });
});

function graphqlResponse(count: number | null, ok = true) {
  const rows = count === null ? [] : [{ count }];
  return new Response(
    JSON.stringify({
      data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: rows }] } },
    }),
    { status: ok ? 200 : 500, headers: { "Content-Type": "application/json" } },
  );
}

describe("host page views", () => {
  it("returns the GraphQL count for the festival host and caches it", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { variables: { host: string; start: string } };
      expect(body.variables.host).toBe(PAGE_VIEWS_HOST);
      return graphqlResponse(body.variables.start === "2026-06-01" ? 0 : 880);
    });
    const first = await fetchHostPageViews({
      fetch: fetchImpl,
      now: new Date("2026-12-01T15:00:00.000Z"),
      token: "test-token",
      accountTag: "test-account",
    });
    const second = await fetchHostPageViews({
      fetch: fetchImpl,
      now: new Date("2026-12-01T15:01:00.000Z"),
      token: "test-token",
      accountTag: "test-account",
    });
    expect(first).toBe(880);
    expect(second).toBe(880);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(PAGE_VIEWS_LABEL).toBe("閲覧回数");
  });

  it("returns null when the secret is missing or the API fails, without throwing", async () => {
    expect(await fetchHostPageViews({ token: "", accountTag: "test-account" })).toBeNull();
    const failed = vi.fn(async () => graphqlResponse(0, false));
    expect(
      await fetchHostPageViews({
        fetch: failed,
        now: new Date("2026-12-01T15:00:00.000Z"),
        token: "test-token",
        accountTag: "test-account",
      }),
    ).toBeNull();
    const errors = vi.fn(async () => new Response(JSON.stringify({ errors: [{ message: "nope" }] }), { status: 200 }));
    resetPageViewsCache();
    expect(
      await fetchHostPageViews({
        fetch: errors,
        now: new Date("2026-12-01T15:00:00.000Z"),
        token: "test-token",
        accountTag: "test-account",
      }),
    ).toBeNull();
  });
});
