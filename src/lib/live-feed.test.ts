import { describe, expect, it } from "vitest";
import { filterLivePosts, type LiveKind } from "./db/community";

const posts = [
  { id: "1", kind: "vote" as LiveKind },
  { id: "2", kind: "comment" as LiveKind },
  { id: "3", kind: "stamp" as LiveKind },
];

describe("timeline tabs", () => {
  it("keeps every post on すべて and filters the other tabs", () => {
    expect(filterLivePosts(posts, "all")).toHaveLength(3);
    expect(filterLivePosts(posts, "vote").map((post) => post.id)).toEqual(["1"]);
    expect(filterLivePosts(posts, "comment").map((post) => post.id)).toEqual(["2"]);
    expect(filterLivePosts(posts, "stamp").map((post) => post.id)).toEqual(["3"]);
  });
});
