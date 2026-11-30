import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { squareWebp } from "#image-fit";
import { deleteContacts, parseContactFields, saveContact } from "./contacts";
import { requestApproval } from "./login-approvals";
import { parseEntryForm } from "./validators";
import { openDatabase } from "./db/client";
import { migrate } from "./db/migrate";
import { getEntryDetail, listPublicEntries, saveEntry } from "./db/queries";
import { entries, entryContacts, loginApprovals, users } from "./db/schema";
import { publicEntry } from "./public-entry";
import { eq } from "drizzle-orm";

const during = new Date("2026-12-10T12:00:00+09:00");

function form(extra: Record<string, string> = {}): Record<string, string> {
  return {
    name: "朝ごはん当番",
    description: "当番を公平に回します。",
    highlights: "くじで回します。",
    appUrl: "https://example.com/asa",
    entryType: "individual",
    category: "ミニアプリ",
    repoNone: "1",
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

describe("applicant contacts", () => {
  it("requires consent, an email address, and an app-name reading", () => {
    expect(parseContactFields({ publicConsent: "", contactConsent: "1", contact: "yui@example.com" }).ok).toBe(false);
    expect(parseContactFields({ publicConsent: "1", contactConsent: "1" }).ok).toBe(false);
    const missingShape = parseContactFields({ publicConsent: "1", contactConsent: "1", contact: "yui" });
    expect(missingShape.ok).toBe(false);
    if (!missingShape.ok) expect(missingShape.error).toBe("メールアドレスの形を確認してください。");
    const ok = parseContactFields({ publicConsent: "1", contactConsent: "1", contact: "  yui@example.com  " });
    expect(ok.ok && ok.value.contact).toBe("yui@example.com");
    const missing = parseEntryForm(form({ appReading: "" }));
    expect(missing.ok).toBe(false);
  });

  it("keeps real name, email, and cohort out of the public entry payloads", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "424242", role: "user", createdAt: 1 });
    const saved = await saveEntry(opened.db, {
      owner: { id: "owner" },
      now: during,
      raw: form({
        realName: "本名シークレット",
        contact: "leak-me@example.com",
        cohort: "期シークレット",
      }),
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const published = await opened.db.select({ verified: entries.verified }).from(entries).where(eq(entries.id, saved.id));
    expect(published[0]?.verified).toBe(1);
    const listed = await listPublicEntries(opened.db, {});
    const detail = await getEntryDetail(opened.db, saved.id);
    const body = JSON.stringify({
      listed: listed.map((entry) => publicEntry(entry)),
      detail: detail ? publicEntry(detail) : null,
    });
    expect(body).not.toContain("本名シークレット");
    expect(body).not.toContain("leak-me@example.com");
    expect(body).not.toContain("期シークレット");
    expect(listed[0]).not.toHaveProperty("email");
    expect(listed[0]).not.toHaveProperty("contact");
    expect(listed[0]).not.toHaveProperty("realName");
    expect(listed[0]).not.toHaveProperty("mattermostId");
    expect(listed[0]).not.toHaveProperty("cohort");
    expect(detail).not.toHaveProperty("email");
    expect(detail).not.toHaveProperty("contact");
    expect(detail?.cohort).toBe("");
    expect(listed[0]?.displayName).toBe("ゆい");
    const stored = await opened.db.select().from(entryContacts).where(eq(entryContacts.entryId, saved.id));
    expect(stored[0]?.contact).toBe("leak-me@example.com");
    expect(stored[0]?.email).toBe("");
    expect(stored[0]?.mattermostId).toBe("");
    expect(stored[0]?.cohort).toBe("期シークレット");
    const row = (await opened.db.select().from(entries))[0];
    expect(row?.cohort).toBe("");
  });

  it("deletes contact rows after 2027-01-31 and can delete them immediately", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await opened.db.insert(users).values({ id: "owner", githubId: "7", role: "user", createdAt: 1 });
    await opened.db.insert(entries).values({
      id: "app",
      ownerId: "owner",
      name: "作品",
      description: "説明",
      appUrl: "https://example.com/app",
      techStack: "ミニアプリ",
      entryType: "individual",
      acknowledged: 1,
      createdAt: 1,
      updatedAt: 1,
    });
    await saveContact(opened.db, "app", { realName: "名前", contact: "a@b.co", cohort: "1" }, 1);
    expect(await deleteContacts(opened.db, { now: new Date("2027-01-31T23:00:00+09:00") })).toBe(0);
    expect(await opened.db.select().from(entryContacts)).toHaveLength(1);
    expect(await deleteContacts(opened.db, { now: new Date("2027-02-01T00:00:00+09:00") })).toBe(1);
    expect(await opened.db.select().from(entryContacts)).toHaveLength(0);
    await saveContact(opened.db, "app", { realName: "名前", contact: "a@b.co", cohort: "" }, 2);
    expect(await deleteContacts(opened.db, { force: true, now: new Date("2026-12-01T00:00:00+09:00") })).toBe(1);
  });

  it("clears login approval names when contacts are deleted", async () => {
    const opened = await openDatabase(":memory:");
    await migrate(opened.client);
    await requestApproval(opened.db, "4242", { realName: "申請のみどり", cohort: "52" });
    expect(await deleteContacts(opened.db, { now: new Date("2027-01-31T23:00:00+09:00") })).toBe(0);
    let stored = await opened.db.select().from(loginApprovals);
    expect(stored[0]?.realName).toBe("申請のみどり");
    expect(stored[0]?.cohort).toBe("52");
    expect(await deleteContacts(opened.db, { now: new Date("2027-02-01T00:00:00+09:00") })).toBe(0);
    stored = await opened.db.select().from(loginApprovals);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.status).toBe("pending");
    expect(stored[0]?.realName).toBe("");
    expect(stored[0]?.cohort).toBe("");
    await opened.db.update(loginApprovals).set({ realName: "また入れた名前", cohort: "48" });
    expect(await deleteContacts(opened.db, { force: true, now: new Date("2026-12-01T00:00:00+09:00") })).toBe(0);
    stored = await opened.db.select().from(loginApprovals);
    expect(stored[0]?.realName).toBe("");
    expect(stored[0]?.cohort).toBe("");
  });

  it("makes an uploaded icon a 512px WebP square", async () => {
    const png = await sharp({
      create: { width: 800, height: 400, channels: 3, background: { r: 200, g: 40, b: 80 } },
    }).png().toBuffer();
    const webp = await squareWebp(png);
    const meta = await sharp(webp).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
  });
});
