import { safeImageSrc } from "@/lib/urls";

export function Shot({
  src,
  alt,
  className = "shot",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  const safe = safeImageSrc(src);
  if (!safe) {
    return (
      <div className={`${className} shot-empty`} aria-hidden="true">
        {(alt || "作").slice(0, 1)}
      </div>
    );
  }
  return (
    // Screenshots are seed SVGs, data URLs, or any https image the applicant pasted.
    // next/image cannot optimize that mix.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={safe} alt={alt} className={className} />
  );
}
