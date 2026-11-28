"use client";

import { useActionState, useState } from "react";
import { saveEntryAction, type ActionState } from "@/app/actions";
import { PaperButton } from "@/components/paper-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EntryDraft } from "@/lib/types";

const fieldClass = "h-11 rounded-sm border border-[#e4dfd8] bg-white text-base shadow-none";

async function fileToJpeg(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    throw new Error("type");
  }
  if (file.size > 8_000_000) throw new Error("size");
  const bitmap = await createImageBitmap(file);
  const max = 1200;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let quality = 0.72;
  let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  while (blob && blob.size > 650_000 && quality > 0.4) {
    quality -= 0.1;
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  }
  if (!blob || blob.size > 800_000) throw new Error("size");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(blob);
  });
  return dataUrl;
}

export function EntryForm({
  initial,
  hasImage,
  canEdit,
  closedMessage,
  preview = "",
}: {
  initial: EntryDraft;
  hasImage: boolean;
  canEdit: boolean;
  closedMessage: string | null;
  preview?: string;
}) {
  const [entryType, setEntryType] = useState(initial.entryType);
  const [description, setDescription] = useState(initial.description);
  const [state, submit, pending] = useActionState(async (prev: ActionState, formData: FormData) => {
    const file = formData.get("imageFile");
    formData.delete("imageFile");
    if (file instanceof File && file.size > 0) {
      try {
        formData.set("imageData", await fileToJpeg(file));
      } catch {
        return { error: "画像を読み取れませんでした。JPEGかPNG、または画像のURLを使ってください。" };
      }
    }
    return saveEntryAction(prev, formData);
  }, {} as ActionState);

  return (
    <form action={submit} className="space-y-5">
      <input type="hidden" name="preview" value={preview} />
      {closedMessage ? <p className="notice notice-warn p-4 font-bold">{closedMessage}</p> : null}
      {state.error ? <p className="notice notice-bad p-4 font-bold">{state.error}</p> : null}

      <div className="space-y-2">
        <Label htmlFor="name">アプリ名</Label>
        <Input id="name" name="name" required disabled={!canEdit} maxLength={32} defaultValue={initial.name} className={fieldClass} placeholder="朝ごはん当番" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">短い説明</Label>
        <Textarea
          id="description"
          name="description"
          required
          disabled={!canEdit}
          maxLength={140}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-28 rounded-sm border border-[#e4dfd8] bg-white text-base shadow-none"
          placeholder="何ができて、誰が使うかをひとことで。"
        />
        <p className="text-xs text-[#5c6168]">{description.length} / 140</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="appUrl">デプロイしたアプリのURL</Label>
        <Input id="appUrl" name="appUrl" type="url" required disabled={!canEdit} defaultValue={initial.appUrl} className={fieldClass} placeholder="https://example.com" />
        <p className="text-xs text-[#5c6168]">公開されていて、ブラウザで開けるURLが必要です。</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="repoUrl">GitHubリポジトリのURL（任意）</Label>
        <Input id="repoUrl" name="repoUrl" type="url" disabled={!canEdit} defaultValue={initial.repoUrl} className={fieldClass} placeholder="https://github.com/you/app" />
      </div>

      <fieldset className="space-y-3" disabled={!canEdit}>
        <legend className="text-sm font-bold">スクリーンショット</legend>
        <div className="space-y-2">
          <Label htmlFor="imageFile">画像ファイル</Label>
          <Input id="imageFile" name="imageFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={!canEdit} className={`${fieldClass} py-2`} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="imageUrl">または画像URL</Label>
          <Input id="imageUrl" name="imageUrl" type="url" disabled={!canEdit} defaultValue={initial.imageUrl} className={fieldClass} placeholder="https://example.com/screen.png" />
        </div>
        {hasImage ? <p className="text-xs text-[#5c6168]">画像は登録済みです。空のままだと、いまの画像を残します。</p> : null}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="techStack">技術スタック</Label>
        <Input id="techStack" name="techStack" required disabled={!canEdit} maxLength={60} defaultValue={initial.techStack} className={fieldClass} placeholder="Next.js / TypeScript" />
        <p className="text-xs text-[#5c6168]">言語もフレームワークも自由です。Rails以外でも応募できます。</p>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-bold">個人 / チーム</legend>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["individual", "個人"],
              ["team", "チーム"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 font-bold">
              <input
                type="radio"
                name="entryType"
                value={value}
                checked={entryType === value}
                disabled={!canEdit}
                onChange={() => setEntryType(value)}
              />
              {label}
            </label>
          ))}
        </div>
        {entryType === "team" ? (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="teamMemberNames">チームメンバーの名前</Label>
              <Input id="teamMemberNames" name="teamMemberNames" disabled={!canEdit} defaultValue={initial.teamMemberNames} className={fieldClass} placeholder="田中ゆい、佐藤れん" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="teamGithubLogins">メンバーのGitHubユーザー名（任意）</Label>
              <Input id="teamGithubLogins" name="teamGithubLogins" disabled={!canEdit} defaultValue={initial.teamGithubLogins} className={fieldClass} placeholder="sato-ren, suzuki-mio" />
              <p className="text-xs text-[#5c6168]">書いたアカウントは、この作品に投票できなくなります。</p>
            </div>
          </div>
        ) : null}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="category">カテゴリ（任意）</Label>
        <Input id="category" name="category" disabled={!canEdit} maxLength={24} defaultValue={initial.category} className={fieldClass} placeholder="生活、地図、学校など" />
      </div>

      <label className="notice flex items-start gap-3 p-4">
        <Checkbox name="acknowledged" value="yes" defaultChecked disabled={!canEdit} required={canEdit} className="mt-1 size-5" />
        <span className="text-sm leading-7">
          AIの利用は問題ありません。過去のRUNTEQ祭やバトランに出したアプリも、入賞の有無にかかわらず、手を加えてあれば応募できます。チーム開発も大丈夫です。この内容を確認しました。
        </span>
      </label>

      {canEdit ? (
        <PaperButton type="submit" tone="red" disabled={pending}>
          {pending ? "保存しています…" : initial.name ? "応募内容を保存する" : "この内容で応募する"}
        </PaperButton>
      ) : null}
    </form>
  );
}
