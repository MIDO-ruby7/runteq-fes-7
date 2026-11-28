import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperLink } from "@/components/paper-button";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { findOwnedEntry } from "@/lib/db/queries";

export const metadata: Metadata = { title: "マイページ" };

export default function MePage() {
  return (
    <div className="mx-auto w-full max-w-xl px-6 py-16">
      <h1 className="paper-sign">マイページ</h1>
      <p className="mt-3 text-sm">ログイン中のアカウントと、自分の応募です。</p>
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <MeBody />
      </Suspense>
    </div>
  );
}

async function MeBody() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="notice mt-6 p-5">
        <p className="font-bold">まずはログインしてください。</p>
        <p className="mt-2 text-sm">ログインすると、応募と投票がこのアカウントに紐づきます。</p>
        <PaperLink href="/login?next=/me" tone="red" className="mt-4">
          ログインする
        </PaperLink>
      </div>
    );
  }
  const owned = await findOwnedEntry(await db(), user.id);
  return (
    <div className="mt-6 space-y-4">
      <p className="notice p-4">
        <strong>{user.name}</strong>
        <span className="block text-sm text-[#5c5c5c]">@{user.login}</span>
      </p>
      {owned ? (
        <p>
          あなたの応募: <a href={`/apps/${owned.id}`}>{owned.name}</a>
          {owned.verified ? "（公開中）" : "（運営の確認待ち）"}
        </p>
      ) : (
        <p>まだ応募がありません。アプリを出すと、ここに出ます。</p>
      )}
      <div className="flex flex-wrap gap-3">
        <PaperLink href="/apply" tone="red">
          アプリを応募する
        </PaperLink>
        <PaperLink href="/vote" tone="green">
          投票する
        </PaperLink>
      </div>
      <form action="/api/auth/logout" method="post">
        <button type="submit" className="text-sm underline">
          ログアウト
        </button>
      </form>
      <form action="/api/me/delete" method="post">
        <button type="submit" className="text-sm text-[#b11b3d] underline">
          自分のデータを削除する
        </button>
      </form>
      <p className="text-xs text-[#5c5c5c]">
        アカウント、投票、コメント、スタンプと、応募に書いた名前や連絡先を消します。作品の名前と説明は残ります。
      </p>
    </div>
  );
}
