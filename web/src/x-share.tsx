import { entryShareText, siteShareText, xPostIntent } from "../../src/lib/x-share";

export type XShareVariant = "pill" | "outline" | "icon";

export function xShareVariant(value: string | null): XShareVariant {
  if (value === "outline" || value === "icon") return value;
  return "pill";
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function XShare({ text, url, variant = "pill" }: { text: string; url: string; variant?: XShareVariant }) {
  return (
    <a
      className={`x-share x-share-${variant}`}
      href={xPostIntent(text, url)}
      target="_blank"
      rel="noreferrer"
      aria-label={variant === "pill" ? "Xでシェア" : undefined}
    >
      <XLogo />
      {variant === "icon" ? <span className="video-play-label">Xでシェア</span> : <span>{variant === "pill" ? "でシェア" : "Xでシェア"}</span>}
    </a>
  );
}

export function EntryXShare({ name, url, variant = "pill" }: { name: string; url: string; variant?: XShareVariant }) {
  return <XShare text={entryShareText(name)} url={url} variant={variant} />;
}

export function SiteXShare({ url, variant = "pill" }: { url: string; variant?: XShareVariant }) {
  return <XShare text={siteShareText()} url={url} variant={variant} />;
}
