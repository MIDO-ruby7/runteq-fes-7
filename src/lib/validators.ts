import { z } from "zod";
import { normalizeHttpUrl, normalizeRepoUrl, parseGithubLogins } from "./urls";

export const entryFields = z.object({
  name: z.string().trim().min(1, "アプリ名を書いてください。").max(32, "アプリ名は32字までです。"),
  description: z
    .string()
    .trim()
    .min(1, "短い説明を書いてください。")
    .max(140, "説明は140字までです。"),
  appUrl: z.string().trim().min(1, "デプロイしたアプリのURLは必須です。").max(400),
  repoUrl: z.string().trim().max(300).default(""),
  imageUrl: z.string().trim().max(2000).default(""),
  imageData: z.string().max(1_200_000).default(""),
  techStack: z
    .string()
    .trim()
    .min(1, "技術スタックを書いてください。")
    .max(60, "技術スタックは60字までです。"),
  entryType: z.enum(["individual", "team"], "個人かチームかを選んでください。"),
  teamMemberNames: z.string().trim().max(120).default(""),
  teamGithubLogins: z.string().trim().max(300).default(""),
  category: z.string().trim().max(24, "カテゴリは24字までです。").default(""),
  acknowledged: z.string().default(""),
});

export type ParsedEntry = {
  name: string;
  description: string;
  appUrl: string;
  repoUrl: string | null;
  imageUrl: string | null;
  imageProvided: boolean;
  techStack: string;
  entryType: "individual" | "team";
  teamMemberNames: string;
  teamGithubLogins: string[];
  category: string;
};

export function parseEntryForm(
  raw: Record<string, string>,
): { ok: true; value: ParsedEntry } | { ok: false; error: string } {
  const parsed = entryFields.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "入力を確認してください。" };
  }
  const data = parsed.data;
  if (!data.acknowledged) {
    return { ok: false, error: "確認のチェックを入れてください。" };
  }

  const appUrl = normalizeHttpUrl(data.appUrl);
  if (!appUrl) {
    return { ok: false, error: "アプリのURLは http か https で書いてください。" };
  }

  const repo = normalizeRepoUrl(data.repoUrl);
  if (repo === null) {
    return { ok: false, error: "リポジトリは github.com のURLにしてください。空欄でも大丈夫です。" };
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
  if (!description) return { ok: false, error: "短い説明を書いてください。" };

  if (data.entryType === "individual") {
    return {
      ok: true,
      value: {
        name: data.name,
        description,
        appUrl,
        repoUrl: repo || null,
        imageUrl,
        imageProvided,
        techStack: data.techStack,
        entryType: "individual",
        teamMemberNames: "",
        teamGithubLogins: [],
        category: data.category,
      },
    };
  }

  if (!data.teamMemberNames) {
    return { ok: false, error: "チームのときは、メンバーの名前を書いてください。" };
  }
  const logins = parseGithubLogins(data.teamGithubLogins);
  if (!logins.ok) return logins;

  return {
    ok: true,
    value: {
      name: data.name,
      description,
      appUrl,
      repoUrl: repo || null,
      imageUrl,
      imageProvided,
      techStack: data.techStack,
      entryType: "team",
      teamMemberNames: data.teamMemberNames.replace(/\s+/g, " ").trim(),
      teamGithubLogins: logins.logins,
      category: data.category,
    },
  };
}
