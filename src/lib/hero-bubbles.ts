import { FESTIVAL_STAMPS } from "./stamps";

export type HeroBubble = { id: string; text: string };

export type HeroBubbleSource =
  | {
      kind: "vote";
      id: string;
      appName: string;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    }
  | {
      kind: "stamp";
      id: string;
      stamp: string;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    }
  | {
      kind: "comment";
      id: string;
      body: string;
      appName?: string;
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    };

const slots = [
  { x: "4%", y: "26%" },
  { x: "62%", y: "30%" },
  { x: "28%", y: "58%" },
  { x: "66%", y: "60%" },
  { x: "6%", y: "52%" },
  { x: "40%", y: "18%" },
];

export function heroActionText(source: Exclude<HeroBubbleSource, { kind: "comment" }>): string {
  if (source.kind === "vote") return `${source.appName}に投票しました`;
  if (source.stamp === "kusa") return "草wを押しました";
  const custom = FESTIVAL_STAMPS.find((stamp) => stamp.id === source.stamp);
  if (custom) return `${custom.label}を押しました`;
  return `${source.stamp}を押しました`;
}

export function toHeroBubbles(sources: HeroBubbleSource[]): { bubbles: HeroBubble[] } {
  const bubbles = sources.flatMap((source) => {
    if (source.kind === "comment") return [];
    return [{ id: `${source.kind}-${source.id}`, text: heroActionText(source) }];
  });
  return { bubbles };
}

export function placeHeroBubbles(bubbles: HeroBubble[]) {
  const ranked = [...bubbles].sort((a, b) => hash(a.id) - hash(b.id));
  return ranked.slice(0, slots.length).map((bubble, index) => ({
    ...bubble,
    x: slots[index]?.x ?? "10%",
    y: slots[index]?.y ?? "20%",
    delay: `${index * 2.4}s`,
  }));
}

function hash(value: string) {
  let total = 0;
  for (const char of value) total = (total * 33 + char.charCodeAt(0)) >>> 0;
  return total;
}
