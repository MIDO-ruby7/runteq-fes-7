import { readingsFor, toReading, type ReadingPair } from "./reading";

export const ZUNDA_CREDIT = "VOICEVOX:ずんだもん";

export type IntroSlide = { headline: string; caption: string; callout: string; seconds: number };

export type IntroScript = {
  title: string;
  credit: typeof ZUNDA_CREDIT;
  seconds: number;
  codeUsed: boolean;
  note: string;
  narration: string[];
  readings: string[];
  slides: IntroSlide[];
};

export function parseGithubRepo(repoUrl: string | null): { owner: string; repo: string } | null {
  if (!repoUrl) return null;
  try {
    const url = new URL(repoUrl);
    if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (!owner || !repo) return null;
    return { owner, repo: repo.replace(/\.git$/, "") };
  } catch {
    return null;
  }
}

type RepoRead = { readme: string; files: string[] } | { skipped: string };

export async function readPublicRepo(repoUrl: string | null, fetchImpl: typeof fetch = fetch): Promise<RepoRead> {
  const parsed = parseGithubRepo(repoUrl);
  if (!parsed) return { skipped: "リポジトリがないので、応募フォームの内容だけを使います。" };
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "runteq-fes",
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };
  const repo = await fetchImpl(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, { headers });
  if (repo.status === 401 || repo.status === 403 || repo.status === 404) {
    return { skipped: "非公開リポジトリのためコードは読まず、応募フォームだけを使います。" };
  }
  if (!repo.ok) return { skipped: "リポジトリを読めなかったので、応募フォームだけを使います。" };
  const readmeResponse = await fetchImpl(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/readme`, {
    headers: { ...headers, Accept: "application/vnd.github.raw" },
  });
  const readme = readmeResponse.ok ? (await readmeResponse.text()).slice(0, 2000) : "";
  const treeResponse = await fetchImpl(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/`, { headers });
  let files: string[] = [];
  if (treeResponse.ok) {
    const items = (await treeResponse.json()) as { name?: string }[];
    if (Array.isArray(items)) files = items.map((item) => item.name ?? "").filter(Boolean).slice(0, 30);
  }
  return { readme, files };
}

function slide(headline: string, caption: string, callout: string, seconds: number): IntroSlide {
  return { headline: headline.slice(0, 16), caption: caption.slice(0, 90), callout: callout.slice(0, 16), seconds };
}

function assignSeconds(count: number): number[] {
  const preset = [4, 6, 7, 7, 7, 6];
  const seconds = preset.slice(0, count);
  while (seconds.length < count) seconds.push(5);
  let total = seconds.reduce((sum, value) => sum + value, 0);
  while (total > 45 && seconds.some((value) => value > 4)) {
    const index = seconds.findIndex((value) => value > 4);
    seconds[index] -= 1;
    total -= 1;
  }
  while (total < 30) {
    seconds[Math.min(2, seconds.length - 1)] += 1;
    total += 1;
  }
  return seconds;
}

function featurePool(highlights: string[], readmeLine: string, files: string[], description: string): string[] {
  const skip = /readme|license|gitignore|package|tsconfig|node_modules/i;
  const pool: string[] = [];
  const push = (value: string) => {
    const text = value.trim();
    if (!text || text === description || (description && text.includes(description))) return;
    if (skip.test(text)) return;
    if (!pool.includes(text)) pool.push(text);
  };
  highlights.forEach(push);
  push(readmeLine);
  files.forEach((file) => push(file.replace(/\.[^.]+$/, "")));
  for (const extra of ["最初の画面で今日やることが分かる", "記録が残るからあとで見返せる", "次に押すところが迷わない"]) {
    if (pool.length >= 3) break;
    push(extra);
  }
  return pool.slice(0, 3);
}

function spokenFeature(feature: string): string {
  if (feature.includes("のだ") || /[。！？]$/.test(feature) || feature.includes("ます")) return feature;
  if ([...feature].length > 12) return `${feature}のだ`;
  return `${feature}が、ここで分かるのだ`;
}

function beatsFor(name: string, features: string[]): { headline: string; spoken: string; callout: string }[] {
  const duty = /当番|朝ごはん/.test(name);
  const hook = duty ? "朝ごはん当番、また私？ってなってない？" : `${name}、まだ手で回してない？`;
  const pain = duty ? "同じ人ばかり作って、不公平な朝が続いてるのだ" : `${name}の前に、面倒が残ったままなのだ`;
  const featureBeats = features.map((feature) => {
    const headline = [...feature.split(/[、。]/)[0]].slice(0, 8).join("");
    return {
      headline,
      spoken: spokenFeature(feature),
      callout: headline,
    };
  });
  return [
    { headline: duty ? "また私？" : [...name].slice(0, 8).join(""), spoken: hook, callout: "" },
    { headline: duty ? "偏る朝" : "面倒が残る", spoken: pain, callout: "" },
    ...featureBeats,
    { headline: name, spoken: `気に入ったら、RUNTEQ祭で投票してね。ナレーションは${ZUNDA_CREDIT}`, callout: "" },
  ];
}

export async function buildIntroScript(
  input: { name: string; description: string; highlights: string; repoUrl: string | null; readings?: ReadingPair[] },
  fetchImpl: typeof fetch = fetch,
): Promise<IntroScript> {
  const repo = await readPublicRepo(input.repoUrl, fetchImpl);
  const codeUsed = "readme" in repo;
  const highlights = input.highlights
    .split("\n")
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);
  const fromReadme = codeUsed
    ? repo.readme.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#") && !line.startsWith("!")) ?? ""
    : "";
  const features = featurePool(highlights, fromReadme, codeUsed ? repo.files : [], input.description.trim());
  const beats = beatsFor(input.name, features);
  const timed = assignSeconds(beats.length);
  const narration = beats.map((beat) => beat.spoken);
  const slides = beats.map((beat, index) => slide(beat.headline, beat.spoken, beat.callout, timed[index] ?? 5));
  const seconds = slides.reduce((sum, item) => sum + item.seconds, 0);
  const extra = input.readings ?? [];
  const script: IntroScript = {
    title: input.name,
    credit: ZUNDA_CREDIT,
    seconds,
    codeUsed,
    note: codeUsed ? "公開リポジトリのREADMEとファイル名だけを読みました。コードは実行していません。" : repo.skipped,
    narration,
    readings: readingsFor(narration, extra),
    slides,
  };
  return polishNarration(script, fetchImpl, extra);
}

async function polishNarration(script: IntroScript, fetchImpl: typeof fetch, extra: ReadingPair[]): Promise<IntroScript> {
  const url = process.env.LLM_API_URL;
  const key = process.env.LLM_API_KEY;
  if (!url || !key) return script;
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: `祭の紹介を6行。各行は前の行と別の内容。応募文をそのまま繰り返さない。1行目は具体的な問い。2行目は具体的な困りごと。3から5行目は別々の機能。6行目のdisplayは「RUNTEQ祭で投票してね」と「${ZUNDA_CREDIT}」。ずんだもんの口調。立ち絵は書かない。displayは字幕用でRUNTEQ祭と書く。readingは読み上げ用で、RUNTEQ祭はランテックさい、GitHubはギットハブ、英単語はかなにする。JSONだけ: {"lines":[{"display":"","reading":""}]}\n${script.narration.join("\n")}`,
          },
        ],
      }),
    });
    if (!response.ok) return script;
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content ?? "";
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return script;
    const parsed = JSON.parse(match[0]) as { lines?: { display?: unknown; reading?: unknown }[]; narration?: unknown };
    const pairs = Array.isArray(parsed.lines)
      ? parsed.lines
          .map((line) => ({ display: String(line.display ?? "").slice(0, 140), reading: String(line.reading ?? "") }))
          .filter((line) => line.display)
          .slice(0, 6)
      : Array.isArray(parsed.narration)
        ? parsed.narration.map((line) => ({ display: String(line).slice(0, 140), reading: "" })).filter((line) => line.display).slice(0, 6)
        : [];
    if (pairs.length < 4) return script;
    if (!pairs.some((line) => line.display.includes("投票してね"))) pairs.push({ display: "RUNTEQ祭で投票してね", reading: "" });
    if (!pairs.some((line) => line.display.includes(ZUNDA_CREDIT))) pairs.push({ display: `ナレーションは${ZUNDA_CREDIT}`, reading: "" });
    const narration = pairs.map((line) => line.display);
    const readings = pairs.map((line) => toReading(line.reading || line.display, extra));
    const timed = assignSeconds(narration.length);
    return {
      ...script,
      narration,
      readings,
      slides: narration.map((line, index) => slide([...line].slice(0, 8).join(""), line, index >= 2 && index < narration.length - 1 ? [...line].slice(0, 10).join("") : "", timed[index] ?? 5)),
      seconds: timed.reduce((sum, value) => sum + value, 0),
    };
  } catch {
    return script;
  }
}
