export const EMOJI_STAMPS = ["👍", "❤️", "🎉", "🔥", "👀"] as const;

export const HEART_STAMP = "❤️";

export const FESTIVAL_STAMPS = [
  { id: "sai", label: "祭", src: "/stamps/sai.png" },
  { id: "thanks", label: "大感謝", src: "/stamps/thanks.svg" },
  { id: "sugoi", label: "すごい", src: "/stamps/sugoi.png" },
  { id: "use", label: "使いたい", src: "/stamps/use.png" },
  { id: "wakari", label: "わかりみが深い", src: "/stamps/wakari.png" },
  { id: "kusa", label: "草", src: "/stamps/kusa.png" },
  { id: "tensai-arawaru", label: "天才現る", src: "/stamps/tensai-arawaru.png" },
  { id: "be-open", label: "Be Open", src: "/stamps/be-open.png" },
  { id: "nice-active", label: "Nice Active", src: "/stamps/nice-active.png" },
  { id: "give-first", label: "Give First", src: "/stamps/give-first.png" },
  { id: "geek-out", label: "Geek Out", src: "/stamps/geek-out.png" },
  { id: "take-ownership", label: "Take Ownership", src: "/stamps/take-ownership.png" },
  { id: "lgtm", label: "LGTM", src: "/stamps/lgtm.png" },
  { id: "move-fast", label: "Move Fast", src: "/stamps/move-fast.png" },
  { id: "gorilla", label: "ゴリラ", src: "/stamps/gorilla.gif" },
  { id: "sense-oni", label: "センス鬼", src: "/stamps/sense-oni.png" },
  { id: "odoroki-neko", label: "びっくり猫", src: "/stamps/odoroki-neko.gif" },
  { id: "paisen", label: "パイセン", src: "/stamps/paisen.png" },
  { id: "kami", label: "神", src: "/stamps/kami.gif" },
  { id: "party-parrot", label: "パーティーパロット", src: "/stamps/party-parrot.gif" },
  { id: "sake", label: "酒", src: "/stamps/sake.png" },
  { id: "bijuyoi", label: "ビジュ良", src: "/stamps/bijuyoi.gif" },
] as const;

export type FestivalStamp = (typeof FESTIVAL_STAMPS)[number];

export function stampById(id: string): FestivalStamp | undefined {
  return FESTIVAL_STAMPS.find((stamp) => stamp.id === id);
}

export function stampLabel(stamp: string): string {
  return stampById(stamp)?.label ?? stamp;
}

export function stampActionText(stamp: string): string {
  return `${stampLabel(stamp)}を押しました`;
}

const festivalIds = new Set<string>(FESTIVAL_STAMPS.map((stamp) => stamp.id));
const emojiIds = new Set<string>(EMOJI_STAMPS);

export function isStamp(value: string): boolean {
  return emojiIds.has(value) || festivalIds.has(value);
}

export function toggleStamp(
  owned: string[],
  stamp: string,
  allow: (value: string) => boolean = isStamp,
): { ok: true; owned: string[]; added: boolean } | { ok: false; reason: "unknown" } {
  if (!allow(stamp)) return { ok: false, reason: "unknown" };
  if (owned.includes(stamp)) {
    return { ok: true, owned: owned.filter((item) => item !== stamp), added: false };
  }
  return { ok: true, owned: [...owned, stamp], added: true };
}
