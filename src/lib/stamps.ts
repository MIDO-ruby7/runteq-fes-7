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
  { id: "altu", label: "altu", src: "/stamps/altu.png" },
  { id: "atsui1", label: "atsui1", src: "/stamps/atsui1.gif" },
  { id: "barbellkatuideru", label: "barbellkatuideru", src: "/stamps/barbellkatuideru.png" },
  { id: "big", label: "big", src: "/stamps/big.png" },
  { id: "blob_fat", label: "blob_fat", src: "/stamps/blob_fat.gif" },
  { id: "blob_mudamudamuda", label: "blob_mudamudamuda", src: "/stamps/blob_mudamudamuda.png" },
  { id: "dokansya", label: "dokansya", src: "/stamps/dokansya.gif" },
  { id: "dokyuuno", label: "dokyuuno", src: "/stamps/dokyuuno.png" },
  { id: "douchouatsuryoku", label: "douchouatsuryoku", src: "/stamps/douchouatsuryoku.png" },
  { id: "fishkunn", label: "fishkunn", src: "/stamps/fishkunn.gif" },
  { id: "friday_dog", label: "friday_dog", src: "/stamps/friday_dog.gif" },
  { id: "gengokanooni", label: "gengokanooni", src: "/stamps/gengokanooni.png" },
  { id: "ha", label: "ha", src: "/stamps/ha.png" },
  { id: "hiroyuki", label: "hiroyuki", src: "/stamps/hiroyuki.png" },
  { id: "hisaju", label: "hisaju", src: "/stamps/hisaju.png" },
  { id: "hitohakokokaraarukidasunoda", label: "hitohakokokaraarukidasunoda", src: "/stamps/hitohakokokaraarukidasunoda.gif" },
  { id: "ikite", label: "ikite", src: "/stamps/ikite.png" },
  { id: "ippaityuki", label: "ippaityuki", src: "/stamps/ippaityuki.png" },
  { id: "kannzennrikai", label: "kannzennrikai", src: "/stamps/kannzennrikai.png" },
  { id: "kansha", label: "kansha", src: "/stamps/kansha.gif" },
  { id: "kenkoudaiichi", label: "kenkoudaiichi", src: "/stamps/kenkoudaiichi.png" },
  { id: "korehahidoi", label: "korehahidoi", src: "/stamps/korehahidoi.png" },
  { id: "kusosiyou", label: "kusosiyou", src: "/stamps/kusosiyou.png" },
  { id: "music", label: "music", src: "/stamps/music.png" },
  { id: "nazodesune", label: "nazodesune", src: "/stamps/nazodesune.png" },
  { id: "oisiitabemono", label: "oisiitabemono", src: "/stamps/oisiitabemono.png" },
  { id: "omoshiroi", label: "omoshiroi", src: "/stamps/omoshiroi.gif" },
  { id: "ou", label: "ou", src: "/stamps/ou.png" },
  { id: "pharaoh1", label: "pharaoh1", src: "/stamps/pharaoh1.png" },
  { id: "poepoe", label: "poepoe", src: "/stamps/poepoe.gif" },
  { id: "popuko", label: "popuko", src: "/stamps/popuko.png" },
  { id: "runtekun8", label: "runtekun8", src: "/stamps/runtekun8.gif" },
  { id: "shiba5", label: "shiba5", src: "/stamps/shiba5.png" },
  { id: "shiba6", label: "shiba6", src: "/stamps/shiba6.png" },
  { id: "shin", label: "shin", src: "/stamps/shin.gif" },
  { id: "shogakusya", label: "shogakusya", src: "/stamps/shogakusya.png" },
  { id: "sorena_2", label: "sorena_2", src: "/stamps/sorena_2.png" },
  { id: "tashikani", label: "tashikani", src: "/stamps/tashikani.png" },
  { id: "tsurai2", label: "tsurai2", src: "/stamps/tsurai2.png" },
  { id: "tyorosou", label: "tyorosou", src: "/stamps/tyorosou.png" },
  { id: "unko2", label: "unko2", src: "/stamps/unko2.gif" },
  // "+" is not allowed in a stamp path. The label keeps the Mattermost name.
  { id: "usagi_iyaaaaaaaah_plus_haa-", label: "usagi_iyaaaaaaaah+haa-", src: "/stamps/usagi_iyaaaaaaaah_plus_haa-.png" },
  { id: "vimhara1", label: "vimhara1", src: "/stamps/vimhara1.gif" },
  { id: "waiwai", label: "waiwai", src: "/stamps/waiwai.gif" },
  { id: "wwww", label: "wwww", src: "/stamps/wwww.gif" },
  { id: "ya", label: "ya", src: "/stamps/ya.png" },
  { id: "yaharibagunanodesune", label: "yaharibagunanodesune", src: "/stamps/yaharibagunanodesune.png" },
  { id: "yami_2", label: "yami_2", src: "/stamps/yami_2.gif" },
  { id: "yoki", label: "yoki", src: "/stamps/yoki.png" },
  { id: "yoshi", label: "yoshi", src: "/stamps/yoshi.png" },
  { id: "zawazawa", label: "zawazawa", src: "/stamps/zawazawa.png" },
  { id: "zenryoku", label: "zenryoku", src: "/stamps/zenryoku.png" },
  { id: "zissitumuryou", label: "zissitumuryou", src: "/stamps/zissitumuryou.png" },
  { id: "zosu", label: "zosu", src: "/stamps/zosu.gif" },
  { id: "62_ki_0", label: "62_ki_0", src: "/stamps/62_ki_0.png" },
  { id: "anatanihabagudagawatasinihasiyou", label: "anatanihabagudagawatasinihasiyou", src: "/stamps/anatanihabagudagawatasinihasiyou.png" },
  { id: "benkyou_ni_naru", label: "benkyou_ni_naru", src: "/stamps/benkyou_ni_naru.png" },
  { id: "catjam", label: "catjam", src: "/stamps/catjam.gif" },
  { id: "cool_dog", label: "cool_dog", src: "/stamps/cool_dog.gif" },
  { id: "eigaka", label: "eigaka", src: "/stamps/eigaka.png" },
  { id: "givenesan", label: "givenesan", src: "/stamps/givenesan.png" },
  { id: "hanashikikoka", label: "hanashikikoka", src: "/stamps/hanashikikoka.png" },
  { id: "hmm_parrot", label: "hmm_parrot", src: "/stamps/hmm_parrot.gif" },
  { id: "hyakkokueru", label: "hyakkokueru", src: "/stamps/hyakkokueru.png" },
  { id: "jimu", label: "jimu", src: "/stamps/jimu.png" },
  { id: "kotoyoro", label: "kotoyoro", src: "/stamps/kotoyoro.gif" },
  { id: "mild_panic", label: "mild_panic", src: "/stamps/mild_panic.gif" },
  { id: "minnnaatumare", label: "minnnaatumare", src: "/stamps/minnnaatumare.png" },
  { id: "nakamagairuyo", label: "nakamagairuyo", src: "/stamps/nakamagairuyo.png" },
  { id: "nishinaridane", label: "nishinaridane", src: "/stamps/nishinaridane.png" },
  { id: "numa_2", label: "numa_2", src: "/stamps/numa_2.gif" },
  { id: "oshitemairu", label: "oshitemairu", src: "/stamps/oshitemairu.gif" },
  { id: "otumattyo", label: "otumattyo", src: "/stamps/otumattyo.png" },
  { id: "pien", label: "pien", src: "/stamps/pien.png" },
  { id: "raiyoro", label: "raiyoro", src: "/stamps/raiyoro.png" },
  { id: "sankou", label: "sankou", src: "/stamps/sankou.png" },
  { id: "semarikuru_runtekun", label: "semarikuru_runtekun", src: "/stamps/semarikuru_runtekun.gif" },
  { id: "soukin", label: "soukin", src: "/stamps/soukin.png" },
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
