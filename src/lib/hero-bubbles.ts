import type { FestivalCalendar } from "./phase";
import { festivalCalendar } from "./phase";
import { FESTIVAL_STAMPS } from "./stamps";

export type HeroBubble = { id: string; text: string; createdAt: number };

export type HeroBubbleSource =
  | {
      kind: "entry";
      id: string;
      appName: string;
      createdAt: number;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    }
  | {
      kind: "vote";
      id: string;
      appName: string;
      createdAt: number;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    }
  | {
      kind: "stamp";
      id: string;
      stamp: string;
      createdAt: number;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    }
  | {
      kind: "comment";
      id: string;
      body: string;
      appName?: string;
      createdAt?: number;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    };

export function heroActionText(source: Exclude<HeroBubbleSource, { kind: "comment" }>): string {
  if (source.kind === "entry") return `「${source.appName}」が応募されました`;
  if (source.kind === "vote") return `${source.appName}に投票しました`;
  const custom = FESTIVAL_STAMPS.find((stamp) => stamp.id === source.stamp);
  if (custom) return `${custom.label}を押しました`;
  return `${source.stamp}を押しました`;
}

export function pickRandomAppName(names: string[], rand: () => number = Math.random): string | null {
  const pool = names.map((name) => name.trim()).filter(Boolean);
  if (pool.length === 0) return null;
  const index = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
  return pool[index] ?? null;
}

function registeredAppNames(sources: HeroBubbleSource[], extra: string[] = []): string[] {
  const names = new Set<string>();
  for (const name of extra) {
    const trimmed = name.trim();
    if (trimmed) names.add(trimmed);
  }
  for (const source of sources) {
    if (source.kind === "entry") {
      const trimmed = source.appName.trim();
      if (trimmed) names.add(trimmed);
    }
  }
  return [...names];
}

export function staggerBubbleDelays(count: number, rand: () => number = Math.random, minGap = 0.9, firstMin = 0.45): number[] {
  const delays: number[] = [];
  let cursor = firstMin + rand() * 0.4;
  for (let index = 0; index < count; index += 1) {
    delays.push(Math.round(cursor * 100) / 100);
    cursor += minGap + rand() * 0.85;
  }
  return delays;
}

export type PlacedBubble = { id: string; text: string; delay: number; duration: number; left: number; top: number };

export function placeHeroBubbles(
  bubbles: { id: string; text: string }[],
  rand: () => number = Math.random,
  limit = 6,
): PlacedBubble[] {
  const slice = bubbles.slice(0, limit);
  const delays = staggerBubbleDelays(slice.length, rand);
  return slice.map((bubble, index) => ({
    id: bubble.id,
    text: bubble.text,
    delay: delays[index] ?? 0.45,
    duration: Math.round((4.6 + rand() * 1.8) * 100) / 100,
    left: Math.round((4 + rand() * 60) * 10) / 10,
    top: Math.round((8 + rand() * 68) * 10) / 10,
  }));
}

function periodOpened(source: Exclude<HeroBubbleSource, { kind: "comment" }>, now: number, calendar: FestivalCalendar) {
  if (source.createdAt > now) return false;
  if (source.kind === "entry") {
    const open = calendar.applications.acceptFrom.getTime();
    return now >= open && source.createdAt >= open;
  }
  const open = calendar.voting.start.getTime();
  return now >= open && source.createdAt >= open;
}

export function toHeroBubbles(
  sources: HeroBubbleSource[],
  now: Date,
  calendar: FestivalCalendar = festivalCalendar,
  options: { appNames?: string[]; rand?: () => number } = {},
): { bubbles: HeroBubble[] } {
  const time = now.getTime();
  const seen = new Set<string>();
  const bubbles: HeroBubble[] = [];
  const appNames = registeredAppNames(sources, options.appNames);
  const rand = options.rand ?? Math.random;
  for (const source of sources) {
    if (source.kind === "comment") continue;
    if (!periodOpened(source, time, calendar)) continue;
    const id = `${source.kind}-${source.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (source.kind === "vote") {
      const appName = pickRandomAppName(appNames, rand);
      if (!appName) continue;
      bubbles.push({ id, text: heroActionText({ ...source, appName }), createdAt: source.createdAt });
      continue;
    }
    bubbles.push({ id, text: heroActionText(source), createdAt: source.createdAt });
  }
  bubbles.sort((a, b) => b.createdAt - a.createdAt);
  return { bubbles };
}
