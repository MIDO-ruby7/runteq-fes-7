import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminUpdateEntryAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { getEntryDetail } from "@/lib/db/queries";

export default function AdminEntryPage(props: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">応募の詳細</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <Editor params={props.params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return <p className="mt-6">運営だけが見られます。</p>;
  const entry = await getEntryDetail(await db(), (await params).id);
  if (!entry) notFound();
  return (
    <form action={adminUpdateEntryAction} className="mt-6 grid gap-3">
      <input type="hidden" name="id" value={entry.id} />
      <label className="text-sm font-bold">アプリ名</label>
      <input name="name" defaultValue={entry.name} className="h-11 rounded-sm border border-[#e6e6e6] px-2" />
      <label className="text-sm font-bold">一行</label>
      <input name="description" defaultValue={entry.description} className="h-11 rounded-sm border border-[#e6e6e6] px-2" />
      <label className="text-sm font-bold">手を入れた点</label>
      <textarea name="highlights" defaultValue={entry.highlights} className="min-h-24 rounded-sm border border-[#e6e6e6] p-2" />
      <label className="text-sm font-bold">運営メモ</label>
      <textarea name="organizerNote" defaultValue={entry.organizerNote} className="min-h-20 rounded-sm border border-[#e6e6e6] p-2" />
      <p className="text-sm">
        {entry.displayName} ／ {entry.category} ／ {entry.timesUrl}
      </p>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="verified" defaultChecked={entry.verified} /> 動作確認済み（公開される）
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="hidden" defaultChecked={entry.hidden} /> 非公開
      </label>
      <button type="submit" className="h-11 bg-[#b11b3d] text-white">
        保存
      </button>
    </form>
  );
}
