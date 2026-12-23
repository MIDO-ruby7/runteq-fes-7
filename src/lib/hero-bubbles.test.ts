import { describe, expect, it } from "vitest";
import { festivalCalendar } from "./phase";
import { pickRandomAppName, placeHeroBubbles, toHeroBubbles, type HeroBubbleSource } from "./hero-bubbles";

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
      "草を押しました",
      "植物のカルテに投票しました",
      "「植物のカルテ」が応募されました",
    ]);
    for (const bubble of duringVote.bubbles) {
      expect(bubble.text).not.toMatch(/たった今|分前|時間前|日前/);
    }
    expect(new Set(duringVote.bubbles.map((bubble) => bubble.id)).size).toBe(duringVote.bubbles.length);
  });

  it("puts a random registered app name on vote bubbles instead of the voted app", () => {
    const voting = new Date("2026-12-30T15:00:00+09:00");
    const mixed: HeroBubbleSource[] = [
      {
        kind: "entry",
        id: "e-a",
        appName: "植物のカルテ",
        createdAt: at("2026-12-03T09:30:00+09:00"),
      },
      {
        kind: "entry",
        id: "e-b",
        appName: "部室の鍵当番",
        createdAt: at("2026-12-04T09:30:00+09:00"),
      },
      {
        kind: "vote",
        id: "v-real",
        appName: "植物のカルテ",
        createdAt: at("2026-12-30T12:00:00+09:00"),
      },
    ];
    const picked = toHeroBubbles(mixed, voting, festivalCalendar, {
      appNames: ["植物のカルテ", "部室の鍵当番"],
      rand: () => 0.9,
    });
    expect(picked.bubbles.map((bubble) => bubble.text)).toContain("部室の鍵当番に投票しました");
    expect(picked.bubbles.map((bubble) => bubble.text)).not.toContain("植物のカルテに投票しました");
    expect(pickRandomAppName([], () => 0)).toBeNull();
    expect(toHeroBubbles(
      [{ kind: "vote", id: "solo", appName: "秘密の作品", createdAt: at("2026-12-30T12:00:00+09:00") }],
      voting,
      festivalCalendar,
      { appNames: [], rand: () => 0 },
    ).bubbles).toEqual([]);
  });

  it("staggers each bubble so they do not start together", () => {
    let seed = 3;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const placed = placeHeroBubbles(
      [
        { id: "a", text: "ひとつ" },
        { id: "b", text: "ふたつ" },
        { id: "c", text: "みっつ" },
        { id: "d", text: "よっつ" },
      ],
      rand,
    );
    expect(placed[0].delay).toBeGreaterThanOrEqual(0.45);
    for (let index = 1; index < placed.length; index += 1) {
      expect(placed[index].delay - placed[index - 1].delay).toBeGreaterThanOrEqual(0.8);
    }
    expect(new Set(placed.map((bubble) => bubble.delay)).size).toBe(placed.length);
  });
});
