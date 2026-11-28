import { eq } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { settings } from "./db/schema";
import { festivalCalendar, type FestivalCalendar } from "./phase";

export const settingKeys = {
  applicationsStart: "applications_start",
  applicationsEnd: "applications_end",
  votingStart: "voting_start",
  votingEnd: "voting_end",
  eventStart: "event_start",
  eventEnd: "event_end",
  mattermostUrl: "mattermost_url",
  contactUrl: "contact_url",
} as const;

export type SiteLinks = { mattermostUrl: string; contactUrl: string };

async function readAll(database: FestivalDb): Promise<Map<string, string>> {
  const rows = await database.select().from(settings);
  return new Map(rows.map((row) => [row.key, row.value]));
}

function instant(map: Map<string, string>, key: string, fallback: Date): Date {
  const raw = map.get(key);
  if (!raw) return fallback;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

export async function loadCalendar(database: FestivalDb): Promise<FestivalCalendar> {
  const map = await readAll(database);
  return {
    timeZone: "Asia/Tokyo",
    applications: {
      start: instant(map, settingKeys.applicationsStart, festivalCalendar.applications.start),
      endExclusive: instant(map, settingKeys.applicationsEnd, festivalCalendar.applications.endExclusive),
    },
    voting: {
      start: instant(map, settingKeys.votingStart, festivalCalendar.voting.start),
      endExclusive: instant(map, settingKeys.votingEnd, festivalCalendar.voting.endExclusive),
    },
    event: {
      start: instant(map, settingKeys.eventStart, festivalCalendar.event.start),
      endExclusive: instant(map, settingKeys.eventEnd, festivalCalendar.event.endExclusive),
    },
  };
}

export async function loadLinks(database: FestivalDb): Promise<SiteLinks> {
  const map = await readAll(database);
  return {
    mattermostUrl: map.get(settingKeys.mattermostUrl) ?? "",
    contactUrl: map.get(settingKeys.contactUrl) ?? "",
  };
}

export async function saveSettings(database: FestivalDb, values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) {
    await database
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
}

export function parseTokyoInput(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withZone = /[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed) ? trimmed : `${trimmed}+09:00`;
  const date = new Date(withZone);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toTokyoInput(date: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return parts.replace(" ", "T");
}
