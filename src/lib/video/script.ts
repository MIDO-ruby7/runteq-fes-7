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

export async function buildIntroScript(
  input: { name: string; description: string; highlights: string; repoUrl: string | null },
  fetchImpl: typeof fetch = fetch,
): Promise<IntroScript> {
  const repo = await readPublicRepo(input.repoUrl, fetchImpl);
  const codeUsed = "readme" in repo;
  const feature = input.highlights.split("\n").map((line) => line.replace(/^[-*]\s*/, "").trim()).find(Boolean) || input.description;
  const fromReadme = codeUsed ? repo.readme.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#") && !line.startsWith("!")) : "";
  const narration = [
    `${input.name}。${input.description}`,
    feature,
    fromReadme ? fromReadme.slice(0, 80) : "応募フォームに書かれた内容で紹介しています。",
    `ナレーションは${ZUNDA_CREDIT}`,
  ];
  const slides = [
    slide(input.name, 8),
    slide(input.description, 12),
    slide(feature, 12),
    slide(codeUsed ? `リポジトリ: ${repo.files.slice(0, 4).join("、") || "README"}` : repo.skipped, 10),
    slide(ZUNDA_CREDIT, 8),
  ];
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
            content: `祭の紹介ナレーションを4行にして。最後の行に必ず「${ZUNDA_CREDIT}」を入れる。ずんだもんの口調。立ち絵の指示は書かない。JSONだけ返す: {"narration":["","","",""]}\n${script.narration.join("\n")}`,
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
    const narration = parsed.narration.map((line) => String(line).slice(0, 120)).filter(Boolean).slice(0, 4);
    if (!narration.length) return script;
    if (!narration.some((line) => line.includes(ZUNDA_CREDIT))) narration.push(`ナレーションは${ZUNDA_CREDIT}`);
    return { ...script, narration };
  } catch {
    return script;
  }
}
