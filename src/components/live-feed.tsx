"use client";

import { useEffect, useState } from "react";
import { FESTIVAL_STAMPS } from "@/lib/stamps";

type Feed = {
  votingNow: number;
  votesRecent: number;
  comments: { id: string; author: string; appName: string; body: string }[];
  stamps: { stamp: string; appName: string; createdAt: number }[];
};

const emptyFeed: Feed = { votingNow: 0, votesRecent: 0, comments: [], stamps: [] };

export function LiveFeed({ initial = emptyFeed }: { initial?: Feed }) {
  const [feed, setFeed] = useState<Feed>(initial);
  useEffect(() => {
    const load = () => {
      fetch("/api/live")
        .then((response) => response.json())
        .then((data: Feed) => setFeed(data))
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 10000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <aside className="live-feed">
      <p className="eyebrow">LIVE</p>
      <p className="live-count">
        直近15分の投票 {feed.votesRecent} ／ 投票した人 {feed.votingNow}
      </p>
      <ul>
        {feed.comments.length === 0 ? <li>新しいコメントはまだありません。</li> : null}
        {feed.comments.map((comment) => (
          <li key={comment.id}>
            <strong>{comment.author}</strong> が {comment.appName} に「{comment.body}」
          </li>
        ))}
      </ul>
      <div className="live-stamps" aria-hidden="true">
        {feed.stamps.map((stamp, index) => {
          const custom = FESTIVAL_STAMPS.find((item) => item.id === stamp.stamp);
          return (
            <span key={`${stamp.createdAt}-${index}`} className="live-stamp" style={{ animationDelay: `${index * 0.2}s` }}>
              {custom ? custom.label : stamp.stamp}
            </span>
          );
        })}
      </div>
    </aside>
  );
}
