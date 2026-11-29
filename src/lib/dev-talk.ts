import { eq } from "drizzle-orm";
import type { FestivalDb } from "./db/client";
import { comments, reactions } from "./db/schema";
import { shouldSeedOnEmpty } from "./config";

export async function ensureDevTalk(database: FestivalDb): Promise<void> {
  if (!shouldSeedOnEmpty()) return;
  const existing = await database.select({ id: comments.id }).from(comments).where(eq(comments.id, "cmt_asa_love")).limit(1);
  if (existing.length > 0) return;
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  await database.insert(comments).values([
    {
      id: "cmt_asa_love",
      entryId: "entry_asagohan",
      userId: "user_suzuki",
      parentId: null,
      body: "ここが好き。くじが公平で、朝の「また同じ人」がなくなりそうです。",
      hidden: 0,
      createdAt: now - 3 * hour,
    },
    {
      id: "cmt_asa_love_r",
      entryId: "entry_asagohan",
      userId: "user_tanaka",
      parentId: "cmt_asa_love",
      body: "作者です。履歴から、直近の当番も見られるようにしました。",
      hidden: 0,
      createdAt: now - 2 * hour,
    },
    {
      id: "cmt_asa_love_r2",
      entryId: "entry_asagohan",
      userId: "user_yamamoto",
      parentId: "cmt_asa_love",
      body: "使ってみた。紙の当番表より早く決まります。",
      hidden: 0,
      createdAt: now - hour,
    },
    {
      id: "cmt_asa_cheer",
      entryId: "entry_asagohan",
      userId: "user_ito",
      parentId: null,
      body: "応援しています。シェアハウスの冷蔵庫の横に置きたいです。",
      hidden: 0,
      createdAt: now - 20 * 60 * 1000,
    },
  ]);
  await database.insert(reactions).values([
    { id: "rx_asa_kusa_1", userId: "user_suzuki", targetType: "entry", targetId: "entry_asagohan", stamp: "kusa", createdAt: now },
    { id: "rx_asa_kusa_2", userId: "user_yamamoto", targetType: "entry", targetId: "entry_asagohan", stamp: "kusa", createdAt: now },
    { id: "rx_asa_lgtm", userId: "user_takahashi", targetType: "entry", targetId: "entry_asagohan", stamp: "lgtm", createdAt: now },
    { id: "rx_asa_open", userId: "user_sato", targetType: "entry", targetId: "entry_asagohan", stamp: "be-open", createdAt: now },
    { id: "rx_asa_give", userId: "user_nakamura", targetType: "entry", targetId: "entry_asagohan", stamp: "give-first", createdAt: now },
    { id: "rx_asa_like", userId: "user_ito", targetType: "entry", targetId: "entry_asagohan", stamp: "❤️", createdAt: now },
    { id: "rx_asa_like_2", userId: "user_suzuki", targetType: "entry", targetId: "entry_asagohan", stamp: "❤️", createdAt: now },
    { id: "rx_recipe_kusa", userId: "user_suzuki", targetType: "entry", targetId: "entry_recipe", stamp: "kusa", createdAt: now },
    { id: "rx_recipe_sugoi", userId: "user_yamamoto", targetType: "entry", targetId: "entry_recipe", stamp: "sugoi", createdAt: now },
    { id: "rx_recipe_like", userId: "user_sato", targetType: "entry", targetId: "entry_recipe", stamp: "❤️", createdAt: now },
    { id: "rx_recipe_like_2", userId: "user_takahashi", targetType: "entry", targetId: "entry_recipe", stamp: "❤️", createdAt: now },
    { id: "rx_walk_use", userId: "user_ito", targetType: "entry", targetId: "entry_walk", stamp: "use", createdAt: now },
    { id: "rx_walk_like", userId: "user_nakamura", targetType: "entry", targetId: "entry_walk", stamp: "❤️", createdAt: now },
    { id: "rx_reg_lgtm", userId: "user_sato", targetType: "entry", targetId: "entry_register", stamp: "lgtm", createdAt: now },
    { id: "rx_reg_like", userId: "user_watanabe", targetType: "entry", targetId: "entry_register", stamp: "❤️", createdAt: now },
    { id: "rx_cmt_wakari", userId: "user_yamamoto", targetType: "comment", targetId: "cmt_asa_love", stamp: "wakari", createdAt: now },
    { id: "rx_cmt_nice", userId: "user_sato", targetType: "comment", targetId: "cmt_asa_love", stamp: "nice-active", createdAt: now },
    { id: "rx_cmt_heart", userId: "user_ito", targetType: "comment", targetId: "cmt_asa_love", stamp: "❤️", createdAt: now },
    { id: "rx_cmt_heart_2", userId: "user_takahashi", targetType: "comment", targetId: "cmt_asa_love", stamp: "❤️", createdAt: now },
  ]);
}
