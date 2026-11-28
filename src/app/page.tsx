import { Suspense } from "react";
import { connection } from "next/server";
import { db } from "@/lib/db/client";
import { listHeroBubbles, listLiveFeed } from "@/lib/db/community";
import { getAppNow } from "@/lib/time";
import { Confetti, FestMarquee, Garland, HeroScene, SectionLantern, SpotArt } from "@/components/decor";
import { LiveFeed } from "@/components/live-feed";
import { PaperLink } from "@/components/paper-button";
import { ChalkSkeleton, PhaseBoard } from "@/components/phase-board";
import { pastApps } from "@/data/past-apps";
import { scheduleRows } from "@/lib/phase";

export default async function HomePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await props.searchParams;
  const clock = await getAppNow(params.preview);
  const { bubbles } = await listHeroBubbles(await db(), clock.now.getTime(), clock.calendar);
  return (
    <div>
      <section className="fv">
        <Confetti />
        <Garland />
        <div className="fv-copy">
          <h1 className="display">第7回 RUNTEQ祭</h1>
          <p className="fv-yomi">ランテックサイ</p>
          <p className="fv-lead">
            <span>バトランが甲子園なら、RUNTEQ祭は文化祭。</span>
            <span>
              在校生も、卒業生も、<span className="lead-tail">一緒に参加できるお祭りです。</span>
            </span>
          </p>
          <div className="fv-actions">
            <PaperLink href="/apply" tone="red">
              アプリを応募する
            </PaperLink>
            <PaperLink href="/vote" tone="green">
              アプリを見て投票する
            </PaperLink>
          </div>
        </div>
        <div className="fv-foot">
          <p className="fv-meta">
            2027.1.9 SAT
            <br />
            15:00–16:00
            <br />
            RUNTEQコミュニティ
          </p>
          <div className="fv-scene-wrap">
            <HeroScene />
            <div id="hero-bubbles" className="hero-bubbles" aria-hidden="true" />
            <script id="hero-bubble-data" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ bubbles, asOf: clock.now.getTime(), preview: clock.preview }).replaceAll("<", "\\u003c") }} />
            <script src="/hero-stream.js?v=7" defer />
          </div>
        </div>
      </section>

      <FestMarquee />
      <section className="band band-tight" id="howto">
        <div className="band-inner">
          <p className="eyebrow">HOW</p>
          <h2>参加の仕方</h2>
          <ol className="steps">
            <li>
              <span>1</span>
              <div>
                <h3>ログインする</h3>
                <p>GitHubアカウントが、あなた1人分です。</p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <h3>出すか、見る</h3>
                <p>アプリを応募するか、一覧から作品を開きます。</p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <h3>投票する</h3>
                <p>投票期間に、好きな作品へ票を入れます。自分の作品には入れられません。</p>
              </div>
            </li>
          </ol>
        </div>
      </section>
      <Suspense fallback={null}>
        <LiveSection />
      </Suspense>

      <Suspense fallback={<ChalkSkeleton />}>
        <HomePhase searchParams={props.searchParams} />
      </Suspense>

      <section id="about" className="band">
        <div className="band-inner band-with-art">
          <div>
            <p className="eyebrow">ABOUT</p>
            <h2 className="with-accent">
              <SectionLantern src="/lanterns/lantern-sai.png" />
              なにをする日？
            </h2>
            <p className="lede">
              文化祭です。つくったアプリを持ち寄って、触って、応援します。バトランと違うのは、卒業した人も参加できること。在校生だけの試合ではなく、戻ってこれるお祭りです。
            </p>
          </div>
          <SpotArt src="/illust/spot-laptops.png" />
        </div>
      </section>

      <section id="why" className="band band-white">
        <div className="band-inner band-with-art">
          <div>
            <p className="eyebrow">WHY</p>
            <h2 className="with-accent">
              <SectionLantern src="/lanterns/lantern-stripe-a.png" />
              なんでやるの？
            </h2>
            <p className="lede">
              卒業生も入れるRUNTEQ祭を、もう一度やりたいから。同窓会みたいに、わいわいしたくて。立派な理由より、やりたいからやる。それです。
            </p>
          </div>
          <SpotArt src="/illust/spot-mascot.png" />
        </div>
      </section>

      <section id="how" className="band">
        <div className="band-inner">
          <p className="eyebrow">JOIN</p>
          <h2 className="with-accent">
            <SectionLantern src="/lanterns/lantern-stripe-b.png" />
            参加のしかた
          </h2>
          <div className="split">
            <article>
              <p className="eyebrow">01</p>
              <h3>アプリを出して参加する</h3>
              <p>デプロイしたアプリを1つ応募します。応募期間中は、何度でも直せます。</p>
              <PaperLink href="/apply" tone="red" className="mt-6">
                応募する
              </PaperLink>
            </article>
            <article>
              <p className="eyebrow">02</p>
              <h3>作品を試して投票する</h3>
              <p>出す人がいなくても参加できます。審査の期間にアプリを触って、好きな作品へ投票します。</p>
              <PaperLink href="/vote" tone="green" className="mt-6">
                投票する
              </PaperLink>
            </article>
          </div>
        </div>
      </section>

      <section id="rules" className="band band-white">
        <div className="band-inner">
          <p className="eyebrow">ENTRY</p>
          <h2 className="with-accent">
            <SectionLantern src="/lanterns/lantern-stripe-c.png" />
            出せるアプリ
          </h2>
          <ul className="rule-list">
            <li>デプロイして、ブラウザで開けること。</li>
            <li>Railsでも、それ以外の言語やフレームワークでも大丈夫。</li>
            <li>AIを使ってよい。</li>
            <li>過去のRUNTEQ祭やバトランのアプリも、手を加えてあれば出せる。入賞していても、していなくても。</li>
            <li>チームでつくったアプリも出せる。</li>
          </ul>
        </div>
      </section>

      <section id="schedule" className="band">
        <div className="band-inner">
          <div className="band-with-art">
            <div>
              <p className="eyebrow">SCHEDULE</p>
              <h2 className="with-accent">
                <SectionLantern src="/lanterns/lantern-sai-b.png" />
                日程
              </h2>
              <p className="muted">すべて日本時間です。</p>
            </div>
            <SpotArt src="/illust/spot-yatai.png" />
          </div>
          <ol className="schedule">
            {scheduleRows.map((row, index) => (
              <li key={row.title}>
                <p className="eyebrow">0{index + 1}</p>
                <h3>{row.title}</h3>
                <p className="when">{row.when}</p>
                <p>{row.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band band-white" aria-labelledby="cta-heading">
        <div className="band-inner band-with-art cta-block">
          <div>
            <p className="eyebrow">START</p>
            <h2 id="cta-heading" className="with-accent">
              <SectionLantern />
              じゃあ、やろう。
            </h2>
            <p className="lede">アプリを出す人も、触って投票する人も、ログインからはじまります。</p>
            <div className="fv-actions">
              <PaperLink href="/apply" tone="red">
                アプリを出す
              </PaperLink>
              <PaperLink href="/login" tone="green">
                ログイン
              </PaperLink>
            </div>
          </div>
          <SpotArt src="/illust/spot-vote.png" />
        </div>
      </section>

      <section id="past" className="band">
        <div className="band-inner">
          <p className="eyebrow">ARCHIVE</p>
          <h2 className="with-accent">
            <SectionLantern src="/lanterns/lantern-stripe-b.png" />
            これまでの祭
          </h2>
          <p className="lede">
            前回の公開リポジトリには、作品の名前や作者の一覧が残っていませんでした。下は差し替え用の見本です。実在の作品ではありません。
            <code>src/data/past-apps.ts</code>
            を編集すると、ここが入れ替わります。
          </p>
          <ul className="archive">
            {pastApps.map((app) => (
              <li key={app.id}>
                <p className="eyebrow">{app.edition}　見本</p>
                <h3>{app.name}</h3>
                <p className="when">{app.author}</p>
                <p>{app.summary}</p>
                {app.url ? <a href={app.url}>アプリを開く</a> : null}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

async function LiveSection() {
  await connection();
  const feed = await listLiveFeed(await db());
  return (
    <div className="band band-tight">
      <div className="band-inner max-w-xl">
        <LiveFeed initial={feed} />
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
  return (
    <div className="band band-tight">
      <div className="band-inner">
        <PhaseBoard previewParam={params.preview} />
      </div>
    </div>
  );
}
