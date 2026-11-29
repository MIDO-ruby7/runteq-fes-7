import { and, eq, isNull } from "drizzle-orm";
import { answers, comments, entries, entryContacts, reactions, users, videoJobs, votes } from "./schema";
import type { FestivalDb } from "./client";
import { seedEntries, seedUsers, seedVotes } from "./seed-data";

export async function seedIfEmpty(database: FestivalDb): Promise<boolean> {
  const existing = await database.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return false;

  await database.transaction(async (tx) => {
    const again = await tx.select({ id: users.id }).from(users).limit(1);
    if (again.length > 0) return;
    await tx.insert(users).values([...seedUsers]);
    await tx.update(users).set({ nickname: "みお" }).where(eq(users.id, "user_suzuki"));
    await tx.update(users).set({ nickname: "ゆい" }).where(eq(users.id, "user_tanaka"));
    await tx.update(users).set({ nickname: "はる" }).where(eq(users.id, "user_yamamoto"));
    await tx.update(users).set({ nickname: "めい" }).where(eq(users.id, "user_ito"));
    await tx.update(users).set({ nickname: "なつ" }).where(eq(users.id, "user_fujita"));
    await tx.update(users).set({ nickname: "りん" }).where(eq(users.id, "user_kobayashi"));
    await tx.update(users).set({ nickname: "けん" }).where(eq(users.id, "user_takahashi"));
    await tx.update(users).set({ nickname: "そら" }).where(eq(users.id, "user_nakamura"));
    await tx.insert(entries).values([...seedEntries]);
    const nicknames: Record<string, string> = {
      entry_asagohan: "ゆい",
      entry_piano: "みお",
      entry_register: "けん",
      entry_plant: "そら",
      entry_news: "はる",
      entry_walk: "りん",
      entry_key: "めい",
      entry_recipe: "なつ",
    };
    for (const entry of seedEntries) {
      await tx
        .update(entries)
        .set({
          displayName: nicknames[entry.id] ?? "参加者",
          iconSource: "upload",
          iconPath: entry.imageUrl,
          nameReading: "",
          appReading: "",
        })
        .where(eq(entries.id, entry.id));
    }
    await tx.insert(entryContacts).values({
      entryId: "entry_asagohan",
      realName: "田中ゆい",
      contact: "yui@example.com",
      cohort: "52",
      consentedAt: Date.parse("2026-12-03T09:30:00+09:00"),
    });
    await tx.insert(votes).values([...seedVotes]);
    for (const [id, comment] of Object.entries(seedOshi)) {
      await tx.update(votes).set({ comment }).where(eq(votes.id, id));
    }
  });
  await ensureSeedFaces(database);
  await ensureSeedOshi(database);
  await ensureSeedCovers(database);
  return true;
}

const seedCovers: Record<string, string> = {
  entry_asagohan: "/seed/covers/asagohan.png",
  entry_piano: "/seed/covers/piano.png",
  entry_register: "/seed/covers/register.png",
  entry_plant: "/seed/covers/plant.png",
  entry_news: "/seed/covers/news.png",
  entry_walk: "/seed/covers/walk.png",
  entry_key: "/seed/covers/key.png",
  entry_recipe: "/seed/covers/recipe.png",
};

/** Local sample only. An uploaded cover is left alone. */
export async function ensureSeedCovers(database: FestivalDb): Promise<void> {
  for (const [id, ogImage] of Object.entries(seedCovers)) {
    await database.update(entries).set({ ogImage }).where(and(eq(entries.id, id), isNull(entries.ogImage)));
  }
}

/** Local sample only. A comment someone already saved is left alone. */
const seedOshi: Record<string, string> = {
  vote_20: "駅の位置と、弾いた曲のメモが一緒に残るところ。",
  vote_01: "くじが公平で、朝の当番が偏らなくなりそう。",
};

export async function ensureSeedOshi(database: FestivalDb): Promise<void> {
  for (const [id, comment] of Object.entries(seedOshi)) {
    await database.update(votes).set({ comment }).where(and(eq(votes.id, id), isNull(votes.comment)));
  }
}

const seedFaces: Record<string, string> = {
  user_tanaka: "seed/avatars/tanaka-yui.svg",
  user_sato: "seed/avatars/sato-ren.svg",
  user_suzuki: "seed/avatars/suzuki-mio.svg",
  user_takahashi: "seed/avatars/takahashi-ken.svg",
  user_watanabe: "seed/avatars/watanabe-aoi.svg",
  user_nakamura: "seed/avatars/nakamura-sora.svg",
  user_yamamoto: "seed/avatars/yamamoto-haru.svg",
  user_kobayashi: "seed/avatars/kobayashi-rin.svg",
  user_ito: "seed/avatars/ito-mei.svg",
  user_fujita: "seed/avatars/fujita-natsu.svg",
  user_hayashi: "seed/avatars/hayashi-ren.svg",
  user_admin: "seed/avatars/festival-admin.svg",
};

/** Local sample users only. A saved upload is left alone. */
export async function ensureSeedFaces(database: FestivalDb): Promise<void> {
  for (const [id, iconKey] of Object.entries(seedFaces)) {
    await database.update(users).set({ iconKey }).where(and(eq(users.id, id), isNull(users.iconKey)));
  }
}

export async function resetDatabase(database: FestivalDb): Promise<void> {
  await database.delete(reactions);
  await database.delete(comments);
  await database.delete(answers);
  await database.delete(videoJobs);
  await database.delete(votes);
  await database.delete(entryContacts);
  await database.delete(entries);
  await database.delete(users);
  await seedIfEmpty(database);
}
