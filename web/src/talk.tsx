import { createContext, FormEvent, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { EntryXShare, type XShareVariant } from "./x-share";
import { listCardMedia } from "../../src/lib/list-card-media";
import { stripMarkdown } from "../../src/lib/markdown";
import { FESTIVAL_STAMPS, HEART_STAMP, stampById } from "../../src/lib/stamps";
import { formatStampReactors, type StampReactorList } from "../../src/lib/stamp-reactors";
import { decideStampHold, placePeopleTip, placeStampPopover, STAMP_HOLD_MS } from "../../src/lib/stamp-popover";
import { youtubeEmbedSrc } from "../../src/lib/youtube";
import { api, type SessionUser } from "./api";
import { claimCardPlayer, releaseCardPlayer } from "./card-player";

export type StampCount = { stamp: string; count: number };
export type { StampReactorList };

export type TalkComment = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: number;
  name: string;
  login: string;
  avatarUrl?: string | null;
  author: boolean;
  own?: boolean;
  edited?: boolean;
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

export function StampArt({ id, size, labelled = true }: { id: string; size: number; labelled?: boolean }) {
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
      alt=""
      title={labelled ? stamp.label : undefined}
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

const COVER_LOOKS = [
  { background: "linear-gradient(135deg,#fff7ed,#fdba74)", color: "#7c2d12", mark: "🍳" },
  { background: "linear-gradient(135deg,#eef2ff,#a5b4fc)", color: "#1e1b4b", mark: "🎹" },
  { background: "linear-gradient(135deg,#fff1f2,#fda4af)", color: "#881337", mark: "💴" },
  { background: "linear-gradient(135deg,#ecfdf5,#6ee7b7)", color: "#064e3b", mark: "🪴" },
  { background: "linear-gradient(135deg,#fefce8,#fde047)", color: "#713f12", mark: "📰" },
  { background: "linear-gradient(135deg,#eff6ff,#93c5fd)", color: "#1e3a8a", mark: "🚶" },
  { background: "linear-gradient(135deg,#f5f3ff,#c4b5fd)", color: "#4c1d95", mark: "🔑" },
  { background: "linear-gradient(135deg,#fff1e6,#fb7185)", color: "#7f1d1d", mark: "📝" },
];

function coverLook(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash + char.charCodeAt(0)) % COVER_LOOKS.length;
  return COVER_LOOKS[hash] ?? COVER_LOOKS[0];
}

function httpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function EntryLinks({ appUrl, repoUrl }: { appUrl?: string | null; repoUrl?: string | null }) {
  const app = httpUrl(appUrl);
  const repo = repoUrl && repoUrl.startsWith("https://github.com/") ? repoUrl : null;
  if (!app && !repo) return null;
  return (
    <div className="photo-links">
      {app ? (
        <a href={app} target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z" /></svg>
          アプリ
        </a>
      ) : null}
      {repo ? (
        <a href={repo} target="_blank" rel="noreferrer">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
          リポジトリ
        </a>
      ) : null}
    </div>
  );
}

function OgCover({ name, line }: { name: string; line: string }) {
  const look = coverLook(name);
  return (
    <div className="og-cover" style={{ background: look.background, color: look.color }}>
      <span className="og-mark" aria-hidden="true">{look.mark}</span>
      <strong>{name}</strong>
      <p>{line}</p>
    </div>
  );
}

/** Color-only stand-in for small list thumbs so the title is not repeated. */
function QuietCover({ name }: { name: string }) {
  const look = coverLook(name);
  return <div className="og-cover og-cover-quiet" style={{ background: look.background }} aria-hidden="true" />;
}

function Face({ src, name }: { src?: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="photo-fallback">{name.slice(0, 1) || "?"}</span>;
  return <img src={src} alt="" width={40} height={40} onError={() => setBroken(true)} />;
}

export function whenAgo(ts: number) {
  const minutes = Math.round((Date.now() - ts) / 60000);
  if (minutes < 0) {
    const date = new Date(ts);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
  return shortTime(ts);
}

export function HeartIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function bottomBarTop(): number | null {
  const nav = document.querySelector<HTMLElement>(".bottom-nav");
  if (!nav) return null;
  const style = getComputedStyle(nav);
  if (style.display === "none" || style.visibility === "hidden") return null;
  const box = nav.getBoundingClientRect();
  return box.height > 0 ? box.top : null;
}

function popoverHeight(node: HTMLElement): number {
  const grid = node.querySelector<HTMLElement>(".stamp-pop-grid");
  const style = getComputedStyle(node);
  const chrome = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  return (grid?.offsetHeight ?? 0) + chrome;
}

function placeOpenPopover(node: HTMLElement) {
  const anchor = node.parentElement;
  if (!anchor) return;
  const anchorBox = anchor.getBoundingClientRect();
  const placed = placeStampPopover({
    anchor: anchorBox,
    popWidth: node.offsetWidth,
    popHeight: popoverHeight(node),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    barTop: bottomBarTop(),
  });
  node.style.position = placed.position;
  node.style.top = placed.top;
  node.style.bottom = placed.bottom;
  node.style.left = placed.left;
  node.style.right = placed.right;
  node.style.maxHeight = placed.maxHeight;
  node.style.zIndex = placed.zIndex;
}

function PickerStamp({
  label,
  tip,
  onPick,
  children,
}: {
  label: string;
  tip: string;
  onPick: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const touchTip = useRef(false);
  const touchAt = useRef(0);
  const coarse = useRef(false);
  const handledTouch = useRef(false);
  const gesture = useRef<{ pointerId: number; x: number; y: number; t: number; timer: number; moved: boolean; revealed: boolean } | null>(null);
  const canTip = tip.length > 0;
  const shown = open && canTip;
  const tipId = useId();

  function showHover() {
    if (touchTip.current || performance.now() - touchAt.current < 800) return;
    if (canTip) setOpen(true);
  }
  function hideHover() {
    if (touchTip.current || performance.now() - touchAt.current < 800) return;
    setOpen(false);
  }

  useEffect(() => {
    if (!shown || !touchTip.current) return;
    function onDoc(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        touchTip.current = false;
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        touchTip.current = false;
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [shown]);

  useEffect(() => () => {
    if (gesture.current) window.clearTimeout(gesture.current.timer);
  }, []);

  function finishTouch(event: ReactPointerEvent<HTMLButtonElement>, source: "up" | "cancel") {
    const press = gesture.current;
    if (!press || press.pointerId !== event.pointerId) return;
    window.clearTimeout(press.timer);
    gesture.current = null;
    const moved = press.moved || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12;
    const decision = decideStampHold({
      elapsedMs: performance.now() - press.t,
      moved,
      hasNames: canTip,
      revealed: press.revealed,
    });
    if (decision === "reveal") {
      handledTouch.current = true;
      touchTip.current = true;
      setOpen(true);
      return;
    }
    if (decision === "toggle" && source === "up") {
      handledTouch.current = true;
      onPick();
    }
  }

  return (
    <>
      <button
        ref={ref}
        type="button"
        title={canTip ? undefined : label}
        aria-label={label}
        aria-describedby={shown ? tipId : undefined}
        onMouseEnter={showHover}
        onMouseLeave={hideHover}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) showHover();
        }}
        onBlur={() => {
          if (!touchTip.current) setOpen(false);
        }}
        onContextMenu={(event) => {
          if (!coarse.current) return;
          event.preventDefault();
          if (!canTip) return;
          touchTip.current = true;
          handledTouch.current = true;
          setOpen(true);
        }}
        onPointerDown={(event) => {
          coarse.current = event.pointerType === "touch" || event.pointerType === "pen";
          if (!coarse.current) return;
          touchAt.current = performance.now();
          if (gesture.current) window.clearTimeout(gesture.current.timer);
          const press = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            t: performance.now(),
            timer: 0,
            moved: false,
            revealed: false,
          };
          press.timer = window.setTimeout(() => {
            press.revealed = true;
            if (!canTip) return;
            touchTip.current = true;
            setOpen(true);
          }, STAMP_HOLD_MS);
          gesture.current = press;
          if (event.cancelable) event.preventDefault();
        }}
        onPointerMove={(event) => {
          const press = gesture.current;
          if (!press || press.pointerId !== event.pointerId) return;
          if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) {
            press.moved = true;
            window.clearTimeout(press.timer);
          }
        }}
        onPointerUp={(event) => finishTouch(event, "up")}
        onPointerCancel={(event) => finishTouch(event, "cancel")}
        onClick={() => {
          if (handledTouch.current) {
            handledTouch.current = false;
            return;
          }
          onPick();
        }}
      >
        {children}
      </button>
      {shown && ref.current ? <PeopleTip text={tip} anchor={ref.current} id={tipId} /> : null}
    </>
  );
}

function StampPopover({
  reactors,
  onPick,
  onClose,
}: {
  reactors?: StampReactorList[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stamps = usePickerStamps();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    function place() {
      if (ref.current) placeOpenPopover(ref.current);
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place);
    const view = window.visualViewport;
    view?.addEventListener("resize", place);
    view?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
      view?.removeEventListener("resize", place);
      view?.removeEventListener("scroll", place);
    };
  }, [stamps.length]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    function onPointer(event: PointerEvent) {
      const anchor = ref.current?.parentElement;
      if (anchor?.contains(event.target as Node)) return;
      onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [onClose]);
  return (
    <div className="stamp-pop" ref={ref} role="dialog" aria-label="スタンプ">
      <div className="stamp-pop-grid">
        {stamps.map((stamp) => (
          <PickerStamp key={stamp.id} label={stamp.label} tip={reactorTip(reactors, stamp.id)} onPick={() => onPick(stamp.id)}>
            <StampArt id={stamp.id} size={28} labelled={reactorTip(reactors, stamp.id).length === 0} />
          </PickerStamp>
        ))}
      </div>
    </div>
  );
}

function reactorTip(reactors: StampReactorList[] | undefined, stamp: string): string {
  const row = reactors?.find((item) => item.stamp === stamp);
  return row ? formatStampReactors(row.names, row.more) : "";
}

function PeopleTip({ text, anchor, id }: { text: string; anchor: HTMLElement; id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ top: number; left: number; side: "above" | "below" } | null>(null);
  useLayoutEffect(() => {
    function place() {
      const node = ref.current;
      if (!node) return;
      const placed = placePeopleTip(
        anchor.getBoundingClientRect(),
        { width: node.offsetWidth, height: node.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      );
      setBox(placed);
    }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [anchor, text]);
  return createPortal(
    <span
      ref={ref}
      id={id}
      className="stamp-tip floating"
      data-side={box?.side ?? "above"}
      role="tooltip"
      style={box ? { top: box.top, left: box.left } : { top: 0, left: -9999 }}
    >
      {text}
    </span>,
    document.body,
  );
}

function StampChip({
  stamp,
  label,
  pressed,
  count,
  tip,
  onToggle,
  children,
}: {
  stamp: string;
  label: string;
  pressed: boolean;
  count: number;
  tip: string;
  onToggle: (stamp: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const touchTip = useRef(false);
  const touchAt = useRef(0);
  const coarse = useRef(false);
  const handledTouch = useRef(false);
  const gesture = useRef<{ pointerId: number; x: number; y: number; t: number; timer: number; moved: boolean; revealed: boolean } | null>(null);
  const canTip = tip.length > 0;
  const shown = open && canTip;
  const tipId = useId();

  function showHover() {
    if (touchTip.current) return;
    if (performance.now() - touchAt.current < 800) return;
    if (canTip) setOpen(true);
  }
  function hideHover() {
    if (touchTip.current) return;
    if (performance.now() - touchAt.current < 800) return;
    setOpen(false);
  }
  function dismissTouchTip() {
    touchTip.current = false;
    setOpen(false);
  }

  useEffect(() => {
    if (!shown) return;
    function onDoc(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) dismissTouchTip();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dismissTouchTip();
    }
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [shown]);

  useEffect(() => () => {
    if (gesture.current) window.clearTimeout(gesture.current.timer);
  }, []);

  function finishTouch(event: ReactPointerEvent<HTMLButtonElement>, source: "up" | "cancel") {
    const press = gesture.current;
    if (!press || press.pointerId !== event.pointerId) return;
    window.clearTimeout(press.timer);
    gesture.current = null;
    const moved = press.moved || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12;
    const decision = decideStampHold({
      elapsedMs: performance.now() - press.t,
      moved,
      hasNames: canTip,
      revealed: press.revealed,
    });
    if (decision === "reveal") {
      handledTouch.current = true;
      touchTip.current = true;
      setOpen(true);
      return;
    }
    if (decision === "toggle" && source === "up") {
      handledTouch.current = true;
      onToggle(stamp);
    }
  }

  return (
    <span className="stamp-chip" ref={root}>
      <button
        type="button"
        className={pressed ? "stamp-circle on" : "stamp-circle"}
        aria-label={label}
        aria-pressed={pressed}
        aria-describedby={shown ? tipId : undefined}
        title={canTip ? undefined : label}
        onMouseEnter={showHover}
        onMouseLeave={hideHover}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) showHover();
        }}
        onBlur={(event) => {
          if (touchTip.current) return;
          if (!root.current?.contains(event.relatedTarget as Node)) setOpen(false);
        }}
        onContextMenu={(event) => {
          if (!coarse.current) return;
          event.preventDefault();
          if (!canTip) return;
          touchTip.current = true;
          handledTouch.current = true;
          setOpen(true);
        }}
        onPointerDown={(event) => {
          coarse.current = event.pointerType === "touch" || event.pointerType === "pen";
          if (coarse.current) touchAt.current = performance.now();
          if (!coarse.current) return;
          if (gesture.current) window.clearTimeout(gesture.current.timer);
          const press = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            t: performance.now(),
            timer: 0,
            moved: false,
            revealed: false,
          };
          press.timer = window.setTimeout(() => {
            press.revealed = true;
            if (!canTip) return;
            touchTip.current = true;
            setOpen(true);
          }, STAMP_HOLD_MS);
          gesture.current = press;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // The pointer can already be gone. The hold timer still runs.
          }
          if (event.cancelable) event.preventDefault();
        }}
        onPointerMove={(event) => {
          const press = gesture.current;
          if (!press || press.pointerId !== event.pointerId) return;
          if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) {
            press.moved = true;
            window.clearTimeout(press.timer);
          }
        }}
        onPointerUp={(event) => finishTouch(event, "up")}
        onPointerCancel={(event) => finishTouch(event, "cancel")}
        onClick={() => {
          if (handledTouch.current) {
            handledTouch.current = false;
            return;
          }
          onToggle(stamp);
        }}
      >
        {children}
        {count > 0 ? <span className="stamp-badge">{count}</span> : null}
      </button>
      {shown && root.current ? <PeopleTip text={tip} anchor={root.current} id={tipId} /> : null}
    </span>
  );
}

export function StampRow({
  counts,
  mine,
  onToggle,
  user,
  leadHeart = false,
  reactors,
}: {
  counts: StampCount[];
  mine: string[];
  onToggle: (stamp: string) => void;
  user: SessionUser;
  /** Heart is the first stamp. Same stored reaction as the old いいね button. */
  leadHeart?: boolean;
  reactors?: StampReactorList[];
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const used = counts.filter((item) => item.stamp !== HEART_STAMP && item.count > 0);
  const hearts = counts.find((item) => item.stamp === HEART_STAMP)?.count ?? 0;
  const liked = mine.includes(HEART_STAMP);
  return (
    <div className="stamp-row">
      {leadHeart ? (
        <StampChip
          stamp={HEART_STAMP}
          label="いいね"
          pressed={liked}
          count={hearts}
          tip={reactorTip(reactors, HEART_STAMP)}
          onToggle={onToggle}
        >
          <HeartIcon on={liked} />
        </StampChip>
      ) : null}
      {used.map((item) => {
        const label = stampById(item.stamp)?.label ?? item.stamp;
        return (
          <StampChip
            key={item.stamp}
            stamp={item.stamp}
            label={label}
            pressed={mine.includes(item.stamp)}
            count={item.count}
            tip={reactorTip(reactors, item.stamp)}
            onToggle={onToggle}
          >
            <StampArt id={item.stamp} size={28} labelled={reactorTip(reactors, item.stamp).length === 0} />
          </StampChip>
        );
      })}
      <span className="stamp-anchor">
        <button
          type="button"
          className="stamp-plus"
          aria-label="スタンプを追加"
          aria-expanded={open}
          onClick={() => (user ? setOpen((value) => !value) : navigate("/login"))}
        >
          <svg viewBox="1.8 2.6 18.4 18.6" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9.2" cy="13.4" r="6.2" />
            <circle cx="7.1" cy="11.8" r="0.8" fill="currentColor" stroke="none" />
            <circle cx="11.3" cy="11.8" r="0.8" fill="currentColor" stroke="none" />
            <path d="M6.9 14.6c.7 1.15 1.7 1.7 2.9 1.7s2.2-.55 2.9-1.7" />
            <path d="M16.2 4.3v4.6M13.9 6.6h4.6" />
          </svg>
        </button>
        {open ? <StampPopover reactors={reactors} onClose={() => setOpen(false)} onPick={(id) => { onToggle(id); setOpen(false); }} /> : null}
      </span>
    </div>
  );
}

function mediaSrc(path: string): string {
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return `/api/media/${path}`;
}

export function ListCover({
  entryId,
  name,
  description,
  youtubeId,
  imageUrl,
  alt = "",
  loading,
  quietFallback = false,
  className = "",
}: {
  entryId: string;
  name: string;
  description: string;
  youtubeId?: string;
  imageUrl?: string | null;
  alt?: string;
  loading?: "eager" | "lazy";
  quietFallback?: boolean;
  className?: string;
}) {
  const media = listCardMedia({ youtubeId, imageUrl });
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;

  function start() {
    if (media.kind !== "youtube") return;
    claimCardPlayer(entryId, { stop: () => setPlaying(false) });
    flushSync(() => setPlaying(true));
  }

  useEffect(() => () => {
    if (playingRef.current) releaseCardPlayer(entryId);
  }, [entryId]);

  const frame = ["photo-cover", media.kind === "image" ? "photo-cover-shot" : "", className].filter(Boolean).join(" ");
  const imageProps = loading ? { loading, decoding: "async" as const } : {};
  const fallback = quietFallback ? <QuietCover name={name} /> : <OgCover name={name} line={description} />;

  if (media.kind === "youtube") {
    return (
      <div className={["photo-cover", className].filter(Boolean).join(" ")}>
        {playing ? (
          <iframe
            src={youtubeEmbedSrc(media.id)}
            title={`${name}のYouTube動画`}
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        ) : (
          <>
            <Link to={`/apps/${entryId}`} aria-label={`${name}の詳細`}>
              <img src={media.poster} alt={alt} {...imageProps} />
            </Link>
            <button type="button" className="photo-cover-play" aria-label="動画を再生" onClick={start} />
          </>
        )}
      </div>
    );
  }

  return (
    <Link to={`/apps/${entryId}`} className={frame} aria-label={`${name}の詳細`}>
      {media.kind === "image" ? (
        <img src={mediaSrc(media.src)} alt={alt} {...imageProps} />
      ) : (
        fallback
      )}
    </Link>
  );
}

export function PhotoPost({
  entry,
  user,
  large = false,
  xVariant = "pill",
}: {
  entry: {
    id: string;
    name: string;
    description: string;
    displayName: string;
    devStyle?: string;
    iconUrl?: string;
    authorIcon?: string;
    createdAt: number;
    images: string[];
    coverUrl?: string | null;
    youtubeId?: string;
    stamps: StampCount[];
    mine: string[];
    commentCount: number;
    repoUrl?: string | null;
    appUrl?: string | null;
  };
  user: SessionUser;
  large?: boolean;
  xVariant?: XShareVariant;
}) {
  const navigate = useNavigate();
  const [counts, setCounts] = useState(entry.stamps);
  const [mine, setMine] = useState(entry.mine);
  useEffect(() => setCounts(entry.stamps), [entry.stamps]);
  useEffect(() => setMine(entry.mine), [entry.mine]);

  async function press(stamp: string) {
    if (!user) {
      navigate("/login");
      return;
    }
    const added = !mine.includes(stamp);
    const previousCounts = counts;
    const previousMine = mine;
    setCounts(bump(counts, stamp, added));
    setMine(added ? [...mine, stamp] : mine.filter((item) => item !== stamp));
    try {
      await api("/api/reactions", { method: "POST", body: JSON.stringify({ targetType: "entry", targetId: entry.id, stamp }) });
    } catch {
      setCounts(previousCounts);
      setMine(previousMine);
    }
  }

  async function share() {
    const url = `${location.origin}/apps/${entry.id}`;
    if (navigator.share) {
      await navigator.share({ title: entry.name, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
  }

  const likes = counts.find((item) => item.stamp === HEART_STAMP)?.count ?? 0;
  const liked = mine.includes(HEART_STAMP);
  const images = entry.images.length > 0 ? entry.images : [];
  return (
    <article className={large ? "photo-post photo-post-large" : "photo-post"}>
      <header className="photo-head">
        <Face src={entry.authorIcon || entry.iconUrl} name={entry.displayName || "名"} />
        <div>
          <strong>{entry.displayName || "名前は非公開"}</strong>
          <span className="photo-style">{entry.devStyle === "team" ? "チーム" : "個人"}</span>
          <time dateTime={new Date(entry.createdAt).toISOString()}>{whenAgo(entry.createdAt)}</time>
        </div>
      </header>
      {large ? (
        <div className="photo-stage">
          {images.map((src) => <img key={src} src={src.startsWith("/") || src.startsWith("http") ? src : `/api/media/${src}`} alt="" />)}
        </div>
      ) : (
        <ListCover
          entryId={entry.id}
          name={entry.name}
          description={entry.description}
          youtubeId={entry.youtubeId}
          imageUrl={entry.coverUrl}
        />
      )}
      <h2>
        <Link to={`/apps/${entry.id}`}>{entry.name}</Link>
        {large && xVariant === "icon" ? <EntryXShare name={entry.name} url={`${location.origin}/apps/${entry.id}`} variant="icon" /> : null}
      </h2>
      <p className="photo-desc">{stripMarkdown(entry.description)}</p>
      <EntryLinks appUrl={entry.appUrl} repoUrl={large ? entry.repoUrl : null} />
      <StampRow counts={counts} mine={mine} onToggle={press} user={user} />
      <div className="photo-actions">
        <Link to={`/apps/${entry.id}#comments`}>コメント {entry.commentCount}</Link>
        <button type="button" className={liked ? "photo-like on" : "photo-like"} onClick={() => press(HEART_STAMP)}>
          <HeartIcon on={liked} />
          <span>{likes}</span>
        </button>
        {large && xVariant !== "icon" ? <EntryXShare name={entry.name} url={`${location.origin}/apps/${entry.id}`} variant={xVariant} /> : null}
        <button type="button" className="photo-share" onClick={() => share()}>共有</button>
      </div>
    </article>
  );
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
            <StampArt id={stamp.id} size={28} />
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
  const box = useRef<HTMLTextAreaElement>(null);
  const left = 500 - body.length;

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    node.style.height = "0px";
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [body]);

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
      <Face src={user.avatarUrl} name={user.name} />
      <div className="talk-compose-main">
        <div className="talk-compose-line">
          <textarea
            ref={box}
            rows={1}
            value={body}
            maxLength={500}
            placeholder={placeholder}
            aria-label={placeholder}
            onChange={(event) => setBody(event.target.value)}
          />
          <button className="talk-send" type="submit" disabled={busy || body.trim().length === 0}>送る</button>
        </div>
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
          <span className={left < 40 ? "talk-count warn" : "talk-count"}>{body.length} / 500</span>
        </div>
        {error ? <p className="talk-error">{error}</p> : null}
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
  const [body, setBody] = useState(comment.body);
  const [edited, setEdited] = useState(Boolean(comment.edited));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [confirming, setConfirming] = useState(false);
  const [gone, setGone] = useState(false);
  const navigate = useNavigate();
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

  if (gone) return null;
  async function saveEdit() {
    const next = draft.trim();
    if (!next) return;
    const saved = await api<{ body: string }>(`/api/comments/${comment.id}`, { method: "PATCH", body: JSON.stringify({ body: next }) });
    setBody(saved.body);
    setEdited(true);
    setEditing(false);
  }
  async function remove() {
    await api(`/api/comments/${comment.id}`, { method: "DELETE" });
    setGone(true);
  }
  return (
    <article className={depth === "reply" ? "talk-row talk-reply" : "talk-row"}>
      <Face src={comment.avatarUrl} name={comment.name} />
      <div>
        <p className="talk-name">
          <strong>{comment.name}</strong>
          {comment.author ? <span className="talk-author">作者</span> : null}
          <time dateTime={new Date(comment.createdAt).toISOString()}>{shortTime(comment.createdAt)}</time>
          {edited ? <span className="talk-edited">（編集済み）</span> : null}
          {comment.own && !editing ? (
            <span className="talk-manage">
              <button type="button" onClick={() => setEditing(true)}>編集</button>
              {confirming ? (
                <>
                  <span>削除しますか？</span>
                  <button type="button" onClick={() => void remove()}>削除する</button>
                  <button type="button" onClick={() => setConfirming(false)}>やめる</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirming(true)}>削除</button>
              )}
            </span>
          ) : null}
        </p>
        {editing ? (
          <form className="talk-edit" onSubmit={(event) => { event.preventDefault(); void saveEdit(); }}>
            <textarea value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} aria-label="コメントを編集" />
            <button type="submit">保存</button>
            <button type="button" onClick={() => { setDraft(body); setEditing(false); }}>やめる</button>
          </form>
        ) : (
          <p className="talk-body">{body}</p>
        )}
        <div className="talk-tools">
          {depth === "top" ? (
            <button type="button" onClick={() => { setOpen(true); setReplying(true); }}>
              返信 {comment.replies.length}
            </button>
          ) : null}
          <StampRow counts={stamps} mine={mine} onToggle={react} user={user} leadHeart />
        </div>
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
    <section className="talk" id="comments" aria-label="コメント">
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
