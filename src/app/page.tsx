import { Suspense } from "react";
import { FestMarquee, LanternRow } from "@/components/decor";
import { PaperLink } from "@/components/paper-button";
import { ChalkSkeleton, PhaseBoard } from "@/components/phase-board";
import { pastApps } from "@/data/past-apps";
import { scheduleRows } from "@/lib/phase";

export default function HomePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div>
      <section className="hero">
        <LanternRow />
        <p className="hero-date">2027/1/9（土）15:00〜16:00</p>
        <p className="hero-kicker">第7回</p>
        <h1>
          RUNTEQ祭
          <small>ランテックサイ</small>
        </h1>
        <p className="hero-lead">バトランが甲子園なら、RUNTEQ祭は文化祭。在校生も、卒業生も、一緒にわいわいする日です。</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <PaperLink href="/apply" tone="red">
            アプリを出す
          </PaperLink>
          <PaperLink href="/login" tone="yellow">
            ログイン
          </PaperLink>
          <PaperLink href="/apps" tone="cream">
            作品を見る
          </PaperLink>
        </div>
      </section>

      <FestMarquee />

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 py-14">
        <Suspense fallback={<ChalkSkeleton />}>
          <HomePhase searchParams={props.searchParams} />
        </Suspense>

        <section id="about" className="lp-section">
          <p className="lp-index">01</p>
          <h2>なにをする日？</h2>
          <p>
            文化祭です。つくったアプリを持ち寄って、触って、応援します。バトランと違うのは、卒業した人も参加できること。在校生だけの試合ではなく、戻ってこれるお祭りです。
          </p>
        </section>

        <section id="why" className="lp-section lp-band">
          <p className="lp-index">02</p>
          <h2>なんでやるの？</h2>
          <p>
            卒業生も入れるRUNTEQ祭を、もう一度やりたいから。同窓会みたいに、わいわいしたくて。立派な理由より、やりたいからやる。それです。
          </p>
        </section>

        <section id="how" className="lp-section">
          <p className="lp-index">03</p>
          <h2>参加のしかた</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="poster poster-red">
              <p className="poster-label">つくる</p>
              <h3>アプリを出して参加する</h3>
              <p>デプロイしたアプリを1つ応募します。応募期間中は、何度でも直せます。</p>
              <PaperLink href="/apply" tone="red" className="mt-4">
                応募する
              </PaperLink>
            </article>
            <article className="poster poster-blue">
              <p className="poster-label">触る</p>
              <h3>作品を試して投票する</h3>
              <p>出す人がいなくても参加できます。審査の期間にアプリを触って、好きな作品へ投票します。</p>
              <PaperLink href="/vote" tone="sky" className="mt-4">
                投票する
              </PaperLink>
            </article>
          </div>
        </section>

        <section id="rules" className="lp-section">
          <p className="lp-index">04</p>
          <h2>出せるアプリ</h2>
          <ul className="rule-list">
            <li>デプロイして、ブラウザで開けること。</li>
            <li>Railsでも、それ以外の言語やフレームワークでも大丈夫。</li>
            <li>AIを使ってよい。</li>
            <li>過去のRUNTEQ祭やバトランのアプリも、手を加えてあれば出せる。入賞していても、していなくても。</li>
            <li>チームでつくったアプリも出せる。</li>
          </ul>
        </section>

        <section id="schedule" className="lp-section">
          <p className="lp-index">05</p>
          <h2>日程</h2>
          <p className="text-sm text-[#5c6168]">すべて日本時間です。</p>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {scheduleRows.map((row, index) => (
              <li key={row.title} className="schedule-card">
                <p className="font-display text-4xl text-[#e1063a]">{index + 1}</p>
                <h3 className="font-display text-2xl">{row.title}</h3>
                <p className="mt-2 font-bold leading-7">{row.when}</p>
                <p className="mt-1 text-sm">{row.detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="cta-band" aria-labelledby="cta-heading">
          <h2 id="cta-heading" className="font-display text-4xl text-white">
            じゃあ、やろう。
          </h2>
          <p className="mt-2 text-white/90">アプリを出す人も、触って投票する人も、ログインからはじまります。</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <PaperLink href="/apply" tone="yellow">
              アプリを出す
            </PaperLink>
            <PaperLink href="/login" tone="cream">
              ログイン
            </PaperLink>
          </div>
        </section>

        <section id="past" className="lp-section">
          <p className="lp-index">06</p>
          <h2>これまでの祭</h2>
          <p>
            前回の公開リポジトリには、作品の名前や作者の一覧が残っていませんでした。下は差し替え用の見本です。実在の作品ではありません。
            <code className="mx-1 rounded bg-[#f4f1ec] px-1">src/data/past-apps.ts</code>
            を編集すると、ここが入れ替わります。
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {pastApps.map((app) => (
              <li key={app.id} className="past-card">
                <p className="past-flag">見本・差し替え用</p>
                <p className="text-xs font-bold tracking-wide text-[#e1063a]">{app.edition}</p>
                <h3 className="font-display mt-1 text-2xl">{app.name}</h3>
                <p className="text-sm font-bold">{app.author}</p>
                <p className="mt-2 text-sm leading-7 text-[#5c6168]">{app.summary}</p>
                {app.url ? (
                  <a href={app.url} className="mt-3 inline-block text-sm font-bold underline">
                    アプリを開く
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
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
