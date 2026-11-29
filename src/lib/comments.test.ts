import { describe, expect, it } from "vitest";
import { replyParentAllowed, threadComments, type CommentRow } from "./comments";
import { isStamp, stampLabel } from "./stamps";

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
});
