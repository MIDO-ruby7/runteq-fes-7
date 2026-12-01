const GRAPHQL_URL = "https://api.cloudflare.com/client/v4/graphql";
const CACHE_KEY = "https://runteq-fes.internal/ops-page-views";
const SUCCESS_TTL_MS = 10 * 60 * 1000;
const FAILURE_TTL_MS = 2 * 60 * 1000;
const QUERY_TIMEOUT_MS = 4000;
/** Inclusive lookback from the GraphQL settings node (notOlderThan = 15897600s). */
const LOOKBACK_DAYS = 184;
/** Inclusive max span per query (maxDuration = 8035200s). */
const MAX_QUERY_DAYS = 93;

export const PAGE_VIEWS_HOST = "runteq-fes.kanzen-ni-rikaishita.com";
export const PAGE_VIEWS_LABEL = "閲覧回数";

export type PageViewsFetch = (input: string, init?: RequestInit) => Promise<Response>;

type CacheEntry = { value: number | null; exp: number };

let memoryCache: CacheEntry | null = null;

const PAGE_VIEWS_QUERY = `query ($account: String!, $start: Date!, $end: Date!, $host: String!) {
  viewer {
    accounts(filter: { accountTag: $account }) {
      rumPageloadEventsAdaptiveGroups(
        limit: 1
        filter: { date_geq: $start, date_leq: $end, requestHost: $host }
      ) {
        count
      }
    }
  }
}`;

export function resetPageViewsCache() {
  memoryCache = null;
}

function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

function addUtcDays(isoDay: string, days: number): string {
  const date = new Date(`${isoDay}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function pageViewWindows(now: Date, lookbackDays = LOOKBACK_DAYS, maxQueryDays = MAX_QUERY_DAYS): { start: string; end: string }[] {
  const end = utcDay(now);
  const start = addUtcDays(end, -(lookbackDays - 1));
  const windows: { start: string; end: string }[] = [];
  let cursor = start;
  while (cursor <= end) {
    let chunkEnd = addUtcDays(cursor, maxQueryDays - 1);
    if (chunkEnd > end) chunkEnd = end;
    windows.push({ start: cursor, end: chunkEnd });
    cursor = addUtcDays(chunkEnd, 1);
  }
  return windows;
}

function isCacheFresh(entry: CacheEntry | null, nowMs: number): entry is CacheEntry {
  return Boolean(entry && entry.exp > nowMs);
}

async function readStore(nowMs: number): Promise<number | null | undefined> {
  if (isCacheFresh(memoryCache, nowMs)) return memoryCache.value;
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (!cache) return undefined;
  try {
    const response = await cache.match(CACHE_KEY);
    if (!response) return undefined;
    const body = (await response.json()) as { value: number | null; exp: number };
    if (!isCacheFresh(body, nowMs)) return undefined;
    memoryCache = body;
    return body.value;
  } catch {
    return undefined;
  }
}

async function writeStore(value: number | null, ttlMs: number, nowMs: number) {
  const entry: CacheEntry = { value, exp: nowMs + ttlMs };
  memoryCache = entry;
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (!cache) return;
  try {
    await cache.put(
      CACHE_KEY,
      new Response(JSON.stringify(entry), {
        headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${Math.ceil(ttlMs / 1000)}` },
      }),
    );
  } catch {
    // In-memory cache is enough if Cache API is unavailable.
  }
}

function tokenFromEnv() {
  return (process.env.CF_ANALYTICS_TOKEN ?? "").trim();
}

function accountFromEnv() {
  return (process.env.CF_ACCOUNT_TAG ?? "").trim();
}

async function countWindow(
  fetchImpl: PageViewsFetch,
  token: string,
  account: string,
  start: string,
  end: string,
): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), QUERY_TIMEOUT_MS);
  try {
    const response = await fetchImpl(GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: PAGE_VIEWS_QUERY,
        variables: { account, start, end, host: PAGE_VIEWS_HOST },
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const body = (await response.json()) as {
      errors?: unknown[];
      data?: { viewer?: { accounts?: { rumPageloadEventsAdaptiveGroups?: { count?: number }[] }[] } };
    };
    if (body.errors?.length) return null;
    const rows = body.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups ?? [];
    if (rows.length === 0) return 0;
    const count = rows[0]?.count;
    return typeof count === "number" && Number.isFinite(count) ? count : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchHostPageViews(options?: {
  fetch?: PageViewsFetch;
  now?: Date;
  token?: string;
  accountTag?: string;
}): Promise<number | null> {
  const token = options?.token ?? tokenFromEnv();
  const account = options?.accountTag ?? accountFromEnv();
  if (!token || !account) return null;
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const cached = await readStore(nowMs);
  if (cached !== undefined) return cached;
  const fetchImpl = options?.fetch ?? fetch;
  const parts = await Promise.all(pageViewWindows(now).map((window) => countWindow(fetchImpl, token, account, window.start, window.end)));
  if (parts.some((part) => part === null)) {
    await writeStore(null, FAILURE_TTL_MS, nowMs);
    return null;
  }
  const counts = parts.filter((part): part is number => part !== null);
  const total = counts.reduce((sum, part) => sum + part, 0);
  await writeStore(total, SUCCESS_TTL_MS, nowMs);
  return total;
}
