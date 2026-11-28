import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin-nav";
import { paperClass, PaperLink } from "@/components/paper-button";
import { getCurrentUser } from "@/lib/auth";
import { dashboardCounts } from "@/lib/db/community";
import { db } from "@/lib/db/client";

export const metadata: Metadata = { title: "運営" };

export default function AdminPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16">
      <h1 className="paper-sign">運営</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <PaperLink href="/login?next=/ops" tone="red" className="mt-6">
        ログイン
      </PaperLink>
    );
  }
  if (!user.isAdmin) return <p className="notice notice-warn mt-6 p-4 font-bold">このアカウントは運営ではありません。</p>;
  const counts = await dashboardCounts(await db());
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-4">
      {[
        ["応募", counts.submissions],
        ["投票した人", counts.voters],
        ["票と回答", counts.votes],
        ["コメント", counts.comments],
      ].map(([label, value]) => (
        <p key={label} className="notice p-4">
          <span className="block text-sm">{label}</span>
          <span className="font-display text-4xl">{value}</span>
        </p>
      ))}
      <form action="/api/admin/purge" method="post" className="sm:col-span-4">
        <button type="submit" className="text-sm underline">
          祭の終了後に個人情報を一括で消す
        </button>
      </form>
      <div className="flex flex-wrap gap-3 sm:col-span-4">
        <a href="/api/admin/entries" className={paperClass("green")}>
          応募CSV
        </a>
        <a href="/api/admin/votes" className={paperClass("yellow")}>
          投票CSV
        </a>
        <a href="/api/admin/comments" className={paperClass("cream")}>
          コメントCSV
        </a>
      </div>
    </div>
  );
}
