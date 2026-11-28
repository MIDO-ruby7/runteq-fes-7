import { FESTIVAL_STAMPS } from "./stamps";

export type HeroBubble = { id: string; text: string; createdAt: number };

export type HeroBubbleSource =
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
      name?: string;
      login?: string;
      avatarUrl?: string | null;
    };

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
    return [{ id: `${source.kind}-${source.id}`, text: heroActionText(source), createdAt: source.createdAt }];
  });
  return { bubbles };
}
