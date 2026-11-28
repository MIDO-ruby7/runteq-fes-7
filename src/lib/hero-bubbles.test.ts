import { describe, expect, it } from "vitest";
import { toHeroBubbles, type HeroBubbleSource } from "./hero-bubbles";

describe("hero bubbles", () => {
  it("omits user identity and comment text from the payload", () => {
    const sources: HeroBubbleSource[] = [
      {
        kind: "vote",
        id: "v1",
        appName: "植物のカルテ",
        createdAt: 1_700_000_000_000,
        name: "山本はる",
        login: "yamamoto-haru",
        avatarUrl: "https://avatars.example/yamamoto.png",
      },
      {
        kind: "comment",
        id: "c1",
        body: "このコメントは出してはいけない",
        appName: "部室の鍵当番",
        name: "鈴木みお",
        login: "suzuki-mio",
        avatarUrl: "https://avatars.example/mio.png",
      },
      {
        kind: "stamp",
        id: "s1",
        stamp: "👍",
        createdAt: 1_700_000_180_000,
        name: "高橋けん",
        login: "takahashi-ken",
        avatarUrl: "https://avatars.example/ken.png",
      },
      {
        kind: "stamp",
        id: "s2",
        stamp: "kusa",
        createdAt: 1_700_000_240_000,
        name: "田中ゆい",
        login: "tanaka-yui",
      },
    ];
    const payload = toHeroBubbles(sources);
    const json = JSON.stringify(payload);
    for (const secret of [
      "山本はる",
      "yamamoto-haru",
      "鈴木みお",
      "suzuki-mio",
      "高橋けん",
      "takahashi-ken",
      "田中ゆい",
      "tanaka-yui",
      "avatars.example",
      "このコメントは出してはいけない",
      "コメント",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(payload).toEqual({
      bubbles: [
        { id: "vote-v1", text: "植物のカルテに投票しました", createdAt: 1_700_000_000_000 },
        { id: "stamp-s1", text: "👍を押しました", createdAt: 1_700_000_180_000 },
        { id: "stamp-s2", text: "草wを押しました", createdAt: 1_700_000_240_000 },
      ],
    });
    for (const bubble of payload.bubbles) {
      expect(Object.keys(bubble).sort()).toEqual(["createdAt", "id", "text"]);
    }
  });
});
