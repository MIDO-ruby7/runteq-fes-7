import { Suspense } from "react";
import { AppCard, CardsSkeleton } from "@/components/app-card";
import { PaperLink } from "@/components/paper-button";
import { ChalkSkeleton, PhaseBoard } from "@/components/phase-board";
import { db } from "@/lib/db/client";
import { listPublicEntries } from "@/lib/db/queries";
import { scheduleRows } from "@/lib/phase";

export default function HomePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 py-6">
      <section className="hero-board">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="hero-kicker">学生の文化祭</p>
            <h1 className="mt-3">
              第7回
              <br />
              RUNTEQ祭
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-8">
              つくったアプリを、文化祭に出そう。RUNTEQのコミュニティで学生が開くお祭りです。デプロイして公開したアプリを1つ持ち寄って、期間中に投票で応援しあいます。
            </p>
          </div>
          <p className="hanko text-lg" aria-hidden="true">
            文化
            <br />
            祭
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <PaperLink href="/apps" tone="red">
            作品を見る
          </PaperLink>
          <PaperLink href="/apply" tone="yellow">
            応募する
          </PaperLink>
        </div>
      </section>

      <Suspense fallback={<ChalkSkeleton />}>
        <HomePhase searchParams={props.searchParams} />
      </Suspense>

      <section aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="paper-sign">
          参加の流れ
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1", "GitHubで入る", "ひとりにつきアカウントは1つ。開発用のログインは、GitHubを設定するまでの仮の入口です。"],
            ["2", "作品を1つ出す", "応募期間中だけ受け付けます。公開URLが必要で、言語やフレームワークは自由です。"],
            ["3", "好きな作品に投票", "投票期間中、ログインした人が票を入れます。自分の作品とチームの作品は選べません。"],
          ].map(([step, title, body]) => (
            <li key={step} className="schedule-card">
              <span className="tape" aria-hidden="true" />
              <p className="font-display text-3xl text-[#e23b2f]">{step}</p>
              <h3 className="font-display text-2xl">{title}</h3>
              <p className="mt-2 text-sm leading-7">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="schedule-heading">
        <h2 id="schedule-heading" className="paper-sign">
          日程
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {scheduleRows.map((row) => (
            <li key={row.title} className="schedule-card">
              <span className="tape" aria-hidden="true" />
              <h3 className="font-display text-2xl">{row.title}</h3>
              <p className="mt-2 font-bold leading-7">{row.when}</p>
              <p className="mt-1 text-sm">{row.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="works-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="works-heading" className="paper-sign">
            持ち寄られた作品
          </h2>
          <PaperLink href="/apps" tone="cream">
            一覧へ
          </PaperLink>
        </div>
        <div className="mt-6">
          <Suspense fallback={<CardsSkeleton />}>
            <LatestWorks />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="notes-heading" className="notice p-5">
        <h2 id="notes-heading" className="font-display text-3xl">
          出す前に
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-8">
          <li>ブラウザで開ける、デプロイ済みのURLが必要です。</li>
          <li>技術は自由です。Ruby on Rails でも、それ以外でも大丈夫です。</li>
          <li>AIを使った作品も応募できます。</li>
          <li>過去のRUNTEQ祭やバトランに出したアプリも、手を加えてあれば応募できます。</li>
          <li>1つのアカウントにつき、応募は1作品です。同じURLは1回だけ受け付けます。</li>
          <li>票の数は公開しません。集計は運営のページだけで見られます。</li>
        </ul>
      </section>
    </div>
  );
}

async function HomePhase({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <PhaseBoard previewParam={params.preview} />;
}

async function LatestWorks() {
  const database = await db();
  const entries = (await listPublicEntries(database, {})).slice(0, 4);
  if (entries.length === 0) {
    return <p className="empty-state">まだ作品がありません。最初の一件を出してみてください。</p>;
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {entries.map((entry) => (
        <AppCard key={entry.id} entry={entry} />
      ))}
    </div>
  );
}
