import { Suspense } from "react";
import { videoJobAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { listVideoJobs } from "@/lib/db/community";
import { db } from "@/lib/db/client";
import { listAdminEntries } from "@/lib/db/queries";

export default function VideosPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">紹介動画</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <Jobs />
      </Suspense>
    </div>
  );
}

async function Jobs() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return <p className="mt-6">運営だけが見られます。</p>;
  const database = await db();
  const [jobs, apps] = await Promise.all([listVideoJobs(database), listAdminEntries(database)]);
  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm">応募データから短い紹介を作ります。承認するまで作品ページには出ません。</p>
      {apps.map((app) => (
        <form key={app.id} action={videoJobAction}>
          <input type="hidden" name="event" value="generate" />
          <input type="hidden" name="entryId" value={app.id} />
          <button type="submit" className="text-sm underline">
            {app.name} の紹介を作る
          </button>
        </form>
      ))}
      {jobs.map((job) => (
        <article key={job.id} className="border-t border-[#e6e6e6] py-3">
          <p className="font-bold">
            {job.name} ／ {job.status}
            {job.approved ? " ／ 承認" : ""}
          </p>
          {job.error ? <p className="text-sm text-[#b11b3d]">{job.error}</p> : null}
          <div className="mt-2 flex gap-3 text-sm">
            <form action={videoJobAction}>
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="event" value="approve" />
              <button type="submit">承認</button>
            </form>
            <form action={videoJobAction}>
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="event" value="hide" />
              <button type="submit">隠す</button>
            </form>
            <form action={videoJobAction}>
              <input type="hidden" name="id" value={job.id} />
              <input type="hidden" name="event" value="regenerate" />
              <button type="submit">作り直す</button>
            </form>
          </div>
        </article>
      ))}
    </div>
  );
}
