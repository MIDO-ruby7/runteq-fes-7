import { describe, expect, it } from "vitest";
import { parseEntryForm } from "./validators";

function form(extra: Record<string, string> = {}): Record<string, string> {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/asa",
    entryType: "individual",
    category: "ミニアプリ",
    displayName: "ゆい",
    devStyle: "solo",
    appReading: "あさごはんとうばん",
    acknowledged: "1",
    deployed: "1",
    publicConsent: "1",
    contactConsent: "1",
    contact: "yui@example.com",
    ...extra,
  };
}

describe("optional GitHub repository", () => {
  it("accepts a blank repository", () => {
    const parsed = parseEntryForm(form());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.repoUrl).toBeNull();
    expect(parsed.value.repoNone).toBe(true);
    expect(parsed.value.repoPublic).toBe(false);
  });

  it("keeps an https github.com repository and ignores a hidden none flag", () => {
    const parsed = parseEntryForm(form({ repoUrl: "https://github.com/tanaka-yui/asagohan-tob", repoNone: "1" }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.repoUrl).toBe("https://github.com/tanaka-yui/asagohan-tob");
    expect(parsed.value.repoNone).toBe(false);
    expect(parsed.value.repoPublic).toBe(true);
  });

  it("rejects a submission that does not confirm the app is deployed", () => {
    const missing = parseEntryForm(form({ deployed: "" }));
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error).toBe("「アプリはデプロイされていますか？」にチェックを入れてください。");
    const confirmed = parseEntryForm(form());
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) expect(confirmed.value).not.toHaveProperty("deployed");
  });

  it("rejects a repository that is not https://github.com/", () => {
    expect(parseEntryForm(form({ repoUrl: "http://github.com/tanaka-yui/asagohan-tob" })).ok).toBe(false);
    expect(parseEntryForm(form({ repoUrl: "https://gitlab.com/tanaka-yui/asagohan-tob" })).ok).toBe(false);
    expect(parseEntryForm(form({ repoUrl: "https://github.com/tanaka-yui" })).ok).toBe(false);
  });
});
