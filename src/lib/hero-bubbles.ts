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
  if (source.stamp === "kusa") return "草wを押しました";
  const custom = FESTIVAL_STAMPS.find((stamp) => stamp.id === source.stamp);
  if (custom) return `${custom.label}を押しました`;
  return `${source.stamp}を押しました`;
}

function periodOpened(source: Exclude<HeroBubbleSource, { kind: "comment" }>, now: number, calendar: FestivalCalendar) {
  if (source.createdAt > now) return false;
  if (source.kind === "entry") {
    const open = calendar.applications.start.getTime();
    return now >= open && source.createdAt >= open;
  }
  const open = calendar.voting.start.getTime();
  return now >= open && source.createdAt >= open;
}

export function toHeroBubbles(
  sources: HeroBubbleSource[],
  now: Date,
  calendar: FestivalCalendar = festivalCalendar,
): { bubbles: HeroBubble[] } {
  const time = now.getTime();
  const seen = new Set<string>();
  const bubbles: HeroBubble[] = [];
  for (const source of sources) {
    if (source.kind === "comment") continue;
    if (!periodOpened(source, time, calendar)) continue;
    const id = `${source.kind}-${source.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    bubbles.push({ id, text: heroActionText(source), createdAt: source.createdAt });
  }
  bubbles.sort((a, b) => b.createdAt - a.createdAt);
  return { bubbles };
}
