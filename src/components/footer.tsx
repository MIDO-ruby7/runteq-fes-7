import { setPhasePreview } from "@/app/actions";
import { isPhasePreviewEnabled } from "@/lib/config";
import { phaseLabel, previewIds } from "@/lib/phase";
import { getAppNow } from "@/lib/time";

export async function SiteFooter() {
  const previewEnabled = isPhasePreviewEnabled();
  const clock = previewEnabled ? await getAppNow() : null;
  return (
    <footer className="site-footer">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8">
        <p className="font-display text-2xl">第7回RUNTEQ祭</p>
        <p className="max-w-2xl text-sm leading-7 text-[#d7e4de]">
          RUNTEQの学生コミュニティが開く文化祭です。デプロイしたアプリを持ち寄って、投票で応援します。期間は日本時間です。
        </p>
        {previewEnabled && clock ? (
          <div className="rounded-xl border border-[#f4f7f1]/30 p-3 text-sm">
            <p className="font-bold">開発用: 期間のプレビュー</p>
            <p className="mt-1 text-[#d7e4de]">本番では出ません。ボタンを押すと、その期間として画面と受付が動きます。</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <form action={setPhasePreview}>
                <input type="hidden" name="phase" value="real" />
                <button
                  type="submit"
                  className="rounded-full border border-[#f4f7f1] px-3 py-1"
                  aria-pressed={clock.preview === null}
                >
                  実際の日時
                </button>
              </form>
              {previewIds.map((id) => (
                <form key={id} action={setPhasePreview}>
                  <input type="hidden" name="phase" value={id} />
                  <button
                    type="submit"
                    className="rounded-full border border-[#f4f7f1] px-3 py-1"
                    aria-pressed={clock.preview === id}
                  >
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
