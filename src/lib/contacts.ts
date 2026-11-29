import { eq } from "drizzle-orm";
import { contactDeletionDue } from "./config";
import type { FestivalDb } from "./db/client";
import { entries, entryContacts } from "./db/schema";

export type ContactInput = {
  realName: string;
  email: string;
  mattermostId: string;
  cohort: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MATTERMOST = /^[a-z0-9][a-z0-9._-]{1,39}$/i;

export function parseContactFields(raw: {
  realName?: string;
  email?: string;
  mattermostId?: string;
  cohort?: string;
  publicConsent?: string;
  contactConsent?: string;
}): { ok: true; value: ContactInput } | { ok: false; error: string } {
  const checked = (value: string | undefined) => value === "1" || value === "on" || value === "true";
  if (!checked(raw.publicConsent)) {
    return { ok: false, error: "公開についての確認にチェックを入れてください。" };
  }
  if (!checked(raw.contactConsent)) {
    return { ok: false, error: "連絡先の使い方についての確認にチェックを入れてください。" };
  }
  const realName = (raw.realName ?? "").trim();
  const email = (raw.email ?? "").trim();
  const mattermostId = (raw.mattermostId ?? "").trim().replace(/^@/, "");
  const cohort = (raw.cohort ?? "").trim();
  if (realName.length > 40) return { ok: false, error: "お名前は40字までです。" };
  if (email && (email.length > 200 || !EMAIL.test(email))) return { ok: false, error: "メールアドレスの形を確認してください。" };
  if (mattermostId && !MATTERMOST.test(mattermostId)) return { ok: false, error: "Mattermost IDは英数字と . _ - で書いてください。" };
  if (!email && !mattermostId) return { ok: false, error: "メールアドレスか Mattermost IDのどちらかを書いてください。" };
  if (cohort.length > 20) return { ok: false, error: "RUNTEQ期は20字までです。" };
  return { ok: true, value: { realName, email, mattermostId, cohort } };
}

export async function saveContact(database: FestivalDb, entryId: string, value: ContactInput, consentedAt: number) {
  await database
    .insert(entryContacts)
    .values({
      entryId,
      realName: value.realName,
      email: value.email,
      mattermostId: value.mattermostId,
      cohort: value.cohort,
      consentedAt,
    })
    .onConflictDoUpdate({
      target: entryContacts.entryId,
      set: {
        realName: value.realName,
        email: value.email,
        mattermostId: value.mattermostId,
        cohort: value.cohort,
        consentedAt,
      },
    });
}

export async function loadContact(database: FestivalDb, entryId: string) {
  const rows = await database.select().from(entryContacts).where(eq(entryContacts.entryId, entryId)).limit(1);
  return rows[0] ?? null;
}

export async function deleteContactsForEntries(database: FestivalDb, entryIds: string[]) {
  for (const entryId of entryIds) {
    await database.delete(entryContacts).where(eq(entryContacts.entryId, entryId));
  }
}

/** Cron deletes only after the retention date. The ops button passes force. */
export async function deleteContacts(
  database: FestivalDb,
  input: { now?: Date; force?: boolean } = {},
): Promise<number> {
  if (!input.force && !contactDeletionDue(input.now ?? new Date())) return 0;
  const rows = await database.select({ entryId: entryContacts.entryId }).from(entryContacts);
  await database.delete(entryContacts);
  return rows.length;
}

export async function listContactsForOps(database: FestivalDb) {
  const rows = await database
    .select({
      entryId: entryContacts.entryId,
      realName: entryContacts.realName,
      email: entryContacts.email,
      mattermostId: entryContacts.mattermostId,
      cohort: entryContacts.cohort,
      consentedAt: entryContacts.consentedAt,
      name: entries.name,
      displayName: entries.displayName,
    })
    .from(entryContacts)
    .innerJoin(entries, eq(entries.id, entryContacts.entryId));
  return rows;
}

export function contactsCsv(rows: Awaited<ReturnType<typeof listContactsForOps>>): string {
  const header = ["作品ID", "アプリ名", "表示名", "お名前", "メール", "Mattermost ID", "RUNTEQ期", "同意時刻"];
  const lines = rows.map((row) =>
    [row.entryId, row.name, row.displayName, row.realName, row.email, row.mattermostId, row.cohort, new Date(row.consentedAt).toISOString()]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\n")}\n`;
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
