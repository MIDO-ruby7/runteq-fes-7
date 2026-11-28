export const EMOJI_STAMPS = ["👍", "❤️", "🎉", "🔥", "👀"] as const;

export const FESTIVAL_STAMPS = [
  { id: "sai", label: "祭", src: "/stamps/sai.png" },
  { id: "thanks", label: "大感謝", src: "/stamps/thanks.png" },
  { id: "sugoi", label: "すごい", src: "/stamps/sugoi.png" },
  { id: "use", label: "使いたい", src: "/stamps/use.png" },
  { id: "tensai", label: "天才", src: "/stamps/tensai.png" },
  { id: "kusa", label: "草w", src: "/stamps/kusa.png" },
] as const;

export function stampActionText(stamp: string): string {
  if (stamp === "kusa") return "🌱草w を押しました";
  const custom = FESTIVAL_STAMPS.find((item) => item.id === stamp);
  if (custom) return `${custom.label} を押しました`;
  return `${stamp} を押しました`;
}

const festivalIds = new Set<string>(FESTIVAL_STAMPS.map((stamp) => stamp.id));
const emojiIds = new Set<string>(EMOJI_STAMPS);

export function isStamp(value: string): boolean {
  return emojiIds.has(value) || festivalIds.has(value);
}

export function toggleStamp(
  owned: string[],
  stamp: string,
): { ok: true; owned: string[]; added: boolean } | { ok: false; reason: "unknown" } {
  if (!isStamp(stamp)) return { ok: false, reason: "unknown" };
  if (owned.includes(stamp)) {
    return { ok: true, owned: owned.filter((item) => item !== stamp), added: false };
  }
  return { ok: true, owned: [...owned, stamp], added: true };
}
