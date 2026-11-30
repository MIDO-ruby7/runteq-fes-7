const PRIVATE_KEYS = [
  "cohort",
  "timesUrl",
  "memberTimes",
  "organizerNote",
  "realName",
  "email",
  "mattermostId",
  "contact",
  "consentedAt",
  "showTimes",
  "publicTimes",
  "iconPath",
  "contact",
  "whyMade",
  "techComposition",
  "craftPoints",
] as const;

/** Drop ops-only contact fields and unpublished apply fields before a public JSON response. */
export function publicEntry<T extends object>(entry: T): Omit<T, (typeof PRIVATE_KEYS)[number]> {
  const copy = { ...entry } as T & Record<string, unknown>;
  for (const key of PRIVATE_KEYS) delete copy[key];
  return copy;
}
