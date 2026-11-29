import { createContext, FormEvent, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FESTIVAL_STAMPS, HEART_STAMP, stampById } from "../../src/lib/stamps";
import { api, type SessionUser } from "./api";

export type StampCount = { stamp: string; count: number };

export type TalkComment = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: number;
  name: string;
  login: string;
  avatarUrl?: string | null;
  author: boolean;
  stamps: StampCount[];
  hearts: number;
  mine: string[];
  replies: TalkComment[];
};

const CHIPS = ["ここが好き", "使ってみた", "質問", "応援"] as const;

const STARTERS: Record<(typeof CHIPS)[number], string> = {
  ここが好き: "ここが好き。",
  使ってみた: "使ってみた。",
  質問: "質問です。",
  応援: "応援しています。",
};

export function useSession() {
  const [user, setUser] = useState<SessionUser>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    api<{ user: SessionUser }>("/api/session")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);
  return { user, ready };
}

export type CatalogStamp = { id: string; label: string; src: string; hidden: boolean };

const StampCatalogContext = createContext<CatalogStamp[]>([]);

export function StampCatalogProvider({ children }: { children: ReactNode }) {
  const [stamps, setStamps] = useState<CatalogStamp[]>([]);
  useEffect(() => {
    api<{ stamps: CatalogStamp[] }>("/api/stamps").then((data) => setStamps(data.stamps)).catch(() => setStamps([]));
  }, []);
  return <StampCatalogContext.Provider value={stamps}>{children}</StampCatalogContext.Provider>;
}

export function useStampCatalog() {
  return useContext(StampCatalogContext);
}

function useStamp(id: string): { label: string; src: string } | undefined {
  const catalog = useStampCatalog();
  return catalog.find((stamp) => stamp.id === id) ?? stampById(id);
}

export function usePickerStamps() {
  const catalog = useStampCatalog();
  if (catalog.length === 0) return FESTIVAL_STAMPS.map((stamp) => ({ id: stamp.id, label: stamp.label, src: stamp.src }));
  return catalog.filter((stamp) => !stamp.hidden);
}

export function StampArt({ id, size }: { id: string; size: number }) {
  const stamp = useStamp(id);
  const [still, setStill] = useState<string | null>(null);
  const animated = Boolean(stamp?.src.endsWith(".gif"));
  useEffect(() => {
    if (!stamp || !animated) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cancelled = false;
    const apply = () => {
      if (!media.matches) {
        setStill(null);
        return;
      }
      const image = new Image();
      image.onload = () => {
        if (cancelled) return;
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || size;
        canvas.height = image.naturalHeight || size;
        canvas.getContext("2d")?.drawImage(image, 0, 0);
        setStill(canvas.toDataURL("image/png"));
      };
      image.src = stamp.src;
    };
    apply();
    media.addEventListener("change", apply);
    return () => {
      cancelled = true;
      media.removeEventListener("change", apply);
    };
  }, [animated, stamp, size]);
  if (!stamp) return <span title={id}>{id}</span>;
  return (
    <img
      src={still ?? stamp.src}
      alt={stamp.label}
      title={stamp.label}
      width={size}
      height={size}
      style={{ width: size, height: size, objectFit: "contain", objectPosition: "center" }}
    />
  );
}

function shortTime(ts: number) {
  const minutes = Math.round((Date.now() - ts) / 60000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}時間`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}日`;
  return new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric" }).format(ts);
}

function bump(counts: StampCount[], stamp: string, added: boolean): StampCount[] {
  const current = counts.find((item) => item.stamp === stamp);
  if (!current && added) return [...counts, { stamp, count: 1 }];
  return counts
    .map((item) => (item.stamp === stamp ? { ...item, count: item.count + (added ? 1 : -1) } : item))
    .filter((item) => item.count > 0);
}

export function StampPicker({
  targetType,
  targetId,
  counts,
  mine,
  user,
}: {
  targetType: "entry" | "comment";
  targetId: string;
  counts: StampCount[];
  mine: string[];
  user: SessionUser;
}) {
  const navigate = useNavigate();
  const [localCounts, setCounts] = useState(counts);
  const [localMine, setMine] = useState(mine);
  useEffect(() => setCounts(counts), [counts]);
  useEffect(() => setMine(mine), [mine]);

  async function press(stamp: string) {
    if (!user) {
      navigate("/login");
      return;
    }
    const added = !localMine.includes(stamp);
    const previousCounts = localCounts;
    const previousMine = localMine;
    setCounts(bump(localCounts, stamp, added));
    setMine(added ? [...localMine, stamp] : localMine.filter((item) => item !== stamp));
    try {
      await api("/api/reactions", { method: "POST", body: JSON.stringify({ targetType, targetId, stamp }) });
    } catch {
      setCounts(previousCounts);
      setMine(previousMine);
    }
  }

  const pickerStamps = usePickerStamps();
  return (
    <div className="stamp-picker" role="group" aria-label="スタンプ">
      {pickerStamps.map((stamp) => {
        const count = localCounts.find((item) => item.stamp === stamp.id)?.count ?? 0;
        const on = localMine.includes(stamp.id);
        return (
          <button key={stamp.id} type="button" className={on ? "stamp-button on" : "stamp-button"} title={stamp.label} onClick={() => press(stamp.id)}>
            <StampArt id={stamp.id} size={48} />
            {count > 0 ? <span>{count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

function Composer({
  user,
  placeholder,
  onSubmit,
}: {
  user: NonNullable<SessionUser>;
  placeholder: string;
  onSubmit: (body: string) => Promise<void>;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const left = 500 - body.length;

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = body.trim();
    if (!text || text.length > 500 || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(text);
      setBody("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "送れませんでした。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="talk-compose" onSubmit={submit}>
      {user.avatarUrl ? <img className="talk-avatar" src={user.avatarUrl} alt="" /> : <span className="talk-avatar" aria-hidden="true">{user.name.slice(0, 1)}</span>}
      <div className="talk-compose-main">
        <textarea
          value={body}
          maxLength={500}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(event) => setBody(event.target.value)}
        />
        <div className="talk-chips">
          {CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setBody((current) => (current.trim() ? current : STARTERS[chip]))}
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="talk-compose-bar">
          <span className={left < 40 ? "talk-count warn" : "talk-count"}>{body.length} / 500</span>
          {error ? <span className="talk-error">{error}</span> : null}
          <button className="talk-send" type="submit" disabled={busy || body.trim().length === 0}>コメントする</button>
        </div>
      </div>
    </form>
  );
}

function CommentRow({
  comment,
  user,
  entryId,
  ownerId,
  onReply,
  depth,
}: {
  comment: TalkComment;
  user: SessionUser;
  entryId: string;
  ownerId: string;
  onReply: (parentId: string, body: string) => Promise<void>;
  depth: "top" | "reply";
}) {
  const [open, setOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const [hearts, setHearts] = useState(comment.hearts);
  const [mine, setMine] = useState(comment.mine);
  const [stamps, setStamps] = useState(comment.stamps);
  const [picker, setPicker] = useState(false);
  const pickerStamps = usePickerStamps();
  const navigate = useNavigate();
  const liked = mine.includes(HEART_STAMP);
  const catalog = useStampCatalog();

  async function react(stamp: string) {
    if (!user) {
      navigate("/login");
      return;
    }
    const added = !mine.includes(stamp);
    const previous = { hearts, mine, stamps };
    if (stamp === HEART_STAMP) setHearts(hearts + (added ? 1 : -1));
    else setStamps(bump(stamps, stamp, added));
    setMine(added ? [...mine, stamp] : mine.filter((item) => item !== stamp));
    try {
      await api("/api/reactions", { method: "POST", body: JSON.stringify({ targetType: "comment", targetId: comment.id, stamp }) });
    } catch {
      setHearts(previous.hearts);
      setMine(previous.mine);
      setStamps(previous.stamps);
    }
  }

  return (
    <article className={depth === "reply" ? "talk-row talk-reply" : "talk-row"}>
      {comment.avatarUrl ? <img className="talk-avatar" src={comment.avatarUrl} alt="" /> : <span className="talk-avatar" aria-hidden="true">{comment.name.slice(0, 1)}</span>}
      <div>
        <p className="talk-name">
          <strong>{comment.name}</strong>
          {comment.author ? <span className="talk-author">作者</span> : null}
          <time dateTime={new Date(comment.createdAt).toISOString()}>{shortTime(comment.createdAt)}</time>
        </p>
        <p className="talk-body">{comment.body}</p>
        <div className="talk-actions">
          {depth === "top" ? (
            <button type="button" onClick={() => { setOpen(true); setReplying(true); }}>
              返信{comment.replies.length > 0 ? ` ${comment.replies.length}` : ""}
            </button>
          ) : null}
          {stamps.map((item) => (
            <button key={item.stamp} type="button" className={mine.includes(item.stamp) ? "on" : undefined} title={catalog.find((stamp) => stamp.id === item.stamp)?.label ?? stampById(item.stamp)?.label ?? item.stamp} onClick={() => react(item.stamp)}>
              <StampArt id={item.stamp} size={28} />
              <span>{item.count}</span>
            </button>
          ))}
          <button type="button" title="スタンプ" onClick={() => (user ? setPicker((value) => !value) : navigate("/login"))}>＋</button>
          <button type="button" className={liked ? "talk-heart on" : "talk-heart"} aria-label="いいね" onClick={() => react(HEART_STAMP)}>
            ♥ {hearts > 0 ? hearts : ""}
          </button>
        </div>
        {picker ? (
          <div className="talk-mini-picker">
            {pickerStamps.map((stamp) => (
              <button key={stamp.id} type="button" title={stamp.label} onClick={() => react(stamp.id)}>
                <StampArt id={stamp.id} size={36} />
              </button>
            ))}
          </div>
        ) : null}
        {replying && user ? (
          <Composer user={user} placeholder={`${comment.name}さんに返信`} onSubmit={async (body) => { await onReply(comment.id, body); setReplying(false); setOpen(true); }} />
        ) : null}
        {depth === "top" && comment.replies.length > 0 ? (
          <div className="talk-thread">
            <button type="button" className="talk-toggle" onClick={() => setOpen((value) => !value)}>
              {open ? "返信を隠す" : `返信を表示 ${comment.replies.length}`}
            </button>
            {open
              ? comment.replies.map((reply) => (
                  <CommentRow key={reply.id} comment={reply} user={user} entryId={entryId} ownerId={ownerId} onReply={onReply} depth="reply" />
                ))
              : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function CommentSection({
  entryId,
  ownerId,
  initial,
}: {
  entryId: string;
  ownerId: string;
  initial: TalkComment[];
}) {
  const { user, ready } = useSession();
  const [threads, setThreads] = useState(initial);
  const [burst, setBurst] = useState(false);
  useEffect(() => setThreads(initial), [initial]);

  function celebrate() {
    setBurst(true);
    window.setTimeout(() => setBurst(false), 1200);
  }

  async function publish(body: string, parentId: string | null) {
    if (!user) return;
    const tempId = `tmp-${crypto.randomUUID()}`;
    const temp: TalkComment = {
      id: tempId,
      parentId,
      body,
      createdAt: Date.now(),
      name: user.name,
      login: user.login,
      author: user.id === ownerId,
      stamps: [],
      hearts: 0,
      mine: [],
      replies: [],
    };
    setThreads((current) => {
      if (!parentId) return [{ ...temp, replies: [] }, ...current];
      return current.map((thread) => (thread.id === parentId ? { ...thread, replies: [...thread.replies, temp] } : thread));
    });
    celebrate();
    try {
      const saved = await api<{ comment: TalkComment }>(`/api/comments`, {
        method: "POST",
        body: JSON.stringify({ entryId, body, parentId }),
      });
      setThreads((current) =>
        current.map((thread) => {
          if (thread.id === tempId) return { ...saved.comment, replies: [] };
          return { ...thread, replies: thread.replies.map((reply) => (reply.id === tempId ? { ...saved.comment, replies: [] } : reply)) };
        }),
      );
    } catch (error) {
      setThreads((current) =>
        current
          .filter((thread) => thread.id !== tempId)
          .map((thread) => ({ ...thread, replies: thread.replies.filter((reply) => reply.id !== tempId) })),
      );
      throw error;
    }
  }

  return (
    <section className="talk" aria-label="コメント">
      <h2>コメント</h2>
      {burst ? <p className="comment-burst">届いた</p> : null}
      {ready && user ? (
        <Composer user={user} placeholder="このアプリの好きなところを伝えよう" onSubmit={(body) => publish(body, null)} />
      ) : ready ? (
        <div className="talk-login">
          <p>ログインすると、作者に一言届けられます。</p>
          <Link to="/login">ログインしてはじめる</Link>
        </div>
      ) : null}
      {threads.length === 0 ? (
        <div className="talk-empty">
          <p>まだコメントはありません。</p>
          <p>最初の一言が、作者の励みになります。</p>
        </div>
      ) : (
        <div className="talk-list">
          {threads.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              user={user}
              entryId={entryId}
              ownerId={ownerId}
              depth="top"
              onReply={(parentId, body) => publish(body, parentId)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
