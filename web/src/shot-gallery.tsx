import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { galleryIndex } from "../../src/lib/gallery";

export type GalleryShot = { src: string; alt: string };

/** Horizontal App Store gallery. One image has no arrows or snap chrome. */
export function ShotGallery({ shots, tone = "a" }: { shots: GalleryShot[]; tone?: "a" | "b" }) {
  const rail = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const many = shots.length > 1;

  function scrollTo(next: number) {
    const bounded = galleryIndex(next, shots.length, 0);
    const node = rail.current?.children[bounded] as HTMLElement | undefined;
    node?.scrollIntoView({ behavior: "smooth", inline: tone === "b" ? "start" : "center", block: "nearest" });
    setIndex(bounded);
  }

  useEffect(() => {
    if (open === null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") setOpen((current) => (current === null ? current : galleryIndex(current, shots.length, 1)));
      if (event.key === "ArrowLeft") setOpen((current) => (current === null ? current : galleryIndex(current, shots.length, -1)));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, shots.length]);

  if (shots.length === 0) return null;
  const slides = (
    <div
      className={many ? "shot-rail" : "shot-rail single"}
      ref={rail}
      tabIndex={many ? 0 : undefined}
      aria-label="スクリーンショット"
      onKeyDown={(event) => {
        if (!many) return;
        if (event.key === "ArrowRight") {
          event.preventDefault();
          scrollTo(index + 1);
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          scrollTo(index - 1);
        }
      }}
      onScroll={(event) => {
        const railNode = event.currentTarget;
        const items = [...railNode.children] as HTMLElement[];
        const left = railNode.scrollLeft;
        let nearest = 0;
        let distance = Number.POSITIVE_INFINITY;
        items.forEach((slide, slideIndex) => {
          const gap = Math.abs(slide.offsetLeft - left);
          if (gap < distance) {
            distance = gap;
            nearest = slideIndex;
          }
        });
        setIndex(nearest);
      }}
    >
      {shots.map((shot, shotIndex) => (
        <button key={shot.src + shotIndex} type="button" className="shot-slide" onClick={() => setOpen(shotIndex)} aria-label={shot.alt || `スクリーンショット ${shotIndex + 1} を拡大`}>
          <img
            src={shot.src}
            alt={shot.alt || ""}
            ref={tone === "b" ? (node) => {
              if (!node) return;
              const tag = () => {
                const slide = node.parentElement;
                if (!slide || !node.naturalWidth) return;
                const portrait = node.naturalHeight > node.naturalWidth;
                slide.classList.toggle("is-portrait", portrait);
                slide.classList.toggle("is-landscape", !portrait);
              };
              if (node.complete) tag();
              else node.addEventListener("load", tag, { once: true });
            } : undefined}
          />
        </button>
      ))}
    </div>
  );
  return (
    <div className={tone === "b" ? "shot-gallery tone-b" : "shot-gallery"}>
      <div className="shot-frame">
        {slides}
        {many && tone === "b" ? (
          <>
            <button type="button" className="shot-arrow shot-prev" aria-label="前の画像" disabled={index === 0} onClick={() => scrollTo(index - 1)}>‹</button>
            <button type="button" className="shot-arrow shot-next" aria-label="次の画像" disabled={index === shots.length - 1} onClick={() => scrollTo(index + 1)}>›</button>
          </>
        ) : null}
      </div>
      {many && tone === "b" ? (
        <div className="shot-dots" aria-hidden="true">
          {shots.map((shot, dot) => <span key={shot.src + dot} className={dot === index ? "on" : ""} />)}
        </div>
      ) : null}
      {many && tone !== "b" ? (
        <div className="shot-chrome">
          <button type="button" className="shot-arrow" aria-label="前の画像" disabled={index === 0} onClick={() => scrollTo(index - 1)}>‹</button>
          <span className="shot-count">{index + 1} / {shots.length}</span>
          <button type="button" className="shot-arrow" aria-label="次の画像" disabled={index === shots.length - 1} onClick={() => scrollTo(index + 1)}>›</button>
        </div>
      ) : null}
      {open !== null ? createPortal(
        <div className="shot-lightbox" role="dialog" aria-modal="true" aria-label="拡大画像" onClick={() => setOpen(null)}>
          <img src={shots[open].src} alt={shots[open].alt || ""} />
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
