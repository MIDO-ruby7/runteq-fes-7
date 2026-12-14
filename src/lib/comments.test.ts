import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { replyParentAllowed, threadComments, type CommentRow } from "./comments";
import { FESTIVAL_STAMPS, isStamp, stampLabel } from "./stamps";

const row = (id: string, parentId: string | null, createdAt: number): CommentRow => ({
  id,
  parentId,
  body: id,
  createdAt,
  name: "名",
  login: "login",
  author: false,
  stamps: [],
  hearts: 0,
  mine: [],
});

describe("comment threads", () => {
  it("keeps one level and drops a reply whose parent is missing", () => {
    const threads = threadComments([
      row("top", null, 2),
      row("old", null, 1),
      row("reply", "top", 3),
      row("deeper", "reply", 4),
      row("orphan", "gone", 5),
    ]);
    expect(threads.map((item) => item.id)).toEqual(["top", "old"]);
    expect(threads[0].replies.map((item) => item.id)).toEqual(["reply"]);
  });

  it("allows a reply only to a visible top-level comment on the same app", () => {
    expect(replyParentAllowed({ id: "c", entryId: "app", parentId: null, hidden: 0 }, "app")).toBe("ok");
    expect(replyParentAllowed({ id: "c", entryId: "app", parentId: "parent", hidden: 0 }, "app")).toBe("too-deep");
    expect(replyParentAllowed({ id: "c", entryId: "app", parentId: null, hidden: 1 }, "app")).toBe("hidden");
    expect(replyParentAllowed(null, "app")).toBe("missing");
  });
});

describe("festival stamps", () => {
  it("maps the old 草w id onto 草 and keeps the new image stamps", () => {
    expect(stampLabel("kusa")).toBe("草");
    expect(isStamp("草w")).toBe(false);
    expect(isStamp("kusa")).toBe(true);
    expect(isStamp("lgtm")).toBe(true);
    expect(isStamp("wakari")).toBe(true);
    expect(stampLabel("be-open")).toBe("Be Open");
    expect(isStamp("tensai")).toBe(false);
    expect(stampLabel("tensai-arawaru")).toBe("天才現る");
    expect(isStamp("gorilla")).toBe(true);
    expect(stampLabel("party-parrot")).toBe("パーティーパロット");
    expect(stampLabel("sake")).toBe("酒");
    expect(stampLabel("bijuyoi")).toBe("ビジュ良");
    expect(isStamp("bijuyoi")).toBe(true);
  });

  it("keeps the original 22 stamps and adds the Mattermost set with safe paths", () => {
    expect(FESTIVAL_STAMPS.slice(0, 22).map((stamp) => stamp.id)).toEqual([
      "sai",
      "thanks",
      "sugoi",
      "use",
      "wakari",
      "kusa",
      "tensai-arawaru",
      "be-open",
      "nice-active",
      "give-first",
      "geek-out",
      "take-ownership",
      "lgtm",
      "move-fast",
      "gorilla",
      "sense-oni",
      "odoroki-neko",
      "paisen",
      "kami",
      "party-parrot",
      "sake",
      "bijuyoi",
    ]);
    expect(FESTIVAL_STAMPS).toHaveLength(100);
    expect(FESTIVAL_STAMPS[75]?.id).toBe("zosu");
    expect(FESTIVAL_STAMPS.slice(76).map((stamp) => stamp.id)).toEqual([
      "62_ki_0",
      "anatanihabagudagawatasinihasiyou",
      "benkyou_ni_naru",
      "catjam",
      "cool_dog",
      "eigaka",
      "givenesan",
      "hanashikikoka",
      "hmm_parrot",
      "hyakkokueru",
      "jimu",
      "kotoyoro",
      "mild_panic",
      "minnnaatumare",
      "nakamagairuyo",
      "nishinaridane",
      "numa_2",
      "oshitemairu",
      "otumattyo",
      "pien",
      "raiyoro",
      "sankou",
      "semarikuru_runtekun",
      "soukin",
    ]);
    expect(stampLabel("catjam")).toBe("catjam");
    expect(isStamp("catjam")).toBe(true);
    expect(stampLabel("62_ki_0")).toBe("62_ki_0");
    const usagi = FESTIVAL_STAMPS.find((stamp) => stamp.label === "usagi_iyaaaaaaaah+haa-");
    expect(usagi?.id).toBe("usagi_iyaaaaaaaah_plus_haa-");
    expect(usagi?.src).toBe("/stamps/usagi_iyaaaaaaaah_plus_haa-.png");
    expect(isStamp("usagi_iyaaaaaaaah_plus_haa-")).toBe(true);
    expect(isStamp("usagi_iyaaaaaaaah+haa-")).toBe(false);
    expect(stampLabel("kansha")).toBe("kansha");
    expect(isStamp("kansha")).toBe(true);
    for (const stamp of FESTIVAL_STAMPS) {
      const name = stamp.src.slice("/stamps/".length);
      expect(name).toMatch(/^[\w.-]+$/);
      const bytes = readFileSync(new URL(`../../public/stamps/${name}`, import.meta.url));
      if (name.endsWith(".gif")) expect(bytes.subarray(0, 4).toString("ascii")).toBe("GIF8");
      if (name.endsWith(".png")) expect(bytes.subarray(0, 4).toString("hex")).toBe("89504e47");
    }
  });
});
