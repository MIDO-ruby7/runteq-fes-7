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
  explainerVideo: "explainer_video",
  explainerPoster: "explainer_poster",
  explainerAbout: "explainer_about",
  explainerYoutube: "explainer_youtube",
  votingOpen: "voting_open",
} as const;

/** Shown under 「RUNTEQ祭とは？」 until ops saves a replacement. Drawn from the explainer narration and the hero copy. */
export const DEFAULT_EXPLAINER_ABOUT = [
  "バトランが甲子園なら、RUNTEQ祭は文化祭です。RUNTEQ生の有志が開くイベントで、在校生も卒業生も一緒に参加できます。",
  "作る人はアプリを応募し、触る人はアプリを触って投票します。アプリを出さなくても、触って投票するだけで参加できます。",
  "応募するにはデプロイ済みであることが必要です。言語もフレームワークも自由で、AIもチーム開発も使えます。過去のRUNTEQ祭やバトランに出したアプリも、手を加えてあれば応募できます。",
].join("\n\n");

/**
 * Turn an ops value into something the page can put in src.
 * https URL, a site path, or an R2 object key. Anything else is rejected.
 */
export function mediaSrc(value: string | undefined | null): string | null {
  const raw = (value ?? "").trim();
  if (!raw || raw.length > 500) return null;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      return url.toString();
    } catch {
      return null;
    }
  }
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("..")) return raw;
  if (/^[A-Za-z0-9][A-Za-z0-9/_.-]*$/.test(raw) && !raw.includes("..")) return `/api/media/${raw}`;
  return null;
}

export function explainerAbout(stored: string | undefined): string {
  const text = (stored ?? "").trim();
  return text || DEFAULT_EXPLAINER_ABOUT;
}

export async function loadExplainer(database: FestivalDb): Promise<{ video: string; poster: string; about: string; youtube: string }> {
  const map = await readAll(database);
  return {
    video: map.get(settingKeys.explainerVideo) ?? "",
    poster: map.get(settingKeys.explainerPoster) ?? "",
    about: explainerAbout(map.get(settingKeys.explainerAbout)),
    youtube: map.get(settingKeys.explainerYoutube) ?? "",
  };
}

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
      acceptFrom: festivalCalendar.applications.acceptFrom,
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

/** Unset, empty, or anything other than 1/true means voting stays closed. */
export function votingSwitchOn(value: string | undefined | null): boolean {
  const raw = (value ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true";
}

export async function loadVotingOpen(database: FestivalDb): Promise<boolean> {
  const map = await readAll(database);
  return votingSwitchOn(map.get(settingKeys.votingOpen));
}

export async function setVotingOpen(database: FestivalDb, open: boolean): Promise<void> {
  await saveSettings(database, { [settingKeys.votingOpen]: open ? "1" : "0" });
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
