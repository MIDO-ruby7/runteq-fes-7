const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** watch, youtu.be, and shorts URLs. Anything else, including embed links, is rejected. */
export function youtubeIdFromUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const [id, extra] = url.pathname.split("/").filter(Boolean);
    if (extra || !id || !VIDEO_ID.test(id)) return null;
    return id;
  }
  if (host !== "youtube.com" && host !== "m.youtube.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "watch") {
    const id = url.searchParams.get("v") ?? "";
    return VIDEO_ID.test(id) ? id : null;
  }
  if (parts[0] === "shorts" && parts.length === 2 && VIDEO_ID.test(parts[1] ?? "")) return parts[1];
  return null;
}

export function youtubePoster(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function isYoutubeVideoId(id: string): boolean {
  return VIDEO_ID.test(id);
}

export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeEmbedSrc(id: string, options?: { autoplay?: boolean; muted?: boolean; loop?: boolean }): string {
  const autoplay = options?.autoplay === false ? "0" : "1";
  const mute = options?.muted ? "&mute=1" : "";
  const loop = options?.loop ? `&loop=1&playlist=${id}` : "";
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=${autoplay}&rel=0&playsinline=1${mute}${loop}`;
}
