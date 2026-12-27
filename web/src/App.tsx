import { FormEvent, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { accessDeniedMessage } from "../../src/lib/github-access";
import { approvedToggleLabel } from "../../src/lib/login-approvals";
import { PAGE_VIEWS_LABEL } from "../../src/lib/web-analytics";
import { avatarFor, userIcon } from "../../src/lib/github-identity";
import { DEFAULT_MAX_VOTES_PER_USER } from "../../src/lib/config";
import { voteDenialMessage, type VoteDenial } from "../../src/lib/vote-rules";
import { pickRandomApp } from "../../src/lib/media-rules";
import { placeHeroBubbles, type PlacedBubble } from "../../src/lib/hero-bubbles";
import { applicationsOpenNote, applyNavDisabled, applySubmitDisabled, emptyListNoticeForPhase, eventHoldLine, getPhase, heroApplyClosedNotice, heroApplyVisible, listUpdateNotice, scheduleFromCalendar, updateNotice, votePageStatus, type ScheduleRow } from "../../src/lib/phase";
import { DEFAULT_EXPLAINER_ABOUT } from "../../src/lib/settings";
import { renderMarkdown } from "../../src/lib/markdown";
import { isYoutubeVideoId, youtubeEmbedSrc, youtubeIdFromUrl, youtubeWatchUrl } from "../../src/lib/youtube";
import { squareIconFile } from "./icon-file";
import { ReactionFilters } from "./reaction-filters";
import { compressShotFile } from "./shot-file";
import { ShotGallery } from "./shot-gallery";
import { entryShareText, xPostIntent } from "../../src/lib/x-share";
import { SiteXShare, xShareVariant } from "./x-share";
import { api, type SessionUser, type Shot } from "./api";
import { CommentSection, ListCover, PhotoPost, StampCatalogProvider, StampRow, useSession, type StampCount, type StampReactorList, type TalkComment } from "./talk";
import { Wordmark } from "./wordmark";
import { adjustStampReactors, publicReactorName } from "../../src/lib/stamp-reactors";

const tones: Record<string, string> = {
  red: "tone-red inline-flex h-12 items-center rounded-full px-6 text-sm font-bold text-white",
  green: "inline-flex h-12 items-center rounded-full bg-[#168a45] px-6 text-sm font-bold text-white",
};

async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
  } finally {
    window.location.assign("/");
  }
}

function Shell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { pathname, search } = useLocation();
  const ops = pathname.startsWith("/ops");
  const [phase, setPhase] = useState("");
  const links = [
    ["/apps", "一覧"],
    ["/apply", "応募"],
    ["/vote", "投票"],
    ["/me", "マイページ"],
  ];
  useEffect(() => {
    const preview = new URLSearchParams(search).get("preview");
    api<{ phase: string }>(`/api/phase${preview ? `?preview=${encodeURIComponent(preview)}` : ""}`)
      .then((data) => setPhase(data.phase))
      .catch(() => setPhase(""));
  }, [search]);
  const applyClosed = applyNavDisabled(phase);
  if (ops) return <main className="min-h-full bg-white">{children}</main>;
  return (
    <div className="flex min-h-full flex-col bg-white">
      <header className="site-header">
        <Link to="/" className="brand"><Wordmark /></Link>
        <nav className="site-nav" aria-label="主要">
          {links.map(([href, label]) => (
            href === "/apply" && applyClosed ? (
              <span key={href} className="nav-link nav-link-disabled" aria-disabled="true" role="link" tabIndex={0}>{label}</span>
            ) : (
              <NavLink key={href} to={href} className={({ isActive }) => (isActive ? "nav-link nav-link-active" : "nav-link")}>{label}</NavLink>
            )
          ))}
        </nav>
        {user ? (
          <span className="site-user">
            {user.avatarUrl ? <img className="entry-icon" src={user.avatarUrl} alt="" width={28} height={28} /> : null}
            {user.name}
            <button className="site-logout" type="button" onClick={() => void logout()}>ログアウト</button>
          </span>
        ) : <Link to="/login" className={tones.red}>ログイン</Link>}
      </header>
      <main className="site-main flex-1">{children}</main>
      <nav className="bottom-nav" aria-label="モバイル">
        {links.map(([href, label]) => (
          href === "/apply" && applyClosed ? (
            <span key={href} className="nav-disabled" aria-disabled="true" role="link" tabIndex={0}>{label}</span>
          ) : (
            <NavLink key={href} to={href} className={({ isActive }) => (isActive ? "on" : undefined)}>{label}</NavLink>
          )
        ))}
      </nav>
    </div>
  );
}

type Guide = {
  schedule: ScheduleRow[];
  updateNotice: string;
  openNote: string;
  emptyNotice: string;
  entryNotice: string;
  about: string;
  explainer: { src: string | null; poster: string; youtubeId: string | null };
};

const guideFallback: Guide = {
  schedule: scheduleFromCalendar(),
  updateNotice: updateNotice(),
  openNote: getPhase(new Date()) === "before" ? applicationsOpenNote() : listUpdateNotice(),
  emptyNotice: emptyListNoticeForPhase(getPhase(new Date())),
  entryNotice: listUpdateNotice(),
  about: DEFAULT_EXPLAINER_ABOUT,
  explainer: { src: null, poster: "/illust/explainer-poster.webp", youtubeId: null },
};

function useGuide() {
  const [guide, setGuide] = useState<Guide>(guideFallback);
  useEffect(() => {
    api<Guide>("/api/guide").then(setGuide).catch(() => setGuide(guideFallback));
  }, []);
  return guide;
}

function ScheduleList({ rows, compact = false }: { rows: ScheduleRow[]; compact?: boolean }) {
  return (
    <ol className={compact ? "schedule schedule-compact" : "schedule"}>
      {rows.map((row) => (
        <li key={row.title}>
          <p className="eyebrow">{row.title}</p>
          <p className="when">{row.range}</p>
        </li>
      ))}
    </ol>
  );
}

function GuideSections({ guide }: { guide: Guide }) {
  const paragraphs = (guide.about || DEFAULT_EXPLAINER_ABOUT).split(/\n\n+/).map((paragraph) => paragraph.trim()).filter(Boolean);
  return (
    <>
      <section className="guide-block">
        <h2>日程</h2>
        <ScheduleList rows={guide.schedule} />
      </section>
      <section className="guide-block">
        <h2>RUNTEQ祭とは？</h2>
        <Explainer guide={guide} />
        <div className="about-copy">
          {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </section>
    </>
  );
}

function Explainer({ guide }: { guide: Guide }) {
  return (
    <figure className="explainer">
      <ExplainerStage guide={guide} frame="explainer" />
      <figcaption>第7回 RUNTEQ祭の紹介</figcaption>
    </figure>
  );
}

const confetti = [
  { left: "6%", color: "#ff4d6d", delay: "0s", duration: "8.4s", w: 8, h: 12, drift: 16 },
  { left: "14%", color: "#3d6bff", delay: "-2.1s", duration: "9.2s", w: 9, h: 9, drift: -18, round: true },
  { left: "22%", color: "#ffd23f", delay: "-4.4s", duration: "7.6s", w: 7, h: 11, drift: 12 },
  { left: "31%", color: "#3ecf8e", delay: "-1.2s", duration: "10s", w: 8, h: 8, drift: -10, round: true },
  { left: "39%", color: "#a855f7", delay: "-5.5s", duration: "8.8s", w: 7, h: 13, drift: 20 },
  { left: "48%", color: "#ff7a59", delay: "-3.3s", duration: "9.6s", w: 10, h: 7, drift: -16 },
  { left: "57%", color: "#3d6bff", delay: "-6.2s", duration: "8s", w: 8, h: 8, drift: 14, round: true },
  { left: "66%", color: "#ff4d6d", delay: "-0.6s", duration: "11s", w: 6, h: 12, drift: -12 },
  { left: "74%", color: "#ffd23f", delay: "-4.8s", duration: "7.8s", w: 9, h: 9, drift: 18, round: true },
  { left: "83%", color: "#3ecf8e", delay: "-2.7s", duration: "9.4s", w: 7, h: 11, drift: -20 },
  { left: "91%", color: "#a855f7", delay: "-7s", duration: "8.6s", w: 8, h: 8, drift: 10, round: true },
  { left: "18%", color: "#ff7a59", delay: "-8.1s", duration: "10.4s", w: 6, h: 10, drift: 8 },
];

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {confetti.map((bit, index) => (
        <span
          key={index}
          className="confetti-bit"
          style={{
            left: bit.left,
            background: bit.color,
            width: bit.w,
            height: bit.h,
            borderRadius: bit.round ? "99px" : "1px",
            animationDelay: bit.delay,
            animationDuration: bit.duration,
            ["--drift" as string]: `${bit.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("reveal-on");
    const nodes = root.querySelectorAll("[data-reveal]");
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) entry.target.classList.add("is-in");
      }
    }, { threshold: 0.18 });
    nodes.forEach((node) => seen.observe(node));
    return () => seen.disconnect();
  }, []);
  return ref;
}

function ExplainerStage({ guide, frame }: { guide: Guide; frame: "story" | "explainer" }) {
  const { src, poster, youtubeId } = guide.explainer;
  const [playing, setPlaying] = useState(false);
  if (youtubeId && playing) {
    return (
      <iframe
        className={frame === "story" ? "story-video-frame" : "explainer-frame"}
        src={youtubeEmbedSrc(youtubeId)}
        title="第7回 RUNTEQ祭の紹介"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        width={1280}
        height={720}
      />
    );
  }
  if (youtubeId) {
    return (
      <button type="button" className={frame === "story" ? "story-video-facade" : "explainer-facade"} onClick={() => setPlaying(true)}>
        <img src={poster} alt="" width={1280} height={720} />
        <span className="video-play" aria-hidden="true" />
        <span className="video-play-label">紹介動画を再生</span>
      </button>
    );
  }
  if (src) {
    return <video controls playsInline preload="metadata" poster={poster} src={src} width={1280} height={720} />;
  }
  return (
    <div className={frame === "story" ? "story-video-empty" : "explainer-empty"}>
      <img src={poster} alt="第7回 RUNTEQ祭の紹介動画のポスター" width={1280} height={716} />
    </div>
  );
}

function StoryVideo({ guide }: { guide: Guide }) {
  return (
    <figure className="story-video">
      <ExplainerStage guide={guide} frame="story" />
      <figcaption>第7回 RUNTEQ祭の紹介</figcaption>
    </figure>
  );
}

function HomeStory({ guide, closedNotice }: { guide: Guide; closedNotice: string | null }) {
  const ref = useReveal<HTMLDivElement>();
  const vote = guide.schedule.find((row) => row.title === "投票");
  return (
    <div className="story" ref={ref}>
      <section className="story-block story-warm">
        <div className="story-inner" data-reveal>
          <h2>日程</h2>
          <dl className="story-dl">
            {guide.schedule.filter((row) => row.title === "応募" || row.title === "投票").map((row) => (
              <div key={row.title}><dt>{row.title}</dt><dd>{row.range}</dd></div>
            ))}
            <div><dt>開催日</dt><dd>{guide.schedule.find((row) => row.title === "開催日")?.range}</dd></div>
          </dl>
          {closedNotice ? <p className="schedule-apply-closed">{closedNotice}</p> : null}
        </div>
      </section>
      <section className="story-block">
        <span className="story-shape" aria-hidden="true" />
        <div className="story-inner" data-reveal>
          <p className="story-no">01</p>
          <h2>RUNTEQ祭とは？</h2>
          <p className="story-lead">RUNTEQ生の有志が開く、オンラインのアプリコンテストです。</p>
          <StoryVideo guide={guide} />
        </div>
      </section>
      <section className="story-block story-warm">
        <div className="story-inner" data-reveal>
          <p className="story-no">02</p>
          <h2>参加するには</h2>
          <p className="story-lead">アプリを作って参加しよう！</p>
          <ol className="story-steps">
            <li><span>1</span><b>アプリを作る</b><p>デプロイ済みのURLを用意します。</p></li>
            <li><span>2</span><b>このサイトで応募する</b><p>何作品でも応募できます。</p></li>
            <li><span>3</span><b>みんなで投票する</b><p>アプリを出さなくても、触って投票するだけで参加できます。</p></li>
          </ol>
          <Link to="/apply" className={tones.red}>応募する</Link>
        </div>
      </section>
      <section className="story-block">
        <div className="story-inner" data-reveal>
          <p className="story-no">03</p>
          <h2>アプリを応募して楽しもう！</h2>
          <p className="story-lead">在校生も卒業生も参加できます。</p>
          <dl className="story-dl">
            <div><dt>参加できる人</dt><dd>在校生も卒業生も。<span className="story-note">※ログインできるのは、RUNTEQのGitHub組織に所属を公開しているメンバーと、運営が承認した人だけです。</span></dd></div>
            <div>
              <dt>募集要項</dt>
              <dd>
                <ul className="story-bullets">
                  <li>デプロイ済みのアプリであること</li>
                  <li>個人開発でもチーム開発でもOK</li>
                  <li>言語、フレームワーク自由</li>
                  <li>AI利用OK</li>
                  <li>AI禁止縛りプレイOK</li>
                  <li>過去のRUNTEQ祭やバトランに出したアプリも、手を加えてあればOK</li>
                  <li>GitHubリポジトリの提出は任意</li>
                </ul>
              </dd>
            </div>
            <div><dt>応募期間</dt><dd>{guide.schedule.find((row) => row.title === "応募")?.range}</dd></div>
            <div><dt>作品数</dt><dd>何作品でも応募できます。</dd></div>
            <div><dt>開催日</dt><dd>{guide.schedule.find((row) => row.title === "開催日")?.range}</dd></div>
          </dl>
        </div>
      </section>
      <section className="story-block story-warm">
        <div className="story-inner" data-reveal>
          <p className="story-no">04</p>
          <h2>投票して楽しもう！</h2>
          <p className="story-lead">アプリを出さなくても、触って投票するだけで参加できます。</p>
          <dl className="story-dl">
            <div><dt>票</dt><dd>1人{DEFAULT_MAX_VOTES_PER_USER}票まで、1作品につき1票です。{vote ? `投票は${vote.range}です。` : null}自分の作品と、チームに入っている作品には投票できません。</dd></div>
            <div><dt>推しポイント</dt><dd>投票のときに、任意で200文字まで書けます。作者に出るのは発表の日です。それまでは、投票した本人と運営だけが見ます。</dd></div>
          </dl>
          <Link to="/vote" className={tones.red}>投票する</Link>
        </div>
      </section>
      <HowTo />
      <div className="story-share">
        <SiteXShare url={`${location.origin}/`} />
      </div>
    </div>
  );
}

const HOWTO_W = 780;
const HOWTO_H = 1560;
const HOWTO_APPLY = [
  ["01-login.webp", "GitHubでログインします。"],
  ["07-apply.webp", "応募するで、アプリの内容を入力します。"],
  ["08-mypage.webp", "マイページで、自分の応募を確認できます。"],
] as const;
const HOWTO_VOTE = [
  ["01-login.webp", "GitHubでログインします。"],
  ["02-list.webp", "作品一覧で、応募されたアプリを見ます。"],
  ["03-detail.webp", "作品を開くと、画面と説明が見られます。"],
  ["04-stamps.webp", "スタンプやいいねで、反応を送れます。"],
  ["05-comments.webp", "コメントで、使ってみた感想を書けます。"],
  ["06-vote.webp", "投票するときに、推しポイントを書けます。"],
] as const;

function HowToSteps({ steps }: { steps: readonly (readonly [string, string])[] }) {
  return (
    <ol className="howto">
      {steps.map(([file, line], index) => (
        <li key={`${file}-${line}`}>
          <p><span>{index + 1}</span>{line}</p>
          <img src={`/illust/howto/${file}`} alt="" width={HOWTO_W} height={HOWTO_H} />
        </li>
      ))}
    </ol>
  );
}

function HowTo() {
  return (
    <section className="story-block">
      {/* No data-reveal here: this block is taller than 5 screens, so the 18% visibility threshold is never reached and it would stay at opacity 0. */}
      <div className="story-inner">
        <p className="story-no">05</p>
        <h2>使い方</h2>
        <h3 className="howto-group">応募するとき</h3>
        <HowToSteps steps={HOWTO_APPLY} />
        <h3 className="howto-group">投票するとき</h3>
        <HowToSteps steps={HOWTO_VOTE} />
      </div>
    </section>
  );
}

function Home() {
  const guide = useGuide();
  const [bubbles, setBubbles] = useState<PlacedBubble[]>([]);
  const [phase, setPhase] = useState("");
  useEffect(() => {
    const preview = new URLSearchParams(location.search).get("preview");
    api<{ bubbles: { id: string; text: string }[] }>(`/api/hero-bubbles${preview ? `?preview=${preview}` : ""}`)
      .then((data) => setBubbles(placeHeroBubbles(data.bubbles)))
      .catch(() => setBubbles([]));
    api<{ phase: string }>(`/api/phase${preview ? `?preview=${encodeURIComponent(preview)}` : ""}`)
      .then((data) => setPhase(data.phase))
      .catch(() => setPhase(""));
  }, []);
  const closedNotice = heroApplyClosedNotice(phase);
  return (
    <>
      <section className="fv">
        <Confetti />
        <div className="fv-copy">
          <h1 className="display">第7回 RUNTEQ祭</h1>
          <p className="fv-yomi">ランテックサイ</p>
          <p className="fv-lead">
            <span>バトランが甲子園なら、RUNTEQ祭は文化祭。</span>
            <span>在校生も、卒業生も、<span className="lead-tail">一緒に参加できるお祭りです。</span></span>
          </p>
          <div className="fv-actions">
            {heroApplyVisible(phase) ? <Link to="/apply" className={tones.red}>アプリを応募する</Link> : null}
            <Link to="/apps" className={tones.green}>アプリを見て投票する</Link>
          </div>
        </div>
        <div className="fv-foot">
          <p className="fv-meta">{eventHoldLine()}</p>
          <div className="fv-scene-wrap">
            <picture>
              <source type="image/avif" srcSet="/illust/hero-festival-780.avif 780w, /illust/hero-festival-2560.avif 2560w" sizes="100vw" />
              <source type="image/webp" srcSet="/illust/hero-festival-780.webp 780w, /illust/hero-festival-2560.webp 2560w" sizes="100vw" />
              <img
                className="fv-scene"
                src="/illust/hero-festival-2560.png"
                srcSet="/illust/hero-festival-780.png 780w, /illust/hero-festival-2560.png 2560w"
                sizes="100vw"
                width={2560}
                height={1431}
                alt="ノートPCを囲む屋台とステージ、投票箱、猫とロボットの文化祭"
                fetchPriority="high"
              />
            </picture>
            <div className="hero-bubbles" aria-hidden="true">
              {bubbles.map((bubble) => (
                <p
                  key={bubble.id}
                  className="hero-bubble"
                  style={{
                    left: `${bubble.left}%`,
                    top: `${bubble.top}%`,
                    animationDelay: `${bubble.delay}s`,
                    animationDuration: `${bubble.duration}s`,
                  }}
                >
                  {bubble.text}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="band band-white band-lp">
        <HomeStory guide={guide} closedNotice={closedNotice} />
      </section>
    </>
  );
}

type EntryCard = {
  id: string;
  name: string;
  description: string;
  appUrl?: string;
  displayName: string;
  devStyle?: string;
  iconUrl: string;
  authorIcon?: string;
  imageUrl: string | null;
  ogImage?: string | null;
  youtubeId?: string;
  images?: string[];
  stamps: StampCount[];
  mine?: string[];
  commentCount?: number;
  createdAt: number;
};

function DevBadge({ style }: { style?: string }) {
  return <span className="dev-badge">{style === "team" ? "チーム" : "個人"}</span>;
}

const RANDOM_SEEN_KEY = "runteq-fes-random-seen";
const RANDOM_LAST_KEY = "runteq-fes-random-last";

function readRandomSeen(): string[] {
  try {
    const raw = sessionStorage.getItem(RANDOM_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) as unknown : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function rememberRandomPick(id: string, seen: string[]) {
  try {
    sessionStorage.setItem(RANDOM_LAST_KEY, id);
    sessionStorage.setItem(RANDOM_SEEN_KEY, JSON.stringify([...new Set([...seen, id])]));
  } catch {
    /* sessionStorage may be unavailable */
  }
}

function RandomOpenButton({ ids, voted = [], disabled = false }: { ids: string[]; voted?: string[]; disabled?: boolean }) {
  const navigate = useNavigate();
  if (!disabled && ids.length === 0) return null;
  return (
    <button
      className="random-open"
      type="button"
      disabled={disabled || ids.length === 0}
      onClick={() => {
        const seen = readRandomSeen();
        let last: string | null = null;
        try {
          last = sessionStorage.getItem(RANDOM_LAST_KEY);
        } catch {
          last = null;
        }
        const picked = pickRandomApp({ ids, seen, voted, currentId: last }) ?? (ids.length === 1 ? ids[0] : null);
        if (!picked) return;
        rememberRandomPick(picked, seen);
        navigate(`/apps/${picked}`);
      }}
    >
      ランダムで開く
    </button>
  );
}

function Apps() {
  const guide = useGuide();
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = params.get("sort") === "old" ? "old" : "new";
  const [draft, setDraft] = useState(q);
  const [entries, setEntries] = useState<EntryCard[] | null>(null);
  const filtering = Boolean(q);
  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = draft.trim();
      if (next === q) return;
      setParams((current) => {
        const copy = new URLSearchParams(current);
        if (next) copy.set("q", next);
        else copy.delete("q");
        return copy;
      }, { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draft, q, setParams]);
  useEffect(() => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (sort === "old") query.set("sort", "old");
    const suffix = query.toString();
    setEntries(null);
    api<{ entries: EntryCard[] }>(`/api/entries${suffix ? `?${suffix}` : ""}`)
      .then((data) => setEntries(data.entries))
      .catch(() => setEntries([]));
  }, [q, sort, user]);
  function setSort(value: "new" | "old") {
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (value === "old") copy.set("sort", "old");
      else copy.delete("sort");
      return copy;
    }, { replace: true });
  }
  return (
    <div className="page page-feed">
      <h1 className="paper-sign">作品一覧</h1>
      <form className="list-tools" role="search" onSubmit={(event) => event.preventDefault()}>
        <div className="list-search-row">
          <label className="list-search">
            <span className="sr-only">キーワード</span>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="アプリ名、読みがな、説明、作者" />
          </label>
          <label className="list-sort">
            <span className="sr-only">並び順</span>
            <select value={sort} onChange={(event) => setSort(event.target.value === "old" ? "old" : "new")}>
              <option value="new">新着順</option>
              <option value="old">投稿順</option>
            </select>
          </label>
        </div>
        {filtering ? <button className="list-clear" type="button" onClick={() => { setDraft(""); setParams({}, { replace: true }); }}>条件をクリア</button> : null}
      </form>
      <RandomOpenButton ids={entries?.map((entry) => entry.id) ?? []} disabled={entries === null} />
      {entries === null ? <p className="empty-state">作品を読み込んでいます。</p> : entries.length === 0 && !filtering ? (
        <div>
          <p className="update-note">{guide.emptyNotice}</p>
          <GuideSections guide={guide} />
          <p className="empty-state">まだ応募されたアプリはありません。</p>
        </div>
      ) : entries.length === 0 ? (
        <p className="empty-state">条件に合う作品はありません。</p>
      ) : (
        <>
          <p className="update-note">{guide.entryNotice}</p>
          <div className="photo-feed">
            {entries.map((entry) => (
              <PhotoPost
                key={entry.id}
                user={user}
                entry={{
                  ...entry,
                  images: [],
                  coverUrl: entry.imageUrl,
                  youtubeId: entry.youtubeId,
                  mine: entry.mine ?? [],
                  commentCount: entry.commentCount ?? 0,
                  appUrl: entry.appUrl,
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Gallery({ shots }: { shots: Shot[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (shots.length === 0) return null;
  const src = (path: string) => (path.startsWith("/") || path.startsWith("http") ? path : `/api/media/${path}`);
  return (
    <div>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {shots.map((shot, index) => (
          <button key={shot.path + index} type="button" className="shrink-0" onClick={() => setOpen(index)}>
            <img src={src(shot.path)} alt={shot.alt || "スクリーンショット"} className="shot" />
          </button>
        ))}
      </div>
      {open !== null ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-white/95 p-6" onClick={() => setOpen(null)}>
          <img src={src(shots[open].path)} alt={shots[open].alt || ""} className="shot-lightbox" />
          <p className="mt-3 text-sm">{shots[open].alt}</p>
        </div>
      ) : null}
    </div>
  );
}

function OwnerMenu({ id }: { id: string }) {
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState("");
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ phase: string }>("/api/phase").then((data) => setPhase(data.phase)).catch(() => setPhase(""));
  }, []);
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  const editable = phase !== "" && phase !== "before";
  const deletable = phase === "applications";
  async function remove() {
    try {
      await api(`/api/entries/${id}`, { method: "DELETE" });
      navigate("/apps");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "削除できませんでした。");
    }
  }
  return (
    <div className="owner-menu" ref={ref}>
      <button type="button" aria-label="作品メニュー" aria-expanded={open} onClick={() => setOpen((value) => !value)}>⋯</button>
      {open ? (
        <div className="owner-pop" role="menu">
          {editable ? <Link to={`/apply?id=${id}`}>編集</Link> : <span>応募期間のあいだだけ編集できます。</span>}
          {deletable ? confirming ? (
            <>
              <span>削除しますか？</span>
              <button type="button" onClick={() => void remove()}>削除する</button>
              <button type="button" onClick={() => setConfirming(false)}>やめる</button>
            </>
          ) : <button type="button" onClick={() => setConfirming(true)}>削除</button> : null}
          {error ? <span>{error}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function YoutubeFrame({ id, title }: { id: string; title: string }) {
  if (!isYoutubeVideoId(id)) return null;
  return (
    <iframe
      src={youtubeEmbedSrc(id, { autoplay: false })}
      title={title}
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
  );
}

function DetailStory({ title, text }: { title: string; text?: string }) {
  const value = text?.trim() ?? "";
  if (!value) return null;
  return (
    <section className="detail-story">
      <h2>{title}</h2>
      <p>{value}</p>
    </section>
  );
}

function Detail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const [entry, setEntry] = useState<{ name: string; description: string; displayName: string; devStyle?: string; iconUrl?: string; authorIcon?: string; createdAt?: number; imageUrl?: string | null; highlights: string; whyMade?: string; techComposition?: string; craftPoints?: string; youtubeId?: string; ownerId: string; repoUrl?: string | null; appUrl?: string | null } | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [stamps, setStamps] = useState<StampCount[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [reactors, setReactors] = useState<StampReactorList[]>([]);
  const [comments, setComments] = useState<TalkComment[]>([]);
  const [video, setVideo] = useState<{ src: string | null; pending: boolean; failed: boolean } | null>(null);
  useEffect(() => {
    api<{
      entry: { name: string; description: string; displayName: string; devStyle?: string; iconUrl?: string; authorIcon?: string; createdAt?: number; imageUrl?: string | null; highlights: string; whyMade?: string; techComposition?: string; craftPoints?: string; youtubeId?: string; ownerId: string; repoUrl?: string | null; appUrl?: string | null };
      shots: Shot[];
      stamps: StampCount[];
      mine: string[];
      reactors?: StampReactorList[];
      comments: TalkComment[];
      video?: { src: string | null; pending: boolean; failed: boolean };
    }>(`/api/entries/${id}`)
      .then((data) => {
        setEntry(data.entry);
        setShots(data.shots);
        setStamps(data.stamps);
        setMine(data.mine);
        setReactors(data.reactors ?? []);
        setComments(data.comments);
        setVideo(data.video ?? null);
      })
      .catch(() => setEntry(null));
  }, [id]);
  if (!entry || !id) return <p className="px-6 py-16">読み込んでいます…</p>;
  const gallery = (shots.length > 0 ? shots.map((shot) => ({ src: mediaSrc(shot.path), alt: shot.alt || "" })) : [{ src: mediaSrc(entry.imageUrl || "/seed/key.svg"), alt: entry.name }]);
  const appHref = entry.appUrl && /^https?:\/\//.test(entry.appUrl) ? entry.appUrl : "";
  const repoHref = entry.repoUrl && entry.repoUrl.startsWith("https://github.com/") ? entry.repoUrl : "";
  const shareUrl = `${location.origin}/apps/${id}`;
  async function press(stamp: string) {
    if (!user) {
      navigate("/login");
      return;
    }
    const added = !mine.includes(stamp);
    const previous = { stamps, mine, reactors };
    setMine(added ? [...mine, stamp] : mine.filter((item) => item !== stamp));
    setReactors((current) => adjustStampReactors(current, stamp, publicReactorName(user.nickname, user.login), added));
    setStamps((current) => {
      const found = current.find((item) => item.stamp === stamp);
      if (added) return found ? current.map((item) => item.stamp === stamp ? { ...item, count: item.count + 1 } : item) : [...current, { stamp, count: 1 }];
      return current.map((item) => item.stamp === stamp ? { ...item, count: Math.max(0, item.count - 1) } : item).filter((item) => item.count > 0 || item.stamp === stamp);
    });
    try {
      await api("/api/reactions", { method: "POST", body: JSON.stringify({ targetType: "entry", targetId: id, stamp }) });
    } catch {
      setStamps(previous.stamps);
      setMine(previous.mine);
      setReactors(previous.reactors);
    }
  }
  return (
    <div className="page detail-page">
      <header className="detail-id">
        <img className="detail-icon" src={entry.iconUrl || entry.authorIcon || "/seed/key.svg"} alt="" width={72} height={72} />
        <div className="detail-id-copy">
          <h1>{entry.name}</h1>
          <p className="detail-catch">{entry.description}</p>
          <p className="detail-by">
            <span>{entry.displayName || "名前は非公開"}</span>
            <span>{entry.devStyle === "team" ? "チーム" : "個人"}</span>
          </p>
        </div>
        {user?.id === entry.ownerId ? <OwnerMenu id={id} /> : null}
      </header>
      {appHref ? <a className="detail-open" href={appHref} target="_blank" rel="noopener noreferrer">アプリを開く</a> : null}
      <ShotGallery shots={gallery} tone="b" />
      {entry.highlights ? <div className="detail-copy markdown" dangerouslySetInnerHTML={{ __html: renderMarkdown(entry.highlights) }} /> : null}
      <DetailStory title="なぜ作ったか" text={entry.whyMade} />
      <DetailStory title="技術構成" text={entry.techComposition} />
      <DetailStory title="工夫した点" text={entry.craftPoints} />
      {entry.youtubeId && isYoutubeVideoId(entry.youtubeId) ? (
        <figure className="entry-youtube">
          <YoutubeFrame id={entry.youtubeId} title={`${entry.name}のYouTube動画`} />
        </figure>
      ) : null}
      {repoHref ? (
        <p className="detail-meta">
          <a href={repoHref} target="_blank" rel="noreferrer">リポジトリ</a>
        </p>
      ) : null}
      {video?.src ? <figure className="entry-video"><video controls playsInline preload="metadata" src={mediaSrc(video.src)} /></figure> : null}
      {user?.id === entry.ownerId && video?.pending ? <p className="entry-video-note">動画を作成中</p> : null}
      {user?.id === entry.ownerId && video?.failed ? <p className="entry-video-note">動画を作れませんでした</p> : null}
      <div className="detail-react">
        <StampRow counts={stamps} mine={mine} reactors={reactors} onToggle={(stamp) => void press(stamp)} user={user} leadHeart />
        <a className="detail-x" href={xPostIntent(entryShareText(entry.name), shareUrl)} target="_blank" rel="noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
          シェアする
        </a>
      </div>
      <CommentSection entryId={id} ownerId={entry.ownerId} initial={comments} />
    </div>
  );
}

function mediaSrc(path: string) {
  return path.startsWith("/") || path.startsWith("http") ? path : `/api/media/${path}`;
}

function IconFileButton({ onFile }: { onFile: (file: File | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="file-pick" type="button" onClick={() => input.current?.click()}>画像を選ぶ</button>
      <input
        ref={input}
        aria-label="アイコン画像"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          onFile(event.target.files?.[0] ?? null);
          event.currentTarget.value = "";
        }}
      />
    </>
  );
}

const SHOT_SLOTS = 8;
const SHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];

function uploadShot(file: File, onProgress: (ratio: number) => void): Promise<Shot> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.set("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads/shots");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || "{}") as Shot & { error?: string };
      if (xhr.status >= 200 && xhr.status < 300) resolve({ ...data, alt: data.alt ?? "", cover: false });
      else reject(new Error(data.error || "画像を送れませんでした。"));
    };
    xhr.onerror = () => reject(new Error("画像を送れませんでした。"));
    xhr.send(body);
  });
}

function withCover(shots: Shot[]): Shot[] {
  return shots.map((shot, index) => ({ ...shot, cover: index === 0 }));
}

function ShotGrid({ shots, setShots }: { shots: Shot[]; setShots: (shots: Shot[]) => void }) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [busy, setBusy] = useState<Record<number, number>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});

  function placeIndex(index: number) {
    return index < shots.length ? index : shots.length;
  }

  async function uploadAt(index: number, files: File[]) {
    let next = [...shots];
    for (const file of files) {
      const target = index < next.length ? index : next.length;
      if (target >= SHOT_SLOTS) {
        setErrors((current) => ({ ...current, [SHOT_SLOTS - 1]: "画像は8枚までです。" }));
        break;
      }
      if (!SHOT_TYPES.includes(file.type)) {
        setErrors((current) => ({ ...current, [target]: "PNG、JPEG、WebPのいずれかを選んでください。" }));
        continue;
      }
      if (file.size > 5_000_000) {
        setErrors((current) => ({ ...current, [target]: "画像は1枚5MBまでです。" }));
        continue;
      }
      setErrors((current) => ({ ...current, [target]: "" }));
      setBusy((current) => ({ ...current, [target]: 0 }));
      try {
        const prepared = await compressShotFile(file);
        const saved = await uploadShot(prepared, (ratio) => setBusy((current) => ({ ...current, [target]: ratio })));
        if (target < next.length) next[target] = { ...saved, alt: next[target]?.alt ?? "", cover: target === 0 };
        else next = [...next, { ...saved, alt: "", cover: next.length === 0 }];
        next = withCover(next);
        setShots(next);
        setBusy((current) => {
          const copy = { ...current };
          delete copy[target];
          return copy;
        });
      } catch (reason) {
        setBusy((current) => {
          const copy = { ...current };
          delete copy[target];
          return copy;
        });
        setErrors((current) => ({ ...current, [target]: reason instanceof Error ? reason.message : "画像を送れませんでした。" }));
      }
      index = target + 1;
    }
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= shots.length || from === to) return;
    const next = [...shots];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setShots(withCover(next));
  }

  return (
    <div className="shot-field">
      <p className="text-sm font-bold">スクリーンショット</p>
      <p className="shot-help">横長（16:9）推奨・1280×720以上。スマホアプリの縦長画面もOK（余白付きで表示します）。PNG/JPEG/WebP、最大8枚。</p>
      <p className="shot-help">一覧のサムネイルには、画像の1枚目を使います。YouTube動画がある場合は動画を使います。</p>
      <div className="shot-grid">
        {Array.from({ length: SHOT_SLOTS }, (_, index) => {
          const shot = shots[index];
          const progress = busy[index];
          const error = errors[index];
          return (
            <div key={shot?.path ?? `empty-${index}`} className="shot-cell">
              {shot ? (
                <div
                  className="shot-slot"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("application/x-shot-index", String(index));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const from = event.dataTransfer.getData("application/x-shot-index");
                    if (from !== "") move(Number(from), index);
                    else if (event.dataTransfer.files.length) void uploadAt(index, [...event.dataTransfer.files]);
                  }}
                >
                  <img src={mediaSrc(shot.path)} alt={shot.alt || `スクリーンショット${index + 1}`} />
                  {index === 0 ? <span className="shot-badge">メイン画像</span> : null}
                  <button type="button" className="shot-remove" aria-label={`${index + 1}枚目を削除`} onClick={() => setShots(withCover(shots.filter((_, i) => i !== index)))}>×</button>
                  <div className="shot-move">
                    <button type="button" aria-label={`${index + 1}枚目を前へ`} disabled={index === 0} onClick={() => move(index, index - 1)}>←</button>
                    <button type="button" aria-label={`${index + 1}枚目を次へ`} disabled={index === shots.length - 1} onClick={() => move(index, index + 1)}>→</button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="shot-slot shot-slot-empty"
                  aria-label={index === 0 ? "メイン画像を追加" : `${index + 1}枚目の画像を追加`}
                  onClick={() => inputs.current[index]?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (event.dataTransfer.files.length) void uploadAt(index, [...event.dataTransfer.files]);
                  }}
                >
                  {progress === undefined ? <span aria-hidden="true">＋</span> : <span>送信中 {Math.round(progress * 100)}%</span>}
                  {progress !== undefined ? <span className="shot-progress" style={{ width: `${Math.round(progress * 100)}%` }} /> : null}
                </button>
              )}
              <input
                ref={(node) => { inputs.current[index] = node; }}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(event) => {
                  const files = event.target.files ? [...event.target.files] : [];
                  event.target.value = "";
                  if (files.length) void uploadAt(placeIndex(index), files);
                }}
              />
              {error ? <p className="shot-error" role="alert">{error}</p> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type ApplyDraft = {
  name: string;
  description: string;
  highlights: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
  youtubeUrl: string;
  appUrl: string;
  repoUrl: string;
  displayName: string;
  devStyle: string;
  nameReading: string;
  appReading: string;
  iconSource: string;
  iconPath: string;
  realName: string;
  contact: string;
  cohort: string;
};

const emptyDraft: ApplyDraft = {
  name: "",
  description: "",
  highlights: "",
  whyMade: "",
  techComposition: "",
  craftPoints: "",
  youtubeUrl: "",
  appUrl: "",
  repoUrl: "",
  displayName: "",
  devStyle: "",
  nameReading: "",
  appReading: "",
  iconSource: "github",
  iconPath: "",
  realName: "",
  contact: "",
  cohort: "",
};

function Apply() {
  const { user } = useSession();
  const guide = useGuide();
  const [params] = useSearchParams();
  const editId = params.get("id") ?? "";
  const [shots, setShots] = useState<Shot[]>([]);
  const [draft, setDraft] = useState<ApplyDraft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [deployed, setDeployed] = useState(false);
  const [phase, setPhase] = useState("");
  function set<K extends keyof ApplyDraft>(key: K, value: ApplyDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  useEffect(() => {
    const preview = params.get("preview");
    api<{ phase: string }>(`/api/phase${preview ? `?preview=${encodeURIComponent(preview)}` : ""}`)
      .then((data) => setPhase(data.phase))
      .catch(() => setPhase(""));
  }, [params]);
  useEffect(() => {
    if (!editId) {
      setReady(true);
      return;
    }
    api<{
      entry: (ApplyDraft & { youtubeId?: string }) | null;
      contact: { realName: string; contact: string; cohort: string } | null;
      shots: Shot[];
    }>(`/api/me/entry?id=${encodeURIComponent(editId)}`)
      .then((data) => {
        if (data.entry) {
          setEditing(true);
          setDraft({
            ...emptyDraft,
            ...data.entry,
            realName: data.contact?.realName ?? "",
            contact: data.contact?.contact ?? "",
            cohort: data.contact?.cohort ?? "",
            repoUrl: data.entry.repoUrl ?? "",
            iconSource: data.entry.iconSource === "upload" ? "upload" : "github",
            devStyle: data.entry.devStyle === "team" ? "team" : data.entry.devStyle === "solo" ? "solo" : "",
            youtubeUrl: isYoutubeVideoId(data.entry.youtubeId ?? "") ? youtubeWatchUrl(data.entry.youtubeId ?? "") : "",
          });
          setShots(data.shots);
        }
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [editId]);
  async function uploadIcon(file: File | null) {
    if (!file) return;
    const body = new FormData();
    body.set("file", await squareIconFile(file));
    try {
      const saved = await api<{ path: string }>("/api/uploads/icon", { method: "POST", body });
      set("iconPath", saved.path);
      set("iconSource", "upload");
      setMessage("");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "アイコンを送れませんでした。");
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries([...form.entries()].map(([key, value]) => [key, String(value)]));
    try {
      const saved = await api<{ id: string }>("/api/entries", { method: "POST", body: JSON.stringify({ ...raw, acknowledged: "1", shots }) });
      location.href = `/apps/${saved.id}`;
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "送れませんでした。");
    }
  }
  const githubIcon = user ? (user.avatarUrl || avatarFor(user.githubId) || "") : "";
  const iconPreview = draft.iconSource === "upload" && draft.iconPath
    ? (draft.iconPath.startsWith("/") ? draft.iconPath : `/api/media/${draft.iconPath}`)
    : githubIcon;
  if (!ready) return <p className="px-6 py-16">読み込んでいます。</p>;
  const youtubePreviewId = youtubeIdFromUrl(draft.youtubeUrl);
  return (
    <div className="page">
      <h1 className="paper-sign">{editing ? "応募を更新する" : "応募する"}</h1>
      <p className="mt-3 text-sm leading-7">{guide.updateNotice}</p>
      <form className="apply-form mt-6" onSubmit={submit}>
        {editing ? <input type="hidden" name="id" value={editId} /> : null}
        <input type="hidden" name="entryType" value="individual" />
        <input type="hidden" name="category" value="ミニアプリ" />
        <input type="hidden" name="iconSource" value={draft.iconSource} />
        <input type="hidden" name="iconPath" value={draft.iconPath} />
        <label>アプリ名
          <input name="name" required maxLength={32} value={draft.name} onChange={(event) => set("name", event.target.value)} />
        </label>
        <label>アプリ名の読みがな
          <input name="appReading" required maxLength={60} value={draft.appReading} onChange={(event) => set("appReading", event.target.value)} placeholder="あさごはんとうばん" />
        </label>
        <label>一行のキャッチコピー
          <input name="description" required maxLength={80} value={draft.description} onChange={(event) => set("description", event.target.value)} />
        </label>
        <label>説明
          <textarea name="highlights" required maxLength={2000} value={draft.highlights} onChange={(event) => set("highlights", event.target.value)} />
          <span className="field-hint">マークダウンが使えます</span>
        </label>
        <label>なぜ作ったか（任意）
          <textarea name="whyMade" maxLength={1000} value={draft.whyMade} onChange={(event) => set("whyMade", event.target.value)} />
        </label>
        <label>技術構成（任意）
          <textarea name="techComposition" maxLength={1000} value={draft.techComposition} onChange={(event) => set("techComposition", event.target.value)} />
        </label>
        <label>工夫した点（任意）
          <textarea name="craftPoints" maxLength={1000} value={draft.craftPoints} onChange={(event) => set("craftPoints", event.target.value)} />
        </label>
        <label>アプリのURL
          <input name="appUrl" required type="url" value={draft.appUrl} onChange={(event) => set("appUrl", event.target.value)} placeholder="https://" />
        </label>
        <label>YouTube動画のURL（任意）
          <input name="youtubeUrl" type="url" inputMode="url" maxLength={300} value={draft.youtubeUrl} onChange={(event) => set("youtubeUrl", event.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
        </label>
        {youtubePreviewId ? (
          <div className="apply-youtube-preview">
            <YoutubeFrame id={youtubePreviewId} title="YouTube動画のプレビュー" />
          </div>
        ) : null}
        <label>GitHubリポジトリ（任意）
          <input name="repoUrl" type="url" inputMode="url" maxLength={300} value={draft.repoUrl} onChange={(event) => set("repoUrl", event.target.value)} placeholder="https://github.com/…" />
        </label>
        <ShotGrid shots={shots} setShots={setShots} />
        <fieldset>
          <legend>開発スタイル</legend>
          <label className="choice"><input type="radio" name="devStyle" value="solo" required checked={draft.devStyle === "solo"} onChange={() => set("devStyle", "solo")} /> 個人開発</label>
          <label className="choice"><input type="radio" name="devStyle" value="team" required checked={draft.devStyle === "team"} onChange={() => set("devStyle", "team")} /> チーム開発</label>
        </fieldset>
        <label>作成者名またはチーム名
          <input name="displayName" required maxLength={40} value={draft.displayName} onChange={(event) => set("displayName", event.target.value)} />
        </label>
        <label>作成者名またはチーム名の読みがな（任意。紹介動画の読み上げに使います）
          <input name="nameReading" maxLength={60} value={draft.nameReading} onChange={(event) => set("nameReading", event.target.value)} placeholder="ゆい" />
        </label>
        <fieldset>
          <legend>アイコン</legend>
          <label className="choice"><input type="radio" name="iconChoice" checked={draft.iconSource !== "upload"} onChange={() => setDraft((current) => ({ ...current, iconSource: "github", iconPath: "" }))} /> GitHubのアイコンを使う</label>
          <label className="choice"><input type="radio" name="iconChoice" checked={draft.iconSource === "upload"} onChange={() => set("iconSource", "upload")} /> 画像をアップロードする</label>
          {draft.iconSource === "upload" ? <IconFileButton onFile={uploadIcon} /> : null}
          {iconPreview ? <img className="entry-icon" src={iconPreview} alt="選んだアイコン" width={64} height={64} /> : <p className="text-sm">ログインするとGitHubのアイコンを選べます。</p>}
        </fieldset>
        <fieldset className="ops-only">
          <legend>運営だけが見る項目</legend>
          <label>お名前（任意）
            <input name="realName" maxLength={40} value={draft.realName} onChange={(event) => set("realName", event.target.value)} />
          </label>
          <label>メールアドレス
            <input name="contact" type="email" required maxLength={200} autoComplete="email" value={draft.contact} onChange={(event) => set("contact", event.target.value)} placeholder="hana@example.com" />
          </label>
          <label>RUNTEQ期（任意）
            <input name="cohort" maxLength={20} value={draft.cohort} onChange={(event) => set("cohort", event.target.value)} placeholder="52" />
          </label>
        </fieldset>
        <fieldset id="consent" className="consent">
          <legend>公開とメールアドレス</legend>
          <label className="choice"><input type="checkbox" name="publicConsent" value="1" required /> 作成者名またはチーム名・アイコン・アプリ情報は一覧ページや紹介動画で公開されます</label>
          <label className="choice"><input type="checkbox" name="contactConsent" value="1" required /> メールアドレスは運営からの連絡にだけ使います</label>
        </fieldset>
        <fieldset className="consent">
          <legend>応募要件</legend>
          <label className="choice">
            <input type="checkbox" name="deployed" value="1" checked={deployed} onChange={(event) => setDeployed(event.target.checked)} />
            アプリはデプロイされていますか？
          </label>
          <p className="field-hint">運営では提出されたアプリの動作確認は行いません。エラーなどがないか、ご自身で確認してから応募してください。応募後も、アプリの修正・改修は自由に行って大丈夫です。</p>
        </fieldset>
        {message ? <p className="text-sm font-bold text-[#ea580c]">{message}</p> : null}
        <button className={tones.red} type="submit" disabled={applySubmitDisabled({ editing, deployed, phase })}>{editing ? "更新する" : "応募する"}</button>
      </form>
      <ReactionFilters />
    </div>
  );
}

const CONFETTI = ["#ea580c", "#2a4bdb", "#168a45", "#f2c14e", "#7a3ff2", "#ff8fb8"];

function mixConfetti(count = 28) {
  return Array.from({ length: count }, () => ({
    color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
    left: Math.random() * 100,
    width: 6 + Math.random() * 10,
    height: 6 + Math.random() * 12,
    duration: 1.15 + Math.random() * 1.7,
    delay: Math.random() * 0.4,
    sway: Math.random() * 40 - 20,
    spin: 70 + Math.random() * 320,
    drift: Math.random() * 50 - 25,
  }));
}

function ThanksScreen({ onDone }: { onDone: () => void }) {
  const [bits] = useState(mixConfetti);
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2800);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  return (
    <div className="thanks-screen" role="dialog" aria-label="大感謝！！！！">
      <div className="thanks-burst" aria-hidden="true">
        {bits.map((bit, index) => (
          <span
            key={index}
            className="thanks-bit"
            style={{
              left: `${bit.left}%`,
              width: bit.width,
              height: bit.height,
              background: bit.color,
              animationDuration: `${bit.duration}s`,
              animationDelay: `${bit.delay}s`,
              ["--sway" as string]: `${bit.sway}px`,
              ["--spin" as string]: `${bit.spin}deg`,
              ["--drift" as string]: `${bit.drift}px`,
            }}
          />
        ))}
      </div>
      <p className="thanks-word">大感謝！！！！</p>
    </div>
  );
}

type VoteCard = {
  id: string;
  name: string;
  description: string;
  displayName: string;
  devStyle?: string;
  iconUrl: string;
  authorIcon?: string;
  imageUrl: string | null;
  youtubeId?: string;
  votedByMe?: boolean;
  myComment?: string | null;
  block?: Extract<VoteDenial, "self" | "team"> | null;
};

function VoteFace({ src, name }: { src: string; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="photo-fallback">{name.slice(0, 1) || "?"}</span>;
  return <img src={src} alt="" width={40} height={40} onError={() => setBroken(true)} />;
}

function Vote() {
  const guide = useGuide();
  const voteRange = guide.schedule.find((row) => row.title === "投票")?.range;
  const [entries, setEntries] = useState<VoteCard[]>([]);
  const [votingOpen, setVotingOpen] = useState<boolean | null>(null);
  const [used, setUsed] = useState(0);
  const [thanks, setThanks] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    api<{ entries: VoteCard[]; used: number; open?: boolean }>("/api/vote")
      .then((data) => {
        setEntries(data.entries);
        setUsed(data.used);
        setVotingOpen(data.open === true);
      })
      .catch(() => {
        setEntries([]);
        setVotingOpen(false);
      });
  }, []);
  async function vote(entryId: string, comment: string | null, editing: boolean) {
    setError("");
    setSubmitting(true);
    const preview = new URLSearchParams(location.search).get("preview");
    try {
      const saved = await api<{ updated?: boolean }>("/api/votes", { method: "POST", body: JSON.stringify({ entryId, preview, comment }) });
      setEntries((current) => current.map((entry) => (entry.id === entryId ? { ...entry, votedByMe: true, myComment: comment } : entry)));
      if (!editing && !saved.updated) setUsed((count) => count + 1);
      if (!editing) setThanks(true);
      setOpenId(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "投票できません。");
    } finally {
      setSubmitting(false);
    }
  }
  const left = Math.max(0, DEFAULT_MAX_VOTES_PER_USER - used);
  const status = votePageStatus(votingOpen);
  return (
    <div className="page vote-page">
      <h1 className="paper-sign">投票する</h1>
      {status === "loading" || submitting ? (
        <p className="update-note">読み込んでいます。</p>
      ) : status === "open" ? (
        <>
          <p className="vote-remain">あと{left}票</p>
          <p className="update-note">{voteRange ? `投票は${voteRange}です。` : "投票の期間はトップページに書いてあります。"}</p>
          <ol className="step-row"><li><span>1</span>ログイン</li><li><span>2</span>作品を選ぶ</li><li><span>3</span>投票を確定</li></ol>
        </>
      ) : (
        <p className="update-note">投票はまだ始まっていません。</p>
      )}
      {error ? <p className="mt-4 text-sm font-bold text-[#ea580c]">{error}</p> : null}
      <RandomOpenButton
        ids={entries.map((entry) => entry.id)}
        voted={entries.filter((entry) => entry.votedByMe).map((entry) => entry.id)}
        disabled={votingOpen === null}
      />
      <div className="vote-list">
        {entries.map((entry) => {
          const draft = drafts[entry.id] ?? "";
          const writing = openId === entry.id;
          return (
            <article key={entry.id} className={entry.votedByMe ? "vote-card voted" : "vote-card"}>
              <header className="photo-head">
                <VoteFace src={entry.authorIcon || entry.iconUrl} name={entry.displayName || entry.name} />
                <div>
                  <strong>{entry.displayName || "名前は非公開"}</strong>
                  <span className="photo-style">{entry.devStyle === "team" ? "チーム" : "個人"}</span>
                </div>
              </header>
              <div className="vote-main">
                <ListCover
                  entryId={entry.id}
                  name={entry.name}
                  description={entry.description}
                  youtubeId={entry.youtubeId}
                  imageUrl={entry.imageUrl}
                  alt={`${entry.name}のサムネイル`}
                  loading="lazy"
                  quietFallback
                  className="vote-thumb"
                />
                <div className="vote-copy">
                  <h2><Link to={`/apps/${entry.id}`}>{entry.name}</Link></h2>
                  <p className="photo-desc">{entry.description}</p>
                </div>
              </div>
              {status !== "open" || submitting ? null : entry.block ? (
                <p className="vote-block">{voteDenialMessage(entry.block)}</p>
              ) : entry.votedByMe ? (
                <div className="vote-note">
                  <button className="vote-done" type="button" disabled>投票済み✓</button>
                  {entry.myComment ? <p className="vote-mine">{entry.myComment}</p> : null}
                  {writing ? (
                    <>
                      <label>推しポイント（任意）
                        <input maxLength={200} placeholder="どこが好きだった？" value={draft} onChange={(event) => setDrafts((current) => ({ ...current, [entry.id]: event.target.value }))} />
                      </label>
                      <button className="vote-with" type="button" onClick={() => vote(entry.id, draft.trim() || null, true)}>保存する</button>
                    </>
                  ) : (
                    <button className="vote-edit" type="button" onClick={() => { setDrafts((current) => ({ ...current, [entry.id]: entry.myComment ?? "" })); setOpenId(entry.id); }}>{entry.myComment ? "推しポイントを編集" : "推しポイントを書く"}</button>
                  )}
                </div>
              ) : writing ? (
                <div className="vote-note">
                  <label>推しポイント（任意）
                    <input maxLength={200} placeholder="どこが好きだった？" value={draft} onChange={(event) => setDrafts((current) => ({ ...current, [entry.id]: event.target.value }))} />
                  </label>
                  <div className="vote-note-actions">
                    <button className="vote-with" type="button" onClick={() => vote(entry.id, draft.trim() || null, false)}>この内容で投票する</button>
                    <button className="vote-skip" type="button" onClick={() => vote(entry.id, null, false)}>推しポイントなしで投票</button>
                  </div>
                </div>
              ) : (
                <button className="vote-go" type="button" onClick={() => setOpenId(entry.id)}>この作品に投票する</button>
              )}
            </article>
          );
        })}
      </div>
      {thanks ? <ThanksScreen onDone={() => setThanks(false)} /> : null}
    </div>
  );
}

function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const denied = params.get("denied");
  const people = [
    ["tanaka-yui", "田中ゆい"],
    ["festival-admin", "祭の運営"],
  ];
  return (
    <div className="page">
      <h1 className="paper-sign">ログイン</h1>
      <div className="page-stack">
        <a className="github-login" href="/api/auth/github">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          GitHubでログイン
        </a>
        <aside className="soft-card">
          <p>ログインできるのは、RUNTEQのGitHub組織に所属を公開しているメンバーと、運営が承認した人だけです。</p>
          <p className="mt-3">ログインのために保存するのはGitHub IDだけです。名前・メールアドレス・アイコン画像は、ログインのためには保存しません。</p>
          <p className="mt-3">応募フォームでは、作成者名またはチーム名・アイコン・メールアドレスを自分で入力します。作成者名またはチーム名とアイコンは作品ページに出ます。メールアドレスは運営からの連絡にだけ使い、1/31を過ぎたら消します。</p>
          <p className="mt-3"><Link className="font-bold underline" to="/privacy">個人情報の扱いを見る</Link></p>
        </aside>
        {denied === "not-member" ? <AccessGate /> : denied ? <p className="soft-card text-sm leading-7 font-bold text-[#ea580c]">{accessDeniedMessage(denied)}</p> : null}
        {import.meta.env.DEV && import.meta.env.VITE_DEV_LOGIN === "1" ? (
          <div className="grid gap-2">
            {people.map(([login, name]) => (
              <button key={login} className={tones.green} type="button" onClick={() => api("/api/auth/dev", { method: "POST", body: JSON.stringify({ login, name }) }).then(() => navigate("/me"))}>{name} として入る</button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AccessGate() {
  const [gate, setGate] = useState<{ login: string; status: "none" | "pending" | "approved" | "rejected" } | null>(null);
  const [note, setNote] = useState("");
  const [cohort, setCohort] = useState("");
  const [realName, setRealName] = useState("");
  useEffect(() => {
    api<{ login: string; status: "none" | "pending" | "approved" | "rejected" }>("/api/auth/gate")
      .then((data) => {
        setGate(data);
        if (data.status === "pending") setNote("申請を受け付けました。運営の確認を待っています。");
        if (data.status === "rejected") setNote("運営がログインを見送りました。所属を公開すると、申請なしで入れます。");
      })
      .catch(() => setGate(null));
  }, []);
  const login = gate?.login ?? "";
  const peopleUrl = `https://github.com/orgs/runteq/people?query=${encodeURIComponent(login)}`;
  async function request() {
    const data = await api<{ status: string }>("/api/auth/gate", { method: "POST", body: JSON.stringify({ cohort, realName }) });
    if (data.status === "pending") setNote("申請を受け付けました。運営の確認を待っています。");
    if (data.status === "rejected") setNote("運営がログインを見送りました。所属を公開すると、申請なしで入れます。");
    if (data.status === "approved") setNote("承認されています。もう一度ログインしてください。");
    setGate((current) => current ? { ...current, status: data.status as "none" | "pending" | "approved" | "rejected" } : current);
  }
  return (
    <section className="access-gate">
      <h2>まだログインできません</h2>
      <p>ログインできるのは、RUNTEQのメンバーだけです。所属は公開されているか、運営が承認している必要があります。非公開の所属は、このサイトからは確認できません。</p>
      <ol>
        <li>GitHubの People を開く</li>
        <li>自分を探す</li>
        <li>公開設定を Public に変える</li>
        <li>下の「もう一度ログインする」を押す</li>
      </ol>
      <div className="access-actions">
        <a className={tones.green} href={peopleUrl} target="_blank" rel="noreferrer">所属の公開設定を開く</a>
        <a className={tones.red} href="/api/auth/github">もう一度ログインする</a>
      </div>
      {gate && gate.status === "none" ? (
        <form className="access-request" onSubmit={(event) => { event.preventDefault(); request().catch((reason) => setNote(reason instanceof Error ? reason.message : "申請を送れませんでした。")); }}>
          <label>お名前
            <input className="line-input" name="realName" required maxLength={50} autoComplete="name" value={realName} onChange={(event) => setRealName(event.target.value)} />
          </label>
          <label>RUNTEQ期
            <input className="line-input" name="cohort" required maxLength={20} value={cohort} onChange={(event) => setCohort(event.target.value)} placeholder="52" />
          </label>
          <p className="access-request-note">お名前とRUNTEQ期は運営だけが見ます。1/31を過ぎたら消します。</p>
          <button className={tones.red} type="submit">運営に申請する</button>
        </form>
      ) : null}
      {note ? <p className="access-note">{note}</p> : null}
    </section>
  );
}

function Privacy() {
  return (
    <div className="page text-base leading-8">
      <h1 className="paper-sign">個人情報の扱い</h1>
      <p className="mt-4">ログインできるのは、RUNTEQのGitHub組織に所属を公開しているメンバーと、運営が承認した人だけです。</p>
      <p className="mt-3">ログインのために保存するのはGitHub IDだけです。名前・メールアドレス・アイコン画像は、ログインのためには保存しません。</p>
      <p className="mt-3">応募するときに自分で入れるものは、公開されるものと、運営だけが見るものに分かれます。</p>
      <p className="mt-3">公開されるもの: 作成者名またはチーム名、開発スタイル、アイコン、アプリ名、キャッチコピー、説明、なぜ作ったか、技術構成、工夫した点、スクリーンショット、アプリのURL、YouTube動画、読みがな。一覧・作品ページと紹介動画に出ます。</p>
      <p className="mt-3">運営だけが見るもの: お名前、メールアドレス、RUNTEQ期。連絡にだけ使い、1/31を過ぎたら消します。公開のAPIには出しません。</p>
      <p className="mt-3">ログインを申請するときに入れるお名前とRUNTEQ期も、運営だけが見ます。1/31を過ぎたら消します。公開のAPIには出しません。</p>
      <p className="mt-3">ログインで保存するのはGitHub IDだけです。マイページの表示名と、自分でアップロードしたアイコンだけを追加で保存します。未設定のときはGitHubのログイン名とアイコンをその場で表示します。OAuthのトークンは保存しません。</p>
      <p className="mt-6"><Link className="underline" to="/login">ログインへ戻る</Link></p>
    </div>
  );
}

function Me() {
  const { user, ready } = useSession();
  const [entries, setEntries] = useState<{ id: string; name: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [nickname, setNickname] = useState("");
  const [iconSource, setIconSource] = useState<"github" | "upload">("github");
  const [iconKey, setIconKey] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setLoaded(true);
      return;
    }
    setNickname(user.nickname || user.login);
    setIconSource(user.iconKey ? "upload" : "github");
    setIconKey(user.iconKey ?? "");
    api<{ entries: { id: string; name: string }[] }>("/api/me/entries")
      .then((data) => setEntries(data.entries))
      .catch(() => setEntries([]))
      .finally(() => setLoaded(true));
  }, [ready, user]);
  async function uploadIcon(file: File | null) {
    if (!file) return;
    const body = new FormData();
    body.set("file", await squareIconFile(file));
    try {
      const saved = await api<{ path: string }>("/api/uploads/icon", { method: "POST", body });
      setIconKey(saved.path);
      setIconSource("upload");
      setMessage("");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "アイコンを送れませんでした。");
    }
  }
  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/api/me/profile", { method: "POST", body: JSON.stringify({ nickname, iconSource, iconKey }) });
      location.reload();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "保存できませんでした。");
    }
  }
  const preview = iconSource === "upload" && iconKey
    ? (userIcon(iconKey, user?.githubId ?? "") ?? (iconKey.startsWith("/") ? iconKey : `/api/media/${iconKey}`))
    : (user ? (user.avatarUrl || avatarFor(user.githubId) || "") : "");
  return (
    <div className="page">
      <h1 className="paper-sign">マイページ</h1>
      {!ready || !loaded ? <p className="mt-4">読み込んでいます。</p> : !user ? (
        <p className="mt-4">ログインすると応募が出ます。</p>
      ) : (
        <>
          <form className="apply-form mt-6" onSubmit={saveProfile}>
            <label>表示名
              <input name="nickname" required maxLength={30} value={nickname} onChange={(event) => setNickname(event.target.value)} />
            </label>
            <fieldset>
              <legend>アイコン</legend>
              <label className="choice"><input type="radio" name="iconChoice" checked={iconSource !== "upload"} onChange={() => { setIconSource("github"); setIconKey(""); }} /> GitHubのアイコンを使う</label>
              <label className="choice"><input type="radio" name="iconChoice" checked={iconSource === "upload"} onChange={() => setIconSource("upload")} /> 画像をアップロードする</label>
              {iconSource === "upload" ? <IconFileButton onFile={uploadIcon} /> : null}
              {preview ? <img className="entry-icon" src={preview} alt="選んだアイコン" width={64} height={64} /> : null}
            </fieldset>
            <button className={tones.red} type="submit">保存する</button>
            {message ? <p className="text-sm font-bold text-[#ea580c]">{message}</p> : null}
          </form>
          {entries.length > 0 ? (
            <ul className="mine-list">
              {entries.map((item) => (
                <li key={item.id} className="soft-card mine-entry">
                  <Link to={`/apps/${item.id}`}>{item.name}</Link>
                  <Link to={`/apply?id=${item.id}`}>編集する</Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6">
              <p>まだ応募していません</p>
            </div>
          )}
          <AuthorNotes />
          <div className="me-actions">
            <Link to="/apply" className={tones.red}>応募する</Link>
            <button className="me-delete" type="button" onClick={() => api("/api/me", { method: "DELETE" })}>自分のデータを削除する</button>
          </div>
        </>
      )}
    </div>
  );
}

function AuthorNotes() {
  const [notes, setNotes] = useState<{ voter: string; comment: string }[]>([]);
  useEffect(() => {
    api<{ notes: { voter: string; comment: string }[] }>("/api/me/vote-notes")
      .then((data) => setNotes(data.notes))
      .catch(() => setNotes([]));
  }, []);
  if (notes.length === 0) return null;
  return (
    <section className="soft-card">
      <h2 className="section-title">推しポイント</h2>
      {notes.map((note) => <p key={`${note.voter}-${note.comment}`}><strong>{note.voter}</strong> {note.comment}</p>)}
    </section>
  );
}

const OPS_TABS = [
  { id: "apply", label: "応募" },
  { id: "works", label: "作品" },
  { id: "stamps", label: "スタンプ" },
  { id: "vote", label: "投票" },
] as const;

type OpsTab = (typeof OPS_TABS)[number]["id"];

function opsTabFromSearch(value: string | null): OpsTab {
  return OPS_TABS.some((tab) => tab.id === value) ? (value as OpsTab) : "apply";
}

function OpsHome() {
  const [params, setParams] = useSearchParams();
  const tab = opsTabFromSearch(params.get("tab"));
  const [summary, setSummary] = useState<{ users: number; submissions: number; voters: number; comments: number; stamps: number; pageViews: number | null } | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [votingOpen, setVotingOpen] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ users: number; submissions: number; voters: number; comments: number; stamps: number; pageViews: number | null }>("/api/ops/summary")
      .then((data) => setSummary({ users: data.users, submissions: data.submissions, voters: data.voters, comments: data.comments, stamps: data.stamps, pageViews: data.pageViews }))
      .catch(() => setSummary(null));
    api<{ pending: unknown[] }>("/api/ops/approvals")
      .then((data) => setPendingCount(data.pending.length))
      .catch(() => setPendingCount(null));
    api<{ open: boolean }>("/api/ops/voting")
      .then((data) => setVotingOpen(data.open))
      .catch(() => setVotingOpen(null));
  }, []);
  function openTab(next: OpsTab) {
    const fresh = new URLSearchParams(params);
    if (next === "apply") fresh.delete("tab");
    else fresh.set("tab", next);
    setParams(fresh, { replace: true });
  }
  return (
    <div className="page page-wide">
      <h1 className="paper-sign">運営</h1>
      <p className="ops-lede">{votingOpen === null ? "読み込んでいます。" : votingOpen ? "いまは投票を受け付けています。" : "いまは投票を受け付けていません。"}</p>
      {summary || pendingCount !== null ? (
        <div className="ops-stats">
          {summary ? <div className="ops-stat"><b>{summary.users}</b><span>登録した人</span></div> : null}
          {summary ? <div className="ops-stat"><b>{summary.submissions}</b><span>応募された作品</span></div> : null}
          {summary ? <div className="ops-stat"><b>{summary.voters}</b><span>投票した人</span></div> : null}
          {pendingCount !== null ? <div className="ops-stat"><b>{pendingCount}</b><span>確認待ちのログイン</span></div> : null}
          {summary ? <div className="ops-stat"><b>{summary.comments}</b><span>コメント</span></div> : null}
          {summary ? <div className="ops-stat"><b>{summary.stamps}</b><span>スタンプ</span></div> : null}
          {summary ? <div className="ops-stat"><b>{summary.pageViews ?? "—"}</b><span>{PAGE_VIEWS_LABEL}</span></div> : null}
        </div>
      ) : null}
      <nav className="ops-tabs" aria-label="運営メニュー">
        {OPS_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === tab ? "ops-tab ops-tab-on" : "ops-tab"}
            aria-current={item.id === tab ? "page" : undefined}
            onClick={() => openTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {tab === "apply" ? <OpsApply /> : null}
      {tab === "works" ? <OpsWorks /> : null}
      {tab === "stamps" ? <OpsStamps /> : null}
      {tab === "vote" ? <><OpsVoting onChange={setVotingOpen} /><OpsVoteNotes /></> : null}
    </div>
  );
}

function OpsApply() {
  return (
    <>
      <OpsApprovals />
      <OpsContacts />
    </>
  );
}

function OpsContacts() {
  const [rows, setRows] = useState<{ entryId: string; name: string; displayName: string; devStyle: string; realName: string; contact: string; cohort: string }[]>([]);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    api<{ contacts: typeof rows }>("/api/ops/contacts").then((data) => setRows(data.contacts)).catch(() => setRows([]));
  }, []);
  function removeAll() {
    api<{ removed: number }>("/api/ops/contacts/delete", { method: "POST", body: "{}" }).then((data) => {
      setRows([]);
      setConfirming(false);
      setNote(`${data.removed}件を削除しました。`);
    }).catch(() => {
      setConfirming(false);
      setNote("削除できませんでした。");
    });
  }
  return (
    <section className="soft-card">
      <h2 className="section-title">応募者の連絡先</h2>
      <p className="mt-2 text-sm leading-7">運営からの連絡にだけ使います。2027年1月31日を過ぎると、自動で消えます。</p>
      <p className="mt-3">
        <a className="underline" href="/api/ops/contacts.csv">表をファイルに書き出す</a>
      </p>
      {note ? <p className="mt-2 text-sm">{note}</p> : null}
      <div className="ops-table-wrap">
        <table className="contact-table">
          <thead>
            <tr><th>アプリ</th><th>作成者名またはチーム名</th><th>開発スタイル</th><th>お名前</th><th>メールアドレス</th><th>期</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.entryId}>
                <td>{row.name}</td>
                <td>{row.displayName}</td>
                <td>{row.devStyle === "team" ? "チーム" : "個人"}</td>
                <td>{row.realName}</td>
                <td>{row.contact}</td>
                <td>{row.cohort}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ops-danger">
        {confirming ? (
          <div className="ops-danger-box">
            <p>応募者の連絡先を、今すぐ全部消します。いったん消すと、元には戻せません。</p>
            <div className="ops-danger-actions">
              <button className="ops-danger-confirm" type="button" onClick={removeAll}>本当に全部消す</button>
              <button className="ops-danger-cancel" type="button" onClick={() => setConfirming(false)}>やめる</button>
            </div>
          </div>
        ) : (
          <button className="ops-danger-open" type="button" onClick={() => setConfirming(true)}>連絡先を全部消す</button>
        )}
      </div>
    </section>
  );
}

function OpsVoting({ onChange }: { onChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ open: boolean }>("/api/ops/voting").then((data) => setOpen(data.open)).catch(() => setError("投票の状態を読めませんでした。"));
  }, []);
  async function toggle(next: boolean) {
    const question = next ? "投票を開始します。" : "投票を締め切ります。";
    if (!window.confirm(question)) return;
    setError("");
    try {
      const saved = await api<{ open: boolean }>("/api/ops/voting", { method: "POST", body: JSON.stringify({ open: next }) });
      setOpen(saved.open);
      onChange?.(saved.open);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存できませんでした。");
    }
  }
  return (
    <section className="soft-card">
      <h2 className="section-title">投票を受け付ける</h2>
      <p className="mt-2 text-sm leading-7">{open === null ? "読み込んでいます。" : open ? "いまは投票を受け付けています。締切もここからです。" : "いまは止まっています。開始すると、投票ページで票を入れられるようになります。"}</p>
      {open === false ? <button className={`${tones.red} mt-3`} type="button" onClick={() => toggle(true)}>投票を開始する</button> : null}
      {open === true ? <button className="mt-3 text-sm font-bold text-[#ea580c] underline" type="button" onClick={() => toggle(false)}>投票を締め切る</button> : null}
      {error ? <p className="mt-2 text-sm font-bold text-[#ea580c]">{error}</p> : null}
    </section>
  );
}

function OpsVoteNotes() {
  type Note = { entryId: string; entryName: string; author: string; voter: string; comment: string };
  const [notes, setNotes] = useState<Note[]>([]);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    api<{ notes: Note[] }>("/api/ops/vote-notes")
      .then((data) => setNotes(data.notes))
      .catch(() => setNotes([]));
  }, []);
  const apps: { id: string; name: string; author: string; comments: Note[] }[] = [];
  for (const note of notes) {
    const current = apps.find((app) => app.id === note.entryId);
    if (current) current.comments.push(note);
    else apps.push({ id: note.entryId, name: note.entryName, author: note.author, comments: [note] });
  }
  async function copyApp(app: (typeof apps)[number]) {
    const lines = [
      `${app.name}（${app.comments.length}件）`,
      ...(app.author ? [`作成者：${app.author}`, ""] : [""]),
      ...app.comments.map((note) => note.comment),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n").trim() + "\n");
      setCopied(app.id);
    } catch {
      setCopied("");
    }
  }
  return (
    <section className="soft-card">
      <h2 className="section-title">投票のひとこと</h2>
      <p className="mt-2 text-sm leading-7">作品ごとにまとめています。発表の日まで、作者には出ません。</p>
      {notes.length > 0 ? (
        <p className="mt-3">
          <a className="underline" href="/api/ops/vote-notes.csv">表をファイルに書き出す</a>
        </p>
      ) : null}
      {notes.length === 0 ? <p className="mt-3 text-sm">まだありません。</p> : apps.map((app) => (
        <div key={app.id} className="vote-ops-app">
          <div className="vote-ops-head">
            <h3>{app.name}<span className="vote-ops-count">{app.comments.length}件</span></h3>
            <button className="vote-ops-copy" type="button" onClick={() => copyApp(app)}>{copied === app.id ? "コピーしました" : "この作品のひとことをコピー"}</button>
          </div>
          {app.author ? <p className="vote-ops-author">作成者：{app.author}</p> : null}
          {app.comments.map((note) => (
            <p key={`${note.voter}-${note.comment}`}><strong>{note.voter}</strong> {note.comment}</p>
          ))}
        </div>
      ))}
    </section>
  );
}

function OpsApprovals() {
  const [pending, setPending] = useState<{ githubId: string; login: string | null; avatarUrl: string | null; profileUrl: string | null; realName: string; cohort: string }[]>([]);
  const [approved, setApproved] = useState<typeof pending>([]);
  function load() {
    api<{ pending: typeof pending; approved: typeof pending }>("/api/ops/approvals")
      .then((data) => {
        setPending(data.pending);
        setApproved(data.approved);
      })
      .catch(() => {
        setPending([]);
        setApproved([]);
      });
  }
  useEffect(load, []);
  function act(githubId: string, event: "approve" | "reject" | "revoke") {
    api(`/api/ops/approvals/${githubId}`, { method: "POST", body: JSON.stringify({ event }) }).then(load);
  }
  function row(person: (typeof pending)[number], actions: ReactNode) {
    return (
      <li key={person.githubId} className="approval-row">
        {person.avatarUrl ? <img className="entry-icon" src={person.avatarUrl} alt="" width={40} height={40} /> : null}
        <span>{person.login ?? person.githubId}</span>
        {person.realName ? <span>お名前 {person.realName}</span> : null}
        {person.cohort ? <span>期 {person.cohort}</span> : null}
        {person.profileUrl ? <a className="underline" href={person.profileUrl} target="_blank" rel="noreferrer">プロフィール</a> : null}
        {actions}
      </li>
    );
  }
  return (
    <section className="soft-card">
      <h2 className="section-title">ログインの申請</h2>
      <p className="mt-2 text-sm leading-7">GitHubの所属を公開していない人から届いた申請です。卒業生は、下の欄にユーザー名を入れると入れます。</p>
      {pending.length === 0 ? <p className="mt-3 text-sm">いま確認待ちの申請はありません。</p> : null}
      <ul>
        {pending.map((person) => row(person, <>
          <button className="text-sm underline" type="button" onClick={() => act(person.githubId, "approve")}>承認する</button>
          <button className="text-sm underline" type="button" onClick={() => act(person.githubId, "reject")}>見送り</button>
        </>))}
      </ul>
      {approved.length > 0 ? (
        <details className="approval-approved">
          <summary>{approvedToggleLabel(approved.length)}</summary>
          <ul>
            {approved.map((person) => row(person, <button className="text-sm underline" type="button" onClick={() => act(person.githubId, "revoke")}>承認を取り消す</button>))}
          </ul>
        </details>
      ) : null}
      <AllowForm onAdded={load} />
    </section>
  );
}

function AllowForm({ onAdded }: { onAdded?: () => void }) {
  const [login, setLogin] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await api<{ githubId: string }>("/api/ops/allowlist", { method: "POST", body: JSON.stringify({ login }) });
      setSaved("この人を入れました。");
      setLogin("");
      setError("");
      onAdded?.();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "";
      setSaved("");
      setError(message.includes("取れません") || message.includes("数値ID") ? "そのユーザー名は見つかりませんでした。" : (message || "追加できませんでした。"));
    }
  }
  return (
    <form className="ops-allow" onSubmit={submit}>
      <label className="text-sm">卒業生の GitHub ユーザー名
        <input className="line-input mt-1 h-11" placeholder="例：hanako-runteq" value={login} onChange={(event) => setLogin(event.target.value)} />
      </label>
      <button className={`${tones.green} mt-3`} type="submit">この人を入れる</button>
      {saved ? <p className="mt-2 text-sm">{saved}</p> : null}
      {error ? <p className="mt-2 text-sm font-bold text-[#ea580c]">{error}</p> : null}
    </form>
  );
}


function OpsWorks() {
  const [rows, setRows] = useState<{ id: string; name: string; displayName: string; submittedOn: string }[] | null>(null);
  useEffect(() => {
    api<{ works: { id: string; name: string; displayName: string; submittedOn: string }[] }>("/api/ops/works")
      .then((data) => setRows(data.works))
      .catch(() => setRows([]));
  }, []);
  return (
    <section className="soft-card">
      <h2 className="section-title">作品</h2>
      {rows === null ? <p className="mt-3 text-sm">読み込んでいます。</p> : null}
      {rows && rows.length === 0 ? <p className="mt-3 text-sm">まだありません。</p> : null}
      {rows && rows.length > 0 ? (
        <div className="ops-table-wrap">
          <table className="contact-table ops-works-table">
            <thead>
              <tr>
                <th>アプリ</th>
                <th>作成者名またはチーム名</th>
                <th>応募日</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td><Link className="underline" to={`/apps/${row.id}`}>{row.name}</Link></td>
                  <td>{row.displayName}</td>
                  <td>{row.submittedOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function OpsStamps() {
  const [rows, setRows] = useState<{ id: string; label: string; src: string; hidden: boolean }[]>([]);
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  function load() {
    api<{ stamps: typeof rows }>("/api/stamps").then((data) => setRows(data.stamps)).catch(() => setRows([]));
  }
  useEffect(load, []);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("画像を選んでください。");
      return;
    }
    const body = new FormData();
    body.set("label", label);
    body.set("file", file);
    try {
      await api("/api/ops/stamps", { method: "POST", body });
      setLabel("");
      setFile(null);
      setError("");
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "追加できませんでした。");
    }
  }
  async function move(index: number, direction: -1 | 1) {
    const next = [...rows];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setRows(next);
    await api("/api/ops/stamps/reorder", { method: "POST", body: JSON.stringify({ ids: next.map((row) => row.id) }) });
  }
  return (
    <>
      <form className="soft-card grid gap-3" onSubmit={add}>
        <h2 className="section-title">スタンプ</h2>
        <p className="text-sm leading-7">作品ページで押せる反応です。画像を追加したり、順番を変えたり、一時的に隠せます。</p>
        <input className="line-input h-11" placeholder="表示名" value={label} onChange={(event) => setLabel(event.target.value)} required />
        <div className="ops-file">
          <button className="file-pick" type="button" onClick={() => fileInput.current?.click()}>画像を選ぶ</button>
          <input
            ref={fileInput}
            aria-label="スタンプ画像"
            type="file"
            accept="image/png,image/gif,image/webp,image/svg+xml"
            hidden
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              event.currentTarget.value = "";
            }}
          />
          <span className="text-sm">{file ? `${file.name} を選びました` : "まだ選んでいません"}</span>
        </div>
        {error ? <p className="text-sm font-bold text-[#ea580c]">{error}</p> : null}
        <button className={tones.red} type="submit">スタンプを追加</button>
      </form>
      <ul className="mt-8 grid gap-3">
        {rows.map((row, index) => (
          <li key={row.id} className="soft-card flex flex-wrap items-center gap-3">
            <img className="stamp-ops" src={row.src} alt={row.label} title={row.label} width={48} height={48} />
            <input className="line-input h-10" defaultValue={row.label} aria-label={`${row.label}の表示名`} onBlur={(event) => { if (event.target.value !== row.label) api(`/api/ops/stamps/${row.id}`, { method: "POST", body: JSON.stringify({ event: "rename", label: event.target.value }) }).then(load); }} />
            <button type="button" className="text-sm underline" onClick={() => move(index, -1)}>上へ</button>
            <button type="button" className="text-sm underline" onClick={() => move(index, 1)}>下へ</button>
            <button type="button" className="text-sm underline" onClick={() => api(`/api/ops/stamps/${row.id}`, { method: "POST", body: JSON.stringify({ event: row.hidden ? "show" : "hide" }) }).then(load)}>{row.hidden ? "表示する" : "隠す"}</button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function App() {
  return (
    <StampCatalogProvider>
    <Shell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/apps" element={<Apps />} />
        <Route path="/apps/:id" element={<Detail />} />
        <Route path="/apply" element={<Apply />} />
        <Route path="/vote" element={<Vote />} />
        <Route path="/login" element={<Login />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/me" element={<Me />} />
        <Route path="/ops" element={<OpsHome />} />
        <Route path="/ops/videos" element={<Navigate to="/ops" replace />} />
        <Route path="/ops/stamps" element={<Navigate to="/ops?tab=stamps" replace />} />
      </Routes>
    </Shell>
    </StampCatalogProvider>
  );
}
