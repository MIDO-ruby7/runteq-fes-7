import { appUrl } from "./config";
import { getEntryDetail } from "./db/queries";
import type { FestivalDb } from "./db/client";
import { listCardMedia } from "./list-card-media";
import { mediaSrc } from "./settings";
import { coverPaths } from "./shot-store";
import { isYoutubeVideoId } from "./youtube";

export const APP_OGP_CACHE_CONTROL = "public, max-age=60";

const APP_DETAIL = /^\/apps\/([^/]+)$/;
const META_CONTENT = `content="([^"]*)"`;

export type AppOgpTags = {
  title: string;
  url: string;
  image: string;
  imageType: string;
  imageWidth?: number;
  imageHeight?: number;
};

export function appDetailIdFromPath(pathname: string): string | null {
  const match = pathname.match(APP_DETAIL);
  if (!match) return null;
  let id = match[1] ?? "";
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  id = id.trim();
  if (!id || id.length > 80 || id.includes("..") || id.includes("\\") || id.includes("/")) return null;
  return id;
}

export function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function absolutePublicUrl(pathOrUrl: string, origin: string): string | null {
  const src = mediaSrc(pathOrUrl) ?? (/^https?:\/\//i.test(pathOrUrl.trim()) ? pathOrUrl.trim() : "");
  if (!src) return null;
  if (/^https:\/\//i.test(src)) return src;
  if (/^http:\/\//i.test(src)) {
    // Local verify may be http; production origins are https.
    return src;
  }
  if (src.startsWith("/")) return `${origin.replace(/\/$/, "")}${src}`;
  return null;
}

export function imageTypeFromUrl(url: string): string {
  const path = url.split("?")[0]?.toLowerCase() ?? "";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  return "image/jpeg";
}

export function pageOriginFromRequest(requestUrl: string): string {
  try {
    const url = new URL(requestUrl);
    if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
  } catch {
    /* fall through */
  }
  return appUrl();
}

export function canonicalAppUrl(origin: string, entryId: string): string {
  return `${origin.replace(/\/$/, "")}/apps/${entryId}`;
}

function replaceNamedMeta(html: string, attr: "property" | "name", key: string, content: string): string {
  const pattern = new RegExp(
    `(<meta\\s+${attr}="${escapeRegExp(key)}"\\s+content=")[^"]*("\\s*/>)`,
  );
  if (pattern.test(html)) return html.replace(pattern, `$1${escapeAttr(content)}$2`);
  return html.replace(/(\s*)<\/head>/i, `\n    <meta ${attr}="${key}" content="${escapeAttr(content)}" />$1</head>`);
}

function removeNamedMeta(html: string, attr: "property" | "name", key: string): string {
  return html.replace(new RegExp(`\\s*<meta\\s+${attr}="${escapeRegExp(key)}"\\s+content="[^"]*"\\s*/>`, "g"), "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function applyAppOgp(html: string, tags: AppOgpTags): string {
  let next = html;
  next = replaceNamedMeta(next, "property", "og:title", tags.title);
  next = replaceNamedMeta(next, "property", "og:url", tags.url);
  next = replaceNamedMeta(next, "property", "og:image", tags.image);
  next = replaceNamedMeta(next, "property", "og:image:type", tags.imageType);
  next = replaceNamedMeta(next, "name", "twitter:image", tags.image);
  next = replaceNamedMeta(next, "name", "twitter:title", tags.title);
  if (tags.imageWidth && tags.imageHeight) {
    next = replaceNamedMeta(next, "property", "og:image:width", String(tags.imageWidth));
    next = replaceNamedMeta(next, "property", "og:image:height", String(tags.imageHeight));
  } else {
    next = removeNamedMeta(next, "property", "og:image:width");
    next = removeNamedMeta(next, "property", "og:image:height");
  }
  return next;
}

export function metaContent(html: string, attr: "property" | "name", key: string): string | null {
  const match = html.match(new RegExp(`<meta\\s+${attr}="${escapeRegExp(key)}"\\s+${META_CONTENT}\\s*/>`));
  return match?.[1] ?? null;
}

async function imageExists(url: string, fetchImpl: FetchLike): Promise<boolean> {
  const signal = AbortSignal.timeout(2500);
  try {
    const head = await fetchImpl(url, { method: "HEAD", signal, redirect: "follow" });
    const headType = head.headers.get("content-type") ?? "";
    if (head.ok && headType.startsWith("image/")) return true;
    if (head.status === 404 || head.status === 410) return false;
  } catch {
    /* some hosts reject HEAD; try a short GET */
  }
  try {
    const get = await fetchImpl(url, {
      method: "GET",
      signal: AbortSignal.timeout(2500),
      redirect: "follow",
      headers: { Range: "bytes=0-1023" },
    });
    const type = get.headers.get("content-type") ?? "";
    return get.ok && type.startsWith("image/");
  } catch {
    return false;
  }
}

/** Prefer maxres when it actually exists; otherwise the hqdefault poster used on /apps cards. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export async function youtubeOgpImage(
  id: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ url: string; type: string; width: number; height: number } | null> {
  if (!isYoutubeVideoId(id)) return null;
  const maxres = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  if (await imageExists(maxres, fetchImpl)) {
    return { url: maxres, type: "image/jpeg", width: 1280, height: 720 };
  }
  const hq = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  return { url: hq, type: "image/jpeg", width: 480, height: 360 };
}

export async function resolveAppOgp(input: {
  database: FestivalDb;
  entryId: string;
  origin: string;
  fetchImpl?: FetchLike;
}): Promise<AppOgpTags | null> {
  const entry = await getEntryDetail(input.database, input.entryId);
  if (!entry || entry.hidden || !entry.verified) return null;
  const covers = await coverPaths(input.database, [entry.id]);
  const imageUrl = covers.get(entry.id) ?? entry.imageUrl;
  const media = listCardMedia({ youtubeId: entry.youtubeId, imageUrl });
  const origin = input.origin.replace(/\/$/, "");
  const url = canonicalAppUrl(origin, entry.id);

  if (media.kind === "youtube") {
    const poster = await youtubeOgpImage(media.id, input.fetchImpl ?? fetch);
    if (poster) {
      return {
        title: entry.name,
        url,
        image: poster.url,
        imageType: poster.type,
        imageWidth: poster.width,
        imageHeight: poster.height,
      };
    }
  }

  if (media.kind === "image" || (media.kind === "youtube" && imageUrl)) {
    const src = media.kind === "image" ? media.src : imageUrl;
    const absolute = src ? absolutePublicUrl(src, origin) : null;
    if (absolute) {
      return {
        title: entry.name,
        url,
        image: absolute,
        imageType: imageTypeFromUrl(absolute),
      };
    }
  }

  return null;
}
