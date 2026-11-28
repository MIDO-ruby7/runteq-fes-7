import type { Metadata } from "next";
import { Suspense } from "react";
import { setEntryHiddenAction } from "@/app/actions";
import { paperClass, PaperLink } from "@/components/paper-button";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { listAdminEntries } from "@/lib/db/queries";

export const metadata: Metadata = { title: "運営" };

export default function AdminPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="paper-sign">運営</h1>
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <AdminContent />
      </Suspense>
    </div>
  );
}

async function AdminContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="notice mt-6 p-5">
        <p className="font-bold">運営ページを見るにはログインしてください。</p>
        <PaperLink href="/login?next=/admin" tone="red" className="mt-4">
          ログイン
        </PaperLink>
      </div>
    );
  }
  if (!user.isAdmin) {
    return (
      <div className="notice notice-warn mt-6 p-5">
        <p className="font-bold">このアカウントでは票の集計を見られません。</p>
        <p className="mt-2 text-sm">
          いまのGitHubユーザー名は <span className="font-bold">{user.login}</span> です。運営にするには、環境変数
          ADMIN_GITHUB_LOGINS にこの名前を入れてください。
        </p>
      </div>
    );
  }

  const database = await db();
  const rows = await listAdminEntries(database);
  const totalVotes = rows.reduce((sum, row) => sum + row.voteCount, 0);
  return (
    <div className="mt-6 space-y-4">
      <p>票の合計は {totalVotes} です。この数字は、ログインした運営だけに見えています。</p>
      <div className="flex flex-wrap gap-3">
        <a href="/api/admin/entries" className={paperClass("green")}>
          応募CSV
        </a>
        <a href="/api/admin/votes" className={paperClass("yellow")}>
          投票CSV
        </a>
      </div>
      <div className="space-y-3">
        {rows.map((entry) => (
          <article key={entry.id} className="rounded-2xl border-2 border-[#161616] bg-[#ffffff] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">
                  <a href={`/apps/${entry.id}`} className="underline decoration-[#ffc83d] decoration-4">
                    {entry.name}
                  </a>
                </h2>
                <p className="text-sm">
                  {entry.ownerName}（{entry.ownerLogin}）／ {entry.techStack}
                  {entry.hidden ? " ／ 非公開" : ""}
                </p>
              </div>
              <p className="font-display text-4xl text-[#e1063a]">{entry.voteCount}</p>
            </div>
            <form action={setEntryHiddenAction} className="mt-3">
              <input type="hidden" name="id" value={entry.id} />
              <input type="hidden" name="hidden" value={entry.hidden ? "0" : "1"} />
              <button type="submit" className="text-sm font-bold underline">
                {entry.hidden ? "公開に戻す" : "非公開にする"}
              </button>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
