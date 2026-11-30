import { eq } from "drizzle-orm";
import { contactDeletionDue } from "./config";
import type { FestivalDb } from "./db/client";
import { entries, entryContacts } from "./db/schema";
import { clearApprovalPersonalFields } from "./login-approvals";

export type ContactInput = {
  realName: string;
  contact: string;
  cohort: string;
};

export function parseContactFields(raw: {
  realName?: string;
  contact?: string;
  cohort?: string;
  publicConsent?: string;
  contactConsent?: string;
}): { ok: true; value: ContactInput } | { ok: false; error: string } {
  const checked = (value: string | undefined) => value === "1" || value === "on" || value === "true";
  if (!checked(raw.publicConsent)) {
    return { ok: false, error: "公開についての確認にチェックを入れてください。" };
  }
  if (!checked(raw.contactConsent)) {
    return { ok: false, error: "メールアドレスの使い方についての確認にチェックを入れてください。" };
  }
  const realName = (raw.realName ?? "").trim();
  const contact = (raw.contact ?? "").trim();
  const cohort = (raw.cohort ?? "").trim();
  if (realName.length > 40) return { ok: false, error: "お名前は40字までです。" };
  if (!contact) return { ok: false, error: "メールアドレスを書いてください。" };
  if (contact.length > 200) return { ok: false, error: "メールアドレスは200字までです。" };
  if (!isEmailAddress(contact)) return { ok: false, error: "メールアドレスの形を確認してください。" };
  if (cohort.length > 20) return { ok: false, error: "RUNTEQ期は20字までです。" };
  return { ok: true, value: { realName, contact, cohort } };
}

/** New submissions must be an email. Older rows may still hold other contact text. */
export function isEmailAddress(value: string): boolean {
  if (value.includes(" ") || value.includes("\n") || value.includes("\t")) return false;
  const at = value.indexOf("@");
  if (at <= 0 || at !== value.lastIndexOf("@")) return false;
  const domain = value.slice(at + 1);
  if (!domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function saveContact(database: FestivalDb, entryId: string, value: ContactInput, consentedAt: number) {
  await database
    .insert(entryContacts)
    .values({
      entryId,
      realName: value.realName,
      contact: value.contact,
      cohort: value.cohort,
      consentedAt,
    })
    .onConflictDoUpdate({
      target: entryContacts.entryId,
      set: {
        realName: value.realName,
        contact: value.contact,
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
  await clearApprovalPersonalFields(database);
  const rows = await database.select({ entryId: entryContacts.entryId }).from(entryContacts);
  await database.delete(entryContacts);
  return rows.length;
}

export async function listContactsForOps(database: FestivalDb) {
  const rows = await database
    .select({
      entryId: entryContacts.entryId,
      realName: entryContacts.realName,
      contact: entryContacts.contact,
      cohort: entryContacts.cohort,
      consentedAt: entryContacts.consentedAt,
      name: entries.name,
      displayName: entries.displayName,
      devStyle: entries.devStyle,
    })
    .from(entryContacts)
    .innerJoin(entries, eq(entries.id, entryContacts.entryId));
  return rows;
}

export function contactsCsv(rows: Awaited<ReturnType<typeof listContactsForOps>>): string {
  const header = ["作品ID", "アプリ名", "作成者名またはチーム名", "開発スタイル", "お名前", "メールアドレス", "RUNTEQ期", "同意時刻"];
  const lines = rows.map((row) =>
    [row.entryId, row.name, row.displayName, row.devStyle === "team" ? "チーム" : "個人", row.realName, row.contact, row.cohort, new Date(row.consentedAt).toISOString()]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\n")}\n`;
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
