import { Suspense } from "react";
import { setEntryHiddenAction } from "@/app/actions";
import { setVerifiedAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { listAdminEntries } from "@/lib/db/queries";
import Link from "next/link";

export default function AdminEntriesPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16">
      <h1 className="paper-sign">応募</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return <p className="mt-6">運営だけが見られます。</p>;
  const rows = await listAdminEntries(await db());
  return (
    <div className="mt-6 space-y-4">
      {rows.map((entry) => (
        <article key={entry.id} className="border-t border-[#e6e6e6] py-4">
          <h2 className="font-display text-2xl">
            <Link href={`/admin/entries/${entry.id}`}>{entry.name}</Link>
          </h2>
          <p className="text-sm">
            {entry.ownerName} ／ 票 {entry.voteCount}
            {entry.hidden ? " ／ 非公開" : ""}
            {entry.verified ? " ／ 動作確認済み" : " ／ 未確認"}
          </p>
          <div className="mt-2 flex gap-4 text-sm font-bold">
            <form action={setVerifiedAction}>
              <input type="hidden" name="id" value={entry.id} />
              <input type="hidden" name="verified" value={entry.verified ? "0" : "1"} />
              <button type="submit" className="underline">
                {entry.verified ? "確認を外す" : "動作確認済みにする"}
              </button>
            </form>
            <form action={setEntryHiddenAction}>
              <input type="hidden" name="id" value={entry.id} />
              <input type="hidden" name="hidden" value={entry.hidden ? "0" : "1"} />
              <button type="submit" className="underline">
                {entry.hidden ? "公開に戻す" : "非公開にする"}
              </button>
            </form>
          </div>
        </article>
      ))}
    </div>
  );
}
