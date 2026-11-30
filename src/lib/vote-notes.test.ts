import { describe, expect, it } from "vitest";
import { voteNotesCsv } from "./vote-notes";

describe("voteNotesCsv", () => {
  it("writes one row per comment with app, author, and comment", () => {
    const csv = voteNotesCsv([
      { entryId: "a", entryName: "朝ごはん当番", author: "ゆい", voter: "みお", comment: "公平なくじ。" },
      { entryId: "a", entryName: "朝ごはん当番", author: "ゆい", voter: "れん", comment: "記録が残る。" },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("アプリ,作成者,ひとこと");
    expect(csv).toContain('"朝ごはん当番","ゆい","公平なくじ。"');
    expect(csv).toContain('"朝ごはん当番","ゆい","記録が残る。"');
  });
});
