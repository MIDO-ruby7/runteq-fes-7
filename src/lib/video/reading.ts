/** Longer surfaces first so RUNTEQ祭 wins over RUNTEQ. */
export const READING_DICTIONARY: { surface: string; reading: string }[] = [
  { surface: "RUNTEQ祭", reading: "ランテックさい" },
  { surface: "TypeScript", reading: "タイプスクリプト" },
  { surface: "JavaScript", reading: "ジャバスクリプト" },
  { surface: "VOICEVOX", reading: "ボイスボックス" },
  { surface: "Next.js", reading: "ネクストジェイエス" },
  { surface: "Node.js", reading: "ノードジェイエス" },
  { surface: "GitHub", reading: "ギットハブ" },
  { surface: "SQLite", reading: "エスキューライト" },
  { surface: "Postgres", reading: "ポストグレス" },
  { surface: "React", reading: "リアクト" },
  { surface: "Hono", reading: "ホノ" },
  { surface: "OAuth", reading: "オーオース" },
  { surface: "RUNTEQ", reading: "ランテック" },
  { surface: "HTML", reading: "エイチティーエムエル" },
  { surface: "JSON", reading: "ジェイソン" },
  { surface: "CSS", reading: "シーエスエス" },
  { surface: "API", reading: "エーピーアイ" },
  { surface: "URL", reading: "ユーアールエル" },
  { surface: "npm", reading: "エヌピーエム" },
  { surface: "AI", reading: "エーアイ" },
].sort((a, b) => b.surface.length - a.surface.length);

const MORA: [string, string][] = [
  ["kya", "キャ"], ["kyu", "キュ"], ["kyo", "キョ"],
  ["sha", "シャ"], ["shu", "シュ"], ["sho", "ショ"], ["shi", "シ"],
  ["cha", "チャ"], ["chu", "チュ"], ["cho", "チョ"], ["chi", "チ"],
  ["tsu", "ツ"], ["nya", "ニャ"], ["nyu", "ニュ"], ["nyo", "ニョ"],
  ["hya", "ヒャ"], ["hyu", "ヒュ"], ["hyo", "ヒョ"],
  ["rya", "リャ"], ["ryu", "リュ"], ["ryo", "リョ"],
  ["gya", "ギャ"], ["gyu", "ギュ"], ["gyo", "ギョ"],
  ["ja", "ジャ"], ["ju", "ジュ"], ["jo", "ジョ"], ["ji", "ジ"],
  ["fa", "ファ"], ["fi", "フィ"], ["fe", "フェ"], ["fo", "フォ"],
  ["va", "ヴァ"], ["vi", "ヴィ"], ["vu", "ヴ"], ["ve", "ヴェ"], ["vo", "ヴォ"],
  ["ka", "カ"], ["ki", "キ"], ["ku", "ク"], ["ke", "ケ"], ["ko", "コ"],
  ["sa", "サ"], ["si", "シ"], ["su", "ス"], ["se", "セ"], ["so", "ソ"],
  ["ta", "タ"], ["ti", "ティ"], ["tu", "ツ"], ["te", "テ"], ["to", "ト"],
  ["na", "ナ"], ["ni", "ニ"], ["nu", "ヌ"], ["ne", "ネ"], ["no", "ノ"],
  ["ha", "ハ"], ["hi", "ヒ"], ["hu", "フ"], ["he", "ヘ"], ["ho", "ホ"],
  ["ma", "マ"], ["mi", "ミ"], ["mu", "ム"], ["me", "メ"], ["mo", "モ"],
  ["ya", "ヤ"], ["yu", "ユ"], ["yo", "ヨ"],
  ["ra", "ラ"], ["ri", "リ"], ["ru", "ル"], ["re", "レ"], ["ro", "ロ"],
  ["wa", "ワ"], ["wo", "ヲ"],
  ["ga", "ガ"], ["gi", "ギ"], ["gu", "グ"], ["ge", "ゲ"], ["go", "ゴ"],
  ["za", "ザ"], ["zi", "ジ"], ["zu", "ズ"], ["ze", "ゼ"], ["zo", "ゾ"],
  ["da", "ダ"], ["di", "ディ"], ["du", "ドゥ"], ["de", "デ"], ["do", "ド"],
  ["ba", "バ"], ["bi", "ビ"], ["bu", "ブ"], ["be", "ベ"], ["bo", "ボ"],
  ["pa", "パ"], ["pi", "ピ"], ["pu", "プ"], ["pe", "ペ"], ["po", "ポ"],
  ["n", "ン"],
  ["a", "ア"], ["i", "イ"], ["u", "ウ"], ["e", "エ"], ["o", "オ"],
];

const LETTER: Record<string, string> = {
  a: "エー", b: "ビー", c: "シー", d: "ディー", e: "イー", f: "エフ", g: "ジー",
  h: "エイチ", i: "アイ", j: "ジェー", k: "ケー", l: "エル", m: "エム", n: "エヌ",
  o: "オー", p: "ピー", q: "キュー", r: "アール", s: "エス", t: "ティー", u: "ユー",
  v: "ブイ", w: "ダブリュー", x: "エックス", y: "ワイ", z: "ゼット",
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dictionaryReading(word: string): string | null {
  const found = READING_DICTIONARY.find((entry) => entry.surface.toLowerCase() === word.toLowerCase());
  return found?.reading ?? null;
}

function romajiToKana(word: string): string | null {
  let index = 0;
  let out = "";
  const text = word.toLowerCase();
  while (index < text.length) {
    const doubled = text[index] === text[index + 1] && text[index] !== "n" && /[a-z]/.test(text[index]);
    if (doubled) {
      out += "ッ";
      index += 1;
      continue;
    }
    const mora = MORA.find(([roma]) => text.startsWith(roma, index));
    if (!mora) return null;
    out += mora[1];
    index += mora[0].length;
  }
  return out;
}

function asciiWordToKana(word: string): string {
  const known = dictionaryReading(word);
  if (known) return known;
  return romajiToKana(word) ?? [...word.toLowerCase()].map((char) => LETTER[char] ?? "").join("");
}

export type ReadingPair = { surface: string; reading: string };

/** Subtitles keep the written words. This is the line VOICEVOX should receive. */
export function toReading(text: string, extra: ReadingPair[] = []): string {
  let reading = text;
  const pairs = [...extra.filter((pair) => pair.surface && pair.reading), ...READING_DICTIONARY].sort(
    (a, b) => b.surface.length - a.surface.length,
  );
  for (const entry of pairs) {
    reading = reading.replace(new RegExp(escapeRegExp(entry.surface), "g"), entry.reading);
  }
  reading = reading.replace(/[A-Za-z][A-Za-z0-9.+#-]*/g, (word) => asciiWordToKana(word));
  return reading;
}

export function readingsFor(lines: string[], extra: ReadingPair[] = []): string[] {
  return lines.map((line) => toReading(line, extra));
}
