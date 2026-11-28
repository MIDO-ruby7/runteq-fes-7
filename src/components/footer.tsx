import { setPhasePreview } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { isPhasePreviewEnabled } from "@/lib/config";
import { phaseLabel, previewIds } from "@/lib/phase";
import { getAppNow } from "@/lib/time";

export async function SiteFooter() {
  const previewEnabled = isPhasePreviewEnabled();
  const clock = previewEnabled ? await getAppNow() : null;
  const user = await getCurrentUser();
  const adminHost = process.env.ADMIN_HOST?.trim();
  const adminHref = adminHost ? `https://${adminHost}/` : "/ops";
  return (
    <footer className="site-footer">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-16">
        <p className="text-lg font-medium">第7回 RUNTEQ祭</p>
        <p className="max-w-xl text-sm leading-7 text-[#6b6560]">
          在校生も卒業生も集まる文化祭です。アプリを出しても、触って投票するだけでも参加できます。期間は日本時間です。
        </p>
        {user?.isAdmin ? (
          <p className="text-xs">
            <a href={adminHref}>運営画面</a>
          </p>
        ) : null}
        {previewEnabled && clock ? (
          <div className="text-sm">
            <p className="font-medium">開発用: 期間のプレビュー</p>
            <p className="mt-1 text-[#6b6560]">本番では出ません。ボタンを押すと、その期間として画面と受付が動きます。</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={setPhasePreview}>
                <input type="hidden" name="phase" value="real" />
                <button type="submit" className="preview-chip" aria-pressed={clock.preview === null}>
                  実際の日時
                </button>
              </form>
              {previewIds.map((id) => (
                <form key={id} action={setPhasePreview}>
                  <input type="hidden" name="phase" value={id} />
                  <button type="submit" className="preview-chip" aria-pressed={clock.preview === id}>
                    {phaseLabel[id]}
                  </button>
                </form>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </footer>
  );
}
