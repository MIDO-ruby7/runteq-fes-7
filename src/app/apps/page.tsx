import type { Metadata } from "next";
import { Suspense } from "react";
import { AppCard, CardsSkeleton } from "@/components/app-card";
import { SpotArt } from "@/components/decor";
import { PaperButton, PaperLink } from "@/components/paper-button";
import { Input } from "@/components/ui/input";
import { getCurrentUser } from "@/lib/auth";
import { getMaxVotesPerUser } from "@/lib/config";
import { reactionGroups } from "@/lib/db/community";
import { db } from "@/lib/db/client";
import { videoJobs, votes } from "@/lib/db/schema";
import { listCategories, listPublicEntries } from "@/lib/db/queries";
import { topStamps } from "@/lib/media-rules";
import { and, eq } from "drizzle-orm";

export const metadata: Metadata = { title: "作品一覧" };

type Search = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function AppsPage(props: { searchParams: Promise<Search> }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16">
      <div className="page-intro">
        <div>
          <h1 className="paper-sign">作品一覧</h1>
          <p className="mt-4 max-w-2xl">応募されたアプリです。ログインしていなくても見られます。</p>
        </div>
        <SpotArt src="/illust/spot-laptops.png" />
      </div>
      <Suspense fallback={<CardsSkeleton />}>
        <AppsContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function AppsContent({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = one(params.q);
  const category = one(params.category);
  const entryType = one(params.type);
  const sort = one(params.sort) === "name" ? "name" : "new";
  const database = await db();
  const user = await getCurrentUser();
  const mine = user
    ? await database.select({ id: votes.entryId }).from(votes).where(eq(votes.userId, user.id))
    : [];
  const votedIds = new Set(mine.map((row) => row.id));
  const remaining = user ? Math.max(getMaxVotesPerUser() - votedIds.size, 0) : null;
  const [entries, categories] = await Promise.all([
    listPublicEntries(database, { q, category, entryType, sort }),
    listCategories(database),
  ]);
  const ids = entries.map((entry) => entry.id);
  const grouped = await reactionGroups(database, "entry", ids);
  const stampMap = new Map<string, { stamp: string; count: number }[]>();
  for (const id of ids) {
    const counts = new Map<string, number>();
    for (const row of grouped.filter((item) => item.targetId === id)) {
      counts.set(row.stamp, (counts.get(row.stamp) ?? 0) + 1);
    }
    stampMap.set(
      id,
      topStamps([...counts.entries()].map(([stamp, count]) => ({ stamp, count }))),
    );
  }
  const jobs = await database
    .select()
    .from(videoJobs)
    .where(and(eq(videoJobs.status, "ready"), eq(videoJobs.approved, 1)));
  const introMap = new Map<string, string>();
  for (const job of jobs) {
    if (job.outputPath && !introMap.has(job.entryId)) introMap.set(job.entryId, `/api/media/${job.outputPath}`);
  }

  return (
    <>
      <form action="/apps" className="mt-8 grid gap-3 md:grid-cols-[1fr_10rem_8rem_auto]">
        <Input name="q" defaultValue={q} placeholder="名前、説明、技術、人" className="h-11 rounded-sm border border-[#e6e6e6] bg-white shadow-none" aria-label="検索" />
        <select name="category" defaultValue={category} aria-label="カテゴリ" className="h-11 rounded-sm border border-[#e6e6e6] bg-white px-2">
          <option value="">すべてのカテゴリ</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select name="type" defaultValue={entryType} aria-label="個人またはチーム" className="h-11 rounded-sm border border-[#e6e6e6] bg-white px-2">
          <option value="">すべて</option>
          <option value="individual">個人</option>
          <option value="team">チーム</option>
        </select>
        <input type="hidden" name="sort" value={sort} />
        <div className="flex flex-wrap gap-2 md:col-span-4">
          <PaperButton type="submit" tone="green">
            絞り込む
          </PaperButton>
          <PaperLink href={sort === "name" ? "/apps?sort=new" : "/apps?sort=name"} tone="cream">
            {sort === "name" ? "新着順にする" : "名前順にする"}
          </PaperLink>
          <PaperLink href="/apps" tone="cream">
            クリア
          </PaperLink>
        </div>
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <p className="text-sm font-bold">{entries.length}件</p>
        <PaperLink href="/apps/random" tone="red">
          ランダムに見る
        </PaperLink>
      </div>
      {entries.length === 0 ? (
        <p className="empty-state mt-4">
          その条件の作品はまだありません。検索をクリアするか、
          <a href="/apply"> アプリを応募する</a>
          と、確認のあとここに出ます。
        </p>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {entries.map((entry) => (
            <AppCard
              key={entry.id}
              entry={entry}
              stamps={stampMap.get(entry.id) ?? []}
              introSrc={introMap.get(entry.id) ?? null}
              voted={votedIds.has(entry.id)}
              remaining={remaining}
            />
          ))}
        </div>
      )}
    </>
  );
}
