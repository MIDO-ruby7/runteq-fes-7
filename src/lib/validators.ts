import { z } from "zod";
import { parseContactFields, type ContactInput } from "./contacts";
import { ENTRY_CATEGORIES } from "./entry-categories";
import { normalizeHttpUrl, normalizeRepoUrl, parseGithubLogins } from "./urls";
import { youtubeIdFromUrl } from "./youtube";

export { ENTRY_CATEGORIES };

export const entryFields = z.object({
  name: z.string().trim().min(1, "アプリ名を書いてください。").max(32, "アプリ名は32字までです。"),
  description: z.string().trim().min(1, "一行の説明を書いてください。").max(80, "一行の説明は80字までです。"),
  appUrl: z.string().trim().min(1, "デプロイしたアプリのURLは必須です。").max(400),
  repoUrl: z.string().trim().max(300).default(""),
  repoNone: z.string().default(""),
  repoPublic: z.string().default(""),
  imageUrl: z.string().trim().max(2000).default(""),
  imageData: z.string().max(1_200_000).default(""),
  entryType: z.enum(["individual", "team"], "個人開発かチーム開発かを選んでください。"),
  category: z.enum(ENTRY_CATEGORIES, "カテゴリを選んでください。"),
  displayName: z.string().trim().min(1, "作成者名またはチーム名を書いてください。").max(40, "作成者名またはチーム名は40字までです。"),
  devStyle: z.enum(["solo", "team"], "開発スタイルを選んでください。"),
  nameReading: z.string().trim().max(60).default(""),
  appReading: z.string().trim().min(1, "アプリ名の読みがなを書いてください。").max(60, "アプリ名の読みがなは60字までです。"),
  iconSource: z.string().default("github"),
  iconPath: z.string().trim().max(200).default(""),
  realName: z.string().trim().max(40).default(""),
  contact: z.string().trim().max(200).default(""),
  publicConsent: z.string().default(""),
  contactConsent: z.string().default(""),
  cohort: z.string().trim().max(20).default(""),
  xUrl: z.string().trim().max(300).default(""),
  timesUrl: z.string().trim().max(300).default(""),
  showTimes: z.string().default(""),
  teamName: z.string().trim().max(40).default(""),
  memberLine: z.string().trim().max(200).default(""),
  repName: z.string().trim().max(40).default(""),
  memberTimes: z.string().trim().max(500).default(""),
  teamGithubLogins: z.string().trim().max(300).default(""),
  highlights: z.string().trim().min(1, "手を入れた点を書いてください。").max(2000),
  whyMade: z.string().trim().max(1000, "なぜ作ったかは1000字までです。").default(""),
  techComposition: z.string().trim().max(1000, "技術構成は1000字までです。").default(""),
  craftPoints: z.string().trim().max(1000, "工夫した点は1000字までです。").default(""),
  youtubeUrl: z.string().trim().max(300).default(""),
  organizerNote: z.string().trim().max(1000).default(""),
  acknowledged: z.string().default(""),
  deployed: z.string().default(""),
  clipId: z.string().trim().max(80).default(""),
});

export type ParsedEntry = {
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string | null;
  repoNone: boolean;
  repoPublic: boolean;
  imageUrl: string | null;
  imageProvided: boolean;
  techStack: string;
  entryType: "individual" | "team";
  teamMemberNames: string;
  teamGithubLogins: string[];
  category: string;
  displayName: string;
  devStyle: "solo" | "team";
  nameReading: string;
  appReading: string;
  iconSource: "github" | "upload";
  iconPath: string;
  contact: ContactInput;
  cohort: string;
  xUrl: string | null;
  timesUrl: string | null;
  showTimes: string;
  teamName: string;
  memberLine: string;
  repName: string;
  memberTimes: string;
  highlights: string;
  whyMade: string;
  techComposition: string;
  craftPoints: string;
  youtubeId: string;
  organizerNote: string;
  clipId: string;
};

function optionalGithubRepo(raw: string): { ok: true; url: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: null };
  const repo = normalizeRepoUrl(trimmed);
  const path = repo ? new URL(repo).pathname.replace(/^\/+|\/+$/g, "") : "";
  if (!repo || !repo.startsWith("https://") || path.split("/").filter(Boolean).length < 2) {
    return { ok: false, error: "リポジトリは https://github.com/ からはじまるURLにしてください。" };
  }
  return { ok: true, url: repo };
}

function optionalHttp(value: string, label: string): { ok: true; url: string | null } | { ok: false; error: string } {
  if (!value) return { ok: true, url: null };
  const url = normalizeHttpUrl(value);
  if (!url) return { ok: false, error: `${label}は http か https で書いてください。` };
  return { ok: true, url };
}

export function parseEntryForm(
  raw: Record<string, string>,
): { ok: true; value: ParsedEntry } | { ok: false; error: string } {
  const parsed = entryFields.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "入力を確認してください。" };
  }
  const data = parsed.data;
  if (!data.acknowledged) return { ok: false, error: "確認のチェックを入れてください。" };
  if (data.deployed !== "1" && data.deployed !== "on" && data.deployed !== "true") {
    return { ok: false, error: "「アプリはデプロイされていますか？」にチェックを入れてください。" };
  }
  const contact = parseContactFields(data);
  if (!contact.ok) return contact;
  const iconSource: "github" | "upload" = data.iconSource === "upload" ? "upload" : "github";
  const iconPath = data.iconPath.trim();
  const seedIcon = iconPath.startsWith("/seed/") && !iconPath.includes("..");
  const uploadedIcon = /^icons\/[0-9a-f-]{36}\.webp$/.test(iconPath);
  if (iconSource === "upload" && !seedIcon && !uploadedIcon) {
    return { ok: false, error: "アイコン画像を選ぶか、GitHubのアイコンを使ってください。" };
  }

  const appUrl = normalizeHttpUrl(data.appUrl);
  if (!appUrl) return { ok: false, error: "アプリのURLは http か https で書いてください。" };

  const repo = optionalGithubRepo(data.repoUrl);
  if (!repo.ok) return repo;
  const repoUrl = repo.url;
  const repoNone = repoUrl === null;

  const x = optionalHttp(data.xUrl, "XのURL");
  if (!x.ok) return x;
  const times = optionalHttp(data.timesUrl, "TimesのURL");
  if (!times.ok) return times;

  let youtubeId = "";
  if (data.youtubeUrl) {
    const extracted = youtubeIdFromUrl(data.youtubeUrl);
    if (!extracted) return { ok: false, error: "YouTube動画のURLを確認してください。" };
    youtubeId = extracted;
  }

  let imageUrl: string | null = null;
  let imageProvided = false;
  if (data.imageData) {
    if (!/^data:image\/jpeg;base64,[a-z0-9+/=\s]+$/i.test(data.imageData)) {
      return { ok: false, error: "画像はJPEGとして送り直してください。" };
    }
    imageUrl = data.imageData;
    imageProvided = true;
  } else if (data.imageUrl) {
    const remote = normalizeHttpUrl(data.imageUrl);
    if (!remote || !remote.startsWith("https://")) {
      return { ok: false, error: "画像URLは https からはじめてください。" };
    }
    imageUrl = remote;
    imageProvided = true;
  }

  const description = data.description.replace(/\s+/g, " ").trim();
  const shared = {
    name: data.name,
    description,
    appUrl,
    repoUrl,
    repoNone,
    repoPublic: repoUrl !== null,
    imageUrl,
    imageProvided,
    techStack: data.category,
    category: data.category,
    xUrl: x.url,
    timesUrl: times.url,
    highlights: data.highlights,
    whyMade: data.whyMade,
    techComposition: data.techComposition,
    craftPoints: data.craftPoints,
    youtubeId,
    organizerNote: data.organizerNote,
    clipId: data.clipId,
    displayName: data.displayName,
    devStyle: data.devStyle,
    nameReading: data.nameReading,
    appReading: data.appReading,
    iconSource,
    iconPath: iconSource === "upload" ? iconPath : "",
    contact: contact.value,
    cohort: contact.value.cohort,
    teamGithubLogins: [] as string[],
  };

  if (data.entryType === "individual") {
    return {
      ok: true,
      value: {
        ...shared,
        entryType: "individual",
        displayName: data.displayName,
        cohort: contact.value.cohort,
        showTimes: data.showTimes === "1" || data.showTimes === "on" || data.showTimes === "yes" ? "yes" : "no",
        teamName: "",
        memberLine: "",
        repName: "",
        memberTimes: "",
        teamMemberNames: data.displayName,
      },
    };
  }

  if (!data.teamName) return { ok: false, error: "チーム名を書いてください。" };
  const show = data.showTimes === "all" || data.showTimes === "none" ? data.showTimes : "rep";
  const logins = parseGithubLogins(data.teamGithubLogins);
  if (!logins.ok) return logins;
  return {
    ok: true,
    value: {
      ...shared,
      entryType: "team",
      displayName: data.displayName,
      cohort: contact.value.cohort,
      showTimes: show,
      teamName: data.teamName,
      memberLine: data.memberLine,
      repName: data.repName,
      memberTimes: data.memberTimes,
      teamMemberNames: data.memberLine,
      teamGithubLogins: logins.logins,
    },
  };
}
