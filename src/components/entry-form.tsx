"use client";

import { useActionState, useState } from "react";
import { saveEntryAction, type ActionState } from "@/app/actions";
import { PaperButton } from "@/components/paper-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ENTRY_CATEGORIES } from "@/lib/validators";
import type { EntryDraft } from "@/lib/types";

const fieldClass = "h-11 rounded-sm border border-[#e6e6e6] bg-white text-base shadow-none";

async function fileToJpeg(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") throw new Error("type");
  if (file.size > 8_000_000) throw new Error("size");
  const bitmap = await createImageBitmap(file);
  const max = 1600;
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
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob || blob.size > 900_000) throw new Error("size");
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(blob);
  });
}

export function EntryForm({
  initial,
  hasImage,
  canEdit,
  closedMessage,
  preview = "",
  mattermostUrl = "",
  contactUrl = "",
}: {
  initial: EntryDraft;
  hasImage: boolean;
  canEdit: boolean;
  closedMessage: string | null;
  preview?: string;
  mattermostUrl?: string;
  contactUrl?: string;
}) {
  const [entryType, setEntryType] = useState(initial.entryType);
  const [repoNone, setRepoNone] = useState(initial.repoNone);
  const [state, submit, pending] = useActionState(async (prev: ActionState, formData: FormData) => {
    const file = formData.get("imageFile");
    const clip = formData.get("clipFile");
    formData.delete("imageFile");
    formData.delete("clipFile");
    if (file instanceof File && file.size > 0) {
      try {
        formData.set("imageData", await fileToJpeg(file));
      } catch {
        return { error: "画像を読み取れませんでした。横1000px以上のJPEGかPNGを試してください。" };
      }
    }
    if (clip instanceof File && clip.size > 0) {
      if (clip.size > 20 * 1024 * 1024) return { error: "作者クリップは20MBまでです。" };
      const body = new FormData();
      body.set("file", clip);
      const response = await fetch("/api/uploads/clip", { method: "POST", body });
      const payload = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !payload.id) return { error: payload.error ?? "クリップを送れませんでした。" };
      formData.set("clipId", payload.id);
    }
    return saveEntryAction(prev, formData);
  }, {} as ActionState);

  return (
    <form action={submit} className="space-y-5">
      <input type="hidden" name="preview" value={preview} />
      <ol className="step-row" aria-label="入力の順番">
        <li><span>1</span>あなた</li>
        <li><span>2</span>アプリ</li>
        <li><span>3</span>確認して送る</li>
      </ol>
      <p className="text-lg font-medium">バトランが甲子園、RUNTEQ祭は文化祭！</p>
      <p className="text-sm leading-7">
        出したあとは、運営が動作を確認してから公開されます。AIを使ったアプリも出せます。
        {mattermostUrl ? (
          <>
            {" "}
            Timesの連絡は <a href={mattermostUrl}>Mattermost</a> のDMです。
          </>
        ) : (
          " Timesの連絡はMattermostのDMです。"
        )}
        {contactUrl ? (
          <>
            {" "}
            運営への連絡は <a href={contactUrl}>こちら</a>。
          </>
        ) : null}
      </p>
      {closedMessage ? <p className="notice notice-warn p-4 font-bold">{closedMessage}</p> : null}
      {state.error ? <p className="notice notice-bad p-4 font-bold">{state.error}</p> : null}

      <fieldset className="space-y-3">
        <legend className="font-bold">出し方</legend>
        <label className="mr-4">
          <input type="radio" name="entryType" value="individual" checked={entryType === "individual"} onChange={() => setEntryType("individual")} /> 個人開発
        </label>
        <label>
          <input type="radio" name="entryType" value="team" checked={entryType === "team"} onChange={() => setEntryType("team")} /> チーム開発
        </label>
      </fieldset>

      {entryType === "individual" ? (
        <div className="grid gap-3">
          <Label htmlFor="displayName">名前 / ニックネーム（任意）</Label>
          <p className="text-xs text-[#5c5c5c]">作品ページに出る名前です。例: とぴ</p>
          <Input id="displayName" name="displayName" defaultValue={initial.displayName} className={fieldClass} placeholder="とぴ" />
          <Label htmlFor="cohort">入学期（任意）</Label>
          <Input id="cohort" name="cohort" defaultValue={initial.cohort} className={fieldClass} placeholder="52 や pro1" />
          <Label htmlFor="xUrl">XのURL（任意）</Label>
          <Input id="xUrl" name="xUrl" defaultValue={initial.xUrl} className={fieldClass} />
          <Label htmlFor="timesUrl">TimesのURL（任意）</Label>
          <Input id="timesUrl" name="timesUrl" defaultValue={initial.timesUrl} className={fieldClass} />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox name="showTimes" value="yes" defaultChecked={initial.showTimes === "yes"} />
            TimesのURLを作品ページに出してよい
          </label>
        </div>
      ) : (
        <div className="grid gap-3">
          <Label htmlFor="teamName">チーム名</Label>
          <Input id="teamName" name="teamName" defaultValue={initial.teamName} className={fieldClass} />
          <Label htmlFor="memberLine">メンバーの入学期と名前（任意）</Label>
          <Input id="memberLine" name="memberLine" defaultValue={initial.memberLine || initial.teamMemberNames} className={fieldClass} placeholder="50 ボド / 52 とぴ" />
          <Label htmlFor="repName">代表者の名前（任意）</Label>
          <Input id="repName" name="repName" defaultValue={initial.repName} className={fieldClass} />
          <Label htmlFor="xUrl">XのURL（任意）</Label>
          <Input id="xUrl" name="xUrl" defaultValue={initial.xUrl} className={fieldClass} />
          <Label htmlFor="timesUrl">代表者のTimes URL（任意）</Label>
          <Input id="timesUrl" name="timesUrl" defaultValue={initial.timesUrl} className={fieldClass} />
          <Label htmlFor="memberTimes">他のメンバーのTimes URL（任意）</Label>
          <Textarea id="memberTimes" name="memberTimes" defaultValue={initial.memberTimes} className="min-h-20 rounded-sm border border-[#e6e6e6] bg-white shadow-none" />
          <Label htmlFor="teamGithubLogins">投票から外すGitHubユーザー名（任意）</Label>
          <Input id="teamGithubLogins" name="teamGithubLogins" defaultValue={initial.teamGithubLogins} className={fieldClass} placeholder="bod, topi" />
          <label className="text-sm">Timesを作品ページに出す範囲</label>
          <select name="showTimes" defaultValue={initial.showTimes === "all" || initial.showTimes === "none" ? initial.showTimes : "rep"} className={fieldClass}>
            <option value="rep">代表者のみ</option>
            <option value="all">全員</option>
            <option value="none">全員NG</option>
          </select>
        </div>
      )}

      <div className="grid gap-3">
        <Label htmlFor="name">アプリ名</Label>
        <Input id="name" name="name" defaultValue={initial.name} className={fieldClass} />
        <Label htmlFor="appUrl">アプリのURL</Label>
        <Input id="appUrl" name="appUrl" defaultValue={initial.appUrl} className={fieldClass} />
        <Label htmlFor="category">カテゴリ</Label>
        <select id="category" name="category" defaultValue={initial.category} className={fieldClass}>
          <option value="">選んでください</option>
          {ENTRY_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <Label htmlFor="repoUrl">GitHubのURL</Label>
        <Input id="repoUrl" name="repoUrl" defaultValue={initial.repoUrl} className={fieldClass} disabled={repoNone} />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox name="repoNone" value="1" defaultChecked={initial.repoNone} onCheckedChange={(checked) => setRepoNone(checked === true)} />
          GitHubは不要
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox name="repoPublic" value="1" defaultChecked={initial.repoPublic} />
          GitHubのURLを作品ページに出してよい
        </label>
        <Label htmlFor="imageFile">サムネイル（横1000px以上がおすすめ）</Label>
        <Input id="imageFile" name="imageFile" type="file" accept="image/png,image/jpeg,image/webp" />
        {hasImage ? <p className="text-sm">画像は入っています。差し替えるときだけ選んでください。</p> : null}
        <Label htmlFor="imageUrl">または画像のURL</Label>
        <Input id="imageUrl" name="imageUrl" defaultValue={initial.imageUrl} className={fieldClass} />
        <Label htmlFor="description">一行の説明</Label>
        <Input id="description" name="description" defaultValue={initial.description} className={fieldClass} />
        <Label htmlFor="highlights">手を入れた点</Label>
        <p className="text-xs text-[#5c5c5c]">**太字** と、行頭の - で箇条書きになります。</p>
        <Textarea id="highlights" name="highlights" defaultValue={initial.highlights} className="min-h-28 rounded-sm border border-[#e6e6e6] bg-white shadow-none" />
        <Label htmlFor="organizerNote">運営への一言（公開されません）</Label>
        <Textarea id="organizerNote" name="organizerNote" defaultValue={initial.organizerNote} className="min-h-20 rounded-sm border border-[#e6e6e6] bg-white shadow-none" />
        <Label htmlFor="clipFile">作者クリップ（任意、MP4 / WebM / GIF、20MB・30秒まで）</Label>
        <Input id="clipFile" name="clipFile" type="file" accept="video/mp4,video/webm,image/gif" />
      </div>

      <label className="flex items-start gap-2 text-sm">
        <Checkbox name="acknowledged" value="1" />
        公開URLのアプリであることと、書いた内容にまちがいがないことを確認しました。
      </label>
      <PaperButton type="submit" tone="red" disabled={!canEdit || pending}>
        {pending ? "送っています…" : "応募する"}
      </PaperButton>
    </form>
  );
}
