import { HEART_STAMP } from "./stamps";

/** Lowercase, width-fold, and treat hiragana and katakana as the same. */
export function foldSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("ja")
    .replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

export type SearchableEntry = {
  name: string;
  appReading: string;
  nameReading: string;
  description: string;
  highlights: string;
  displayName: string;
};

export function entryMatchesQuery(entry: SearchableEntry, raw: string): boolean {
  const needle = foldSearch(raw.trim());
  if (!needle) return true;
  const haystack = [entry.name, entry.appReading, entry.nameReading, entry.description, entry.highlights, entry.displayName]
    .map((part) => foldSearch(part))
    .join("\n");
  return haystack.includes(needle);
}

/** `stamp=kusa` and `stamp=kusa,sugoi` both parse. Empty pieces are dropped. */
export function parseStampParam(raw: string): string[] {
  return [...new Set(raw.split(",").map((part) => part.trim()).filter(Boolean))];
}

export function matchesOwnReactions(mine: string[], filters: { like: boolean; stamped: boolean; stamps: string[] }): boolean {
  if (filters.like && !mine.includes(HEART_STAMP)) return false;
  if (filters.stamped && !mine.some((stamp) => stamp !== HEART_STAMP)) return false;
  if (filters.stamps.length > 0 && !filters.stamps.some((stamp) => mine.includes(stamp))) return false;
  return true;
}
