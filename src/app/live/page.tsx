import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { LiveFeed } from "@/components/live-feed";
import { listLiveFeed } from "@/lib/db/community";
import { db } from "@/lib/db/client";

export const metadata: Metadata = { title: "ライブ" };

export default function LivePage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="paper-sign">ライブ</h1>
      <p className="mt-3 text-sm">投票、コメント、スタンプが上から流れてきます。</p>
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <LiveBody />
      </Suspense>
    </div>
  );
}

async function LiveBody() {
  await connection();
  const feed = await listLiveFeed(await db(), Date.now(), 40);
  return (
    <div className="mt-6">
      <LiveFeed initial={feed} tall />
    </div>
  );
}
