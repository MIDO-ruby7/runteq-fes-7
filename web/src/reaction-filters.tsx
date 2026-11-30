import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { parseStampParam } from "../../src/lib/list-search";
import { api } from "./api";
import { PhotoPost, useSession, type StampCount } from "./talk";

type Card = {
  id: string;
  name: string;
  description: string;
  appUrl?: string;
  displayName: string;
  devStyle?: string;
  iconUrl?: string;
  authorIcon?: string;
  imageUrl: string | null;
  ogImage?: string | null;
  youtubeId?: string;
  stamps: StampCount[];
  mine?: string[];
  commentCount?: number;
  createdAt: number;
};

/** Like and stamp filters, ready for a page other than the app list. */
export function ReactionFilters() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const like = params.get("like") === "1";
  const stamped = params.get("stamped") === "1";
  const selectedStamps = parseStampParam(params.get("stamp") ?? "");
  const [stamps, setStamps] = useState<{ id: string; label: string; src: string; hidden?: boolean }[]>([]);
  const [entries, setEntries] = useState<Card[] | null>(null);
  useEffect(() => {
    if (!user) return;
    api<{ stamps: { id: string; label: string; src: string; hidden?: boolean }[] }>("/api/stamps")
      .then((data) => setStamps(data.stamps.filter((item) => !item.hidden && item.id !== "❤️" && item.src)))
      .catch(() => setStamps([]));
  }, [user]);
  const filtering = like || stamped || selectedStamps.length > 0;
  useEffect(() => {
    if (!user || !filtering) {
      setEntries([]);
      return;
    }
    const query = new URLSearchParams();
    if (like) query.set("like", "1");
    if (stamped) query.set("stamped", "1");
    if (selectedStamps.length > 0) query.set("stamp", selectedStamps.join(","));
    api<{ entries: Card[] }>(`/api/entries?${query.toString()}`)
      .then((data) => setEntries(data.entries))
      .catch(() => setEntries([]));
  }, [user, filtering, like, stamped, selectedStamps.join(",")]);
  if (!user) return null;
  function setFlag(key: "like" | "stamped", on: boolean) {
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (on) copy.set(key, "1");
      else copy.delete(key);
      return copy;
    }, { replace: true });
  }
  function toggleStamp(id: string) {
    const next = new Set(selectedStamps);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    const value = [...next].join(",");
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (value) copy.set("stamp", value);
      else copy.delete("stamp");
      return copy;
    }, { replace: true });
  }
  return (
    <section className="apply-reactions">
      <h2>自分の反応</h2>
      <div className="list-filters">
        <div className="filter-pills">
          <button type="button" className={like ? "filter-pill on" : "filter-pill"} aria-pressed={like} onClick={() => setFlag("like", !like)}>いいねした作品</button>
          <button type="button" className={stamped ? "filter-pill on" : "filter-pill"} aria-pressed={stamped} onClick={() => setFlag("stamped", !stamped)}>スタンプを押した作品</button>
        </div>
        <div className="stamp-picks" role="group" aria-label="スタンプ">
          {stamps.map((item) => {
            const on = selectedStamps.includes(item.id);
            return (
              <button key={item.id} type="button" className={on ? "stamp-pick on" : "stamp-pick"} aria-pressed={on} aria-label={item.label} onClick={() => toggleStamp(item.id)}>
                <img src={item.src} alt="" />
              </button>
            );
          })}
        </div>
        {filtering ? <button className="list-clear" type="button" onClick={() => setParams((current) => {
          const copy = new URLSearchParams(current);
          copy.delete("like");
          copy.delete("stamped");
          copy.delete("stamp");
          return copy;
        }, { replace: true })}>条件をクリア</button> : null}
      </div>
      {!filtering ? <p className="empty-state">いいねかスタンプを選ぶと、作品が出ます。</p> : entries === null ? <p className="empty-state">作品を読み込んでいます。</p> : entries.length === 0 ? (
        <p className="empty-state">条件に合う作品はありません。</p>
      ) : (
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
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
