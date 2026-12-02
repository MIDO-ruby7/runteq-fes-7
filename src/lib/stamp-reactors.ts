import { and, asc, eq } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { reactions, users } from "./db/schema";
import { loginFor, NEUTRAL_LABEL, userLabel } from "./github-identity";

export const STAMP_REACTOR_NAME_CAP = 10;

export type StampReactorList = {
  stamp: string;
  names: string[];
  more: number;
};

/** Public label already used on comments. Skip the generic fallback so we do not invent a name. */
export function publicReactorName(nickname: string | null | undefined, login: string | null | undefined): string | null {
  const label = userLabel(nickname, login);
  return label === NEUTRAL_LABEL ? null : label;
}

export function formatStampReactors(names: string[], more: number): string {
  if (names.length === 0) return more > 0 ? `${more}人` : "";
  if (more <= 0) return names.join("、");
  return `${names.join("、")}、ほか${more}人`;
}

export function adjustStampReactors(
  lists: StampReactorList[],
  stamp: string,
  name: string | null,
  added: boolean,
): StampReactorList[] {
  const current = lists.find((item) => item.stamp === stamp) ?? { stamp, names: [], more: 0 };
  const others = lists.filter((item) => item.stamp !== stamp);
  if (added) {
    if (name && current.names.length < STAMP_REACTOR_NAME_CAP && !current.names.includes(name)) {
      current.names = [...current.names, name];
    } else {
      current.more += 1;
    }
  } else if (name && current.names.includes(name)) {
    current.names = current.names.filter((item) => item !== name);
  } else {
    current.more = Math.max(0, current.more - 1);
  }
  if (current.names.length === 0 && current.more === 0) return others;
  return [...others, current];
}

export async function listStampReactors(
  database: FestivalDb,
  targetType: "entry" | "comment",
  targetId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<StampReactorList[]> {
  const rows = await database
    .select({
      stamp: reactions.stamp,
      nickname: users.nickname,
      githubId: users.githubId,
      createdAt: reactions.createdAt,
    })
    .from(reactions)
    .innerJoin(users, eq(reactions.userId, users.id))
    .where(and(eq(reactions.targetType, targetType), eq(reactions.targetId, targetId)))
    .orderBy(asc(reactions.createdAt), asc(users.id));

  const logins = new Map<string, string | null>();
  async function loginOf(githubId: string, nickname: string | null): Promise<string | null> {
    if (nickname?.trim()) return null;
    if (logins.has(githubId)) return logins.get(githubId) ?? null;
    const login = await loginFor(githubId, fetchImpl);
    logins.set(githubId, login);
    return login;
  }

  const grouped = new Map<string, StampReactorList>();
  for (const row of rows) {
    const current = grouped.get(row.stamp) ?? { stamp: row.stamp, names: [], more: 0 };
    const name = publicReactorName(row.nickname, await loginOf(row.githubId, row.nickname));
    if (name && current.names.length < STAMP_REACTOR_NAME_CAP) current.names.push(name);
    else current.more += 1;
    grouped.set(row.stamp, current);
  }
  return [...grouped.values()];
}
