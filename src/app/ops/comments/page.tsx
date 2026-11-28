import { desc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { moderateCommentAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { comments, entries, users } from "@/lib/db/schema";

export default function CommentsAdminPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">コメント</h1>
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
  const rows = await (await db())
    .select({
      id: comments.id,
      body: comments.body,
      hidden: comments.hidden,
      author: users.name,
      app: entries.name,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .innerJoin(entries, eq(comments.entryId, entries.id))
    .orderBy(desc(comments.createdAt));
  return (
    <div className="mt-6 space-y-4">
      {rows.length === 0 ? <p>コメントはまだありません。</p> : null}
      {rows.map((row) => (
        <article key={row.id} className="border-t border-[#e6e6e6] py-3">
          <p className="text-sm font-bold">
            {row.author} ／ {row.app}
            {row.hidden ? " ／ 非表示" : ""}
          </p>
          <p className="mt-1">{row.body}</p>
          <div className="mt-2 flex gap-3 text-sm">
            <form action={moderateCommentAction}>
              <input type="hidden" name="id" value={row.id} />
              <input type="hidden" name="action" value={row.hidden ? "show" : "hide"} />
              <button type="submit">{row.hidden ? "表示" : "隠す"}</button>
            </form>
            <form action={moderateCommentAction}>
              <input type="hidden" name="id" value={row.id} />
              <input type="hidden" name="action" value="delete" />
              <button type="submit">削除</button>
            </form>
          </div>
        </article>
      ))}
    </div>
  );
}
