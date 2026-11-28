"use client";

export function HoverClip({
  clipSrc,
  clipMime,
  introSrc,
  poster,
}: {
  clipSrc: string | null;
  clipMime: string | null;
  introSrc: string | null;
  poster: string | null;
}) {
  return (
    <div
      className="card-media"
      onMouseEnter={(event) => {
        const clip = event.currentTarget.querySelector("video.clip");
        if (clip instanceof HTMLVideoElement) void clip.play().catch(() => undefined);
      }}
      onMouseLeave={(event) => {
        const clip = event.currentTarget.querySelector("video.clip");
        if (clip instanceof HTMLVideoElement) {
          clip.pause();
          clip.currentTime = 0;
        }
      }}
    >
      {introSrc ? (
        <video className="intro-auto" src={introSrc} muted autoPlay loop playsInline poster={poster ?? undefined} />
      ) : poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" />
      ) : (
        <div className="shot-empty">祭</div>
      )}
      {clipSrc && clipMime !== "image/gif" ? <video className="clip" src={clipSrc} muted loop playsInline /> : null}
      {clipSrc && clipMime === "image/gif" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="clip" src={clipSrc} alt="" />
      ) : null}
    </div>
  );
}

export function IntroPlayer({ src }: { src: string }) {
  return <video className="detail-video" src={src} controls playsInline preload="metadata" />;
}
