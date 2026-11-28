"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LivePost } from "@/lib/db/community";
import { relativeTime } from "@/lib/relative-time";

type Feed = { posts: LivePost[]; votesRecent: number; votingNow: number };

export function LiveFeed({ initial, tall = false }: { initial: Feed; tall?: boolean }) {
  const [posts, setPosts] = useState(initial.posts);
  const [fresh, setFresh] = useState<LivePost[]>([]);
  const [counts, setCounts] = useState({ votesRecent: initial.votesRecent, votingNow: initial.votingNow });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    const load = () => {
      fetch("/api/live")
        .then((response) => response.json())
        .then((data: Feed) => {
          setCounts({ votesRecent: data.votesRecent, votingNow: data.votingNow });
          setPosts((current) => {
            const known = new Set(current.map((post) => post.id));
            const novel = data.posts.filter((post) => !known.has(post.id));
            if (novel.length === 0) return current;
            if (window.scrollY > 180) {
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className={tall ? "timeline timeline-tall" : "timeline"}>
      <header className="timeline-head">
        <p className="eyebrow">LIVE</p>
        <p className="live-count">
          直近15分の投票 {counts.votesRecent} ／ 投票した人 {counts.votingNow}
        </p>
        {tall ? null : (
          <Link href="/live" className="text-sm font-bold text-[#b11b3d]">
            タイムラインを開く
          </Link>
        )}
      </header>
      {fresh.length > 0 ? (
        <button type="button" className="timeline-pill" onClick={showFresh}>
          新しい投稿 {fresh.length}
        </button>
      ) : null}
      <ol>
        {posts.map((post) => (
          <li key={post.id} className="timeline-post">
            <span className="timeline-avatar">{post.name.slice(0, 1)}</span>
            <div>
              <p className="timeline-name">
                <strong>{post.name}</strong>
                <span>@{post.login}</span>
                <time dateTime={new Date(post.createdAt).toISOString()}>{relativeTime(post.createdAt, now)}</time>
              </p>
              <p>{post.text}</p>
              <Link href={`/apps/${post.appId}`} className="timeline-card">
                {post.appImage ? <img src={post.appImage} alt="" /> : <span className="timeline-fallback">祭</span>}
                <span>{post.appName}</span>
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
