export const ZUNDA_CREDIT = "VOICEVOX:ずんだもん";

export type IntroScript = {
  title: string;
  credit: typeof ZUNDA_CREDIT;
  seconds: number;
  codeUsed: boolean;
  note: string;
  narration: string[];
  slides: { caption: string; seconds: number }[];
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

function slide(caption: string, seconds: number) {
  return { caption: caption.slice(0, 80), seconds };
}

function assignSeconds(count: number): number[] {
  const preset = [2, 6, 6, 6, 6, 5, 4, 3];
  const seconds = preset.slice(0, count);
  while (seconds.length < count) seconds.push(4);
  let total = seconds.reduce((sum, value) => sum + value, 0);
  while (total > 45 && seconds.length > 1) {
    const index = seconds.findIndex((value, item) => item > 0 && value > 3);
    if (index < 0) break;
    seconds[index] -= 1;
    total -= 1;
  }
  while (total < 30) {
    seconds[Math.min(1, seconds.length - 1)] += 1;
    total += 1;
  }
  return seconds;
}

export async function buildIntroScript(
  input: { name: string; description: string; highlights: string; repoUrl: string | null },
  fetchImpl: typeof fetch = fetch,
): Promise<IntroScript> {
  const repo = await readPublicRepo(input.repoUrl, fetchImpl);
  const codeUsed = "readme" in repo;
  const features = input.highlights
    .split("\n")
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);
  const fromReadme = codeUsed
    ? repo.readme.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#") && !line.startsWith("!"))
    : "";
  const narration = [
    `${input.name}、ちょっと見てほしいのだ`,
    `困りごとがあるのだ。${input.description}`,
    `${input.name}は、こう動くのだ。${input.description}`,
    features[0] || input.description,
    fromReadme ? fromReadme.slice(0, 80) : features[1] || "画面の流れが、その場で分かるのだ",
    features[2] || "次にやることが、アプリの中で分かるのだ",
    "気に入ったら、RUNTEQ祭で投票してね",
    `ナレーションは${ZUNDA_CREDIT}`,
  ];
  const slides = narration.map((line, index) => slide(line, assignSeconds(narration.length)[index] ?? 4));
  const seconds = slides.reduce((sum, item) => sum + item.seconds, 0);
  const script: IntroScript = {
    title: input.name,
    credit: ZUNDA_CREDIT,
    seconds,
    codeUsed,
    note: codeUsed ? "公開リポジトリのREADMEとファイル名だけを読みました。コードは実行していません。" : repo.skipped,
    narration,
    slides,
  };
  return polishNarration(script, fetchImpl);
}

async function polishNarration(script: IntroScript, fetchImpl: typeof fetch): Promise<IntroScript> {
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
            content: `祭の紹介ナレーションを8行にして。1行目は2秒で言い切れるフック。2行目は困りごと。3行目は何をするアプリか。4から6行目は機能。7行目は「RUNTEQ祭で投票してね」。8行目に必ず「${ZUNDA_CREDIT}」。ずんだもんの口調。立ち絵の指示は書かない。JSONだけ返す: {"narration":["","","","","","","",""]}\n${script.narration.join("\n")}`,
          },
        ],
      }),
    });
    if (!response.ok) return script;
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content ?? "";
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return script;
    const parsed = JSON.parse(match[0]) as { narration?: unknown };
    if (!Array.isArray(parsed.narration)) return script;
    const narration = parsed.narration.map((line) => String(line).slice(0, 140)).filter(Boolean).slice(0, 8);
    if (narration.length < 4) return script;
    if (!narration.some((line) => line.includes("投票してね"))) narration.push("RUNTEQ祭で投票してね");
    if (!narration.some((line) => line.includes(ZUNDA_CREDIT))) narration.push(`ナレーションは${ZUNDA_CREDIT}`);
    const timed = assignSeconds(narration.length);
    return {
      ...script,
      narration,
      slides: narration.map((line, index) => slide(line, timed[index] ?? 4)),
      seconds: timed.reduce((sum, value) => sum + value, 0),
    };
  } catch {
    return script;
  }
}
