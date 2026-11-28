"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { filterLivePosts, type LiveKind, type LivePost } from "@/lib/db/community";
import { relativeTime } from "@/lib/relative-time";
import { FESTIVAL_STAMPS } from "@/lib/stamps";

type Feed = { posts: LivePost[]; votesRecent: number; votingNow: number };
type Tab = "all" | LiveKind;

const tabs: { id: Tab; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "vote", label: "投票" },
  { id: "comment", label: "コメント" },
  { id: "stamp", label: "スタンプ" },
];

export function LiveFeed({ initial, tall = false }: { initial: Feed; tall?: boolean }) {
  const [posts, setPosts] = useState(initial.posts);
  const [fresh, setFresh] = useState<LivePost[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [copied, setCopied] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const visible = filterLivePosts(posts, tab);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    const load = () => {
      fetch("/api/live")
        .then((response) => response.json())
        .then((data: Feed) => {
          setPosts((current) => {
            const known = new Set(current.map((post) => post.id));
            const novel = data.posts.filter((post) => !known.has(post.id));
            if (novel.length === 0) return current;
            if (window.scrollY > 120) {
              setFresh((pending) => [...novel.filter((post) => !pending.some((item) => item.id === post.id)), ...pending]);
              return current;
            }
            return [...novel, ...current].slice(0, 40);
          });
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(load, 10000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(tick);
    };
  }, []);

  function showFresh() {
    setPosts((current) => [...fresh, ...current].slice(0, 40));
    setFresh([]);
    document.querySelector(".timeline")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function share(post: LivePost) {
    const url = `${window.location.origin}/apps/${post.appId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(post.id);
    } catch {
      setCopied("");
    }
  }

  return (
    <section className={tall ? "timeline timeline-page" : "timeline"}>
      <header className="timeline-sticky">
        <div className="timeline-title-row">
          {tall ? <h2>いまの流れ</h2> : <h2>ライブ</h2>}
          {tall ? null : <Link href="/live">全体を見る</Link>}
        </div>
        <div className="timeline-tabs" role="tablist" aria-label="タイムラインの種類">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "timeline-tab on" : "timeline-tab"}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {fresh.length > 0 ? (
          <button type="button" className="timeline-pill" onClick={showFresh}>
            新しい投稿 {fresh.length}件
          </button>
        ) : null}
      </header>
      <ol>
        {visible.length === 0 ? <li className="timeline-empty">このタブの投稿はまだありません。</li> : null}
        {visible.map((post) => (
          <li key={post.id} className="timeline-post">
            <span className="timeline-avatar" aria-hidden="true">
              {post.name.slice(0, 1)}
            </span>
            <div>
              <p className="timeline-name">
                <strong>{post.name}</strong>
                <span>@{post.login}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={new Date(post.createdAt).toISOString()}>{relativeTime(post.createdAt, now)}</time>
              </p>
              <p className="timeline-body">{post.text}</p>
              <Link href={`/apps/${post.appId}`} className="timeline-card">
                {post.appImage ? <img src={post.appImage} alt="" /> : <span className="timeline-fallback">祭</span>}
                <span>
                  <strong>{post.appName}</strong>
                  <em>作品を見る</em>
                </span>
              </Link>
              <div className="timeline-actions">
                <Link href={`/apps/${post.appId}#comments`} className="timeline-action" title="コメント">
                  <CommentIcon />
                  <span>{post.commentCount}</span>
                </Link>
                <span className="timeline-reacts" title="スタンプ">
                  <StampIcon />
                  {post.reactions.length === 0 ? <span>0</span> : null}
                  {post.reactions.map((reaction) => {
                    const custom = FESTIVAL_STAMPS.find((item) => item.id === reaction.stamp);
                    return (
                      <span key={reaction.stamp} className="timeline-react">
                        {custom ? custom.label : reaction.stamp}
                        <span>{reaction.count}</span>
                      </span>
                    );
                  })}
                </span>
                <button type="button" className="timeline-action" title="リンクをコピー" onClick={() => share(post)}>
                  <ShareIcon />
                  <span>{copied === post.id ? "コピーしました" : "共有"}</span>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M5 6h14v9H8l-3 3V6z" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function StampIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 20s-6-3.6-6-8a3.4 3.4 0 0 1 6-2 3.4 3.4 0 0 1 6 2c0 4.4-6 8-6 8z" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M8 12l4-4 4 4M12 8v9M6 19h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
