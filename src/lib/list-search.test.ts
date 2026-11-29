import { describe, expect, it } from "vitest";
import { entryMatchesQuery, matchesOwnReactions } from "./list-search";
import { HEART_STAMP } from "./stamps";

const entry = {
  name: "朝ごはん当番",
  appReading: "あさごはんとうばん",
  nameReading: "ゆい",
  description: "シェアハウスの朝ごはん",
  highlights: "くじで回します。",
  displayName: "田中ゆい",
};

describe("list keyword search", () => {
  it("matches name, reading, copy, description, and author without caring about case or kana", () => {
    expect(entryMatchesQuery(entry, "アサゴハン")).toBe(true);
    expect(entryMatchesQuery(entry, "YU")).toBe(false);
    expect(entryMatchesQuery(entry, "ゆい")).toBe(true);
    expect(entryMatchesQuery(entry, "シェアハウス")).toBe(true);
    expect(entryMatchesQuery(entry, "くじ")).toBe(true);
    expect(entryMatchesQuery(entry, "田中")).toBe(true);
    expect(entryMatchesQuery(entry, "  ")).toBe(true);
  });
});

describe("own reaction filters", () => {
  it("keeps an entry only when every selected reaction is the viewer's", () => {
    const mine = [HEART_STAMP, "kusa"];
    expect(matchesOwnReactions(mine, { like: true, stamped: false, stamp: "" })).toBe(true);
    expect(matchesOwnReactions(mine, { like: true, stamped: true, stamp: "kusa" })).toBe(true);
    expect(matchesOwnReactions(mine, { like: false, stamped: true, stamp: "sugoi" })).toBe(false);
    expect(matchesOwnReactions([], { like: true, stamped: false, stamp: "" })).toBe(false);
    expect(matchesOwnReactions([HEART_STAMP], { like: false, stamped: true, stamp: "" })).toBe(false);
  });
});
