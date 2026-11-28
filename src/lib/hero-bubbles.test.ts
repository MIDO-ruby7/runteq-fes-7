import { describe, expect, it } from "vitest";
import { festivalCalendar } from "./phase";
import { toHeroBubbles, type HeroBubbleSource } from "./hero-bubbles";

const at = (iso: string) => Date.parse(iso);

const sources: HeroBubbleSource[] = [
  {
    kind: "entry",
    id: "e1",
    appName: "植物のカルテ",
    createdAt: at("2026-12-03T09:30:00+09:00"),
    name: "田中ゆい",
    login: "tanaka-yui",
    avatarUrl: "https://avatars.example/tanaka.png",
  },
  {
    kind: "vote",
    id: "v1",
    appName: "植物のカルテ",
    createdAt: at("2026-12-30T12:00:00+09:00"),
    name: "山本はる",
    login: "yamamoto-haru",
    avatarUrl: "https://avatars.example/yamamoto.png",
  },
  {
    kind: "stamp",
    id: "s1",
    stamp: "kusa",
    createdAt: at("2026-12-30T13:00:00+09:00"),
    name: "鈴木みお",
    login: "suzuki-mio",
  },
  {
    kind: "vote",
    id: "early",
    appName: "朝ごはん",
    createdAt: at("2026-11-28T10:00:00+09:00"),
    name: "開発用",
    login: "dev-user",
  },
  {
    kind: "comment",
    id: "c1",
    body: "このコメントは出してはいけない",
    appName: "部室の鍵当番",
    createdAt: at("2026-12-30T13:10:00+09:00"),
    name: "高橋けん",
    login: "takahashi-ken",
  },
];

describe("hero bubbles", () => {
  it("uses real submission, vote and stamp times, and hides names and comments", () => {
    const before = new Date("2026-11-20T12:00:00+09:00");
    const applying = new Date("2026-12-10T15:00:00+09:00");
    const voting = new Date("2026-12-30T15:00:00+09:00");

    expect(toHeroBubbles(sources, before, festivalCalendar).bubbles).toEqual([]);

    expect(toHeroBubbles(sources, applying, festivalCalendar).bubbles).toEqual([
      {
        id: "entry-e1",
        text: "「植物のカルテ」が応募されました",
        createdAt: at("2026-12-03T09:30:00+09:00"),
      },
    ]);

    const duringVote = toHeroBubbles(sources, voting, festivalCalendar);
    const json = JSON.stringify(duringVote);
    for (const secret of [
      "田中ゆい",
      "tanaka-yui",
      "山本はる",
      "yamamoto-haru",
      "鈴木みお",
      "suzuki-mio",
      "高橋けん",
      "takahashi-ken",
      "avatars.example",
      "このコメントは出してはいけない",
      "コメント",
      "朝ごはん",
      "開発用",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(duringVote.bubbles.map((bubble) => bubble.text)).toEqual([
      "草wを押しました",
      "植物のカルテに投票しました",
      "「植物のカルテ」が応募されました",
    ]);
    for (const bubble of duringVote.bubbles) {
      expect(bubble.text).not.toMatch(/たった今|分前|時間前|日前/);
    }
    expect(new Set(duringVote.bubbles.map((bubble) => bubble.id)).size).toBe(duringVote.bubbles.length);
  });
});
