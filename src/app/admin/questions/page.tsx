import { Suspense } from "react";
import { deleteQuestionAction, moveQuestionAction, saveQuestionAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { listQuestions } from "@/lib/db/community";
import { db } from "@/lib/db/client";

export default function QuestionsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">投票項目</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <Builder />
      </Suspense>
    </div>
  );
}

async function Builder() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return <p className="mt-6">運営だけが見られます。</p>;
  const questions = await listQuestions(await db());
  return (
    <div className="mt-6 space-y-6">
      {questions.map((question) => (
        <article key={question.id} className="border-t border-[#e6e6e6] py-4">
          <form action={saveQuestionAction} className="grid gap-2">
            <input type="hidden" name="id" value={question.id} />
            <input name="title" defaultValue={question.title} className="h-11 rounded-sm border border-[#e6e6e6] px-2" />
            <select name="kind" defaultValue={question.kind} className="h-11 rounded-sm border border-[#e6e6e6] px-2">
              <option value="pick">作品をN個選ぶ</option>
              <option value="single">作品を1つ選ぶ</option>
              <option value="stars">星1〜5</option>
              <option value="text">自由記述</option>
            </select>
            <label className="text-sm">
              最大数 <input name="maxPicks" type="number" min={1} max={20} defaultValue={question.maxPicks} className="ml-2 w-20 border px-2" />
            </label>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" name="required" defaultChecked={question.required === 1} /> 必須
            </label>
            <button type="submit" className="text-sm font-bold underline">
              更新
            </button>
          </form>
          <div className="mt-2 flex gap-3 text-sm">
            <form action={moveQuestionAction}>
              <input type="hidden" name="id" value={question.id} />
              <input type="hidden" name="direction" value="up" />
              <button type="submit">上へ</button>
            </form>
            <form action={moveQuestionAction}>
              <input type="hidden" name="id" value={question.id} />
              <input type="hidden" name="direction" value="down" />
              <button type="submit">下へ</button>
            </form>
            {question.id !== "q_default" ? (
              <form action={deleteQuestionAction}>
                <input type="hidden" name="id" value={question.id} />
                <button type="submit">削除</button>
              </form>
            ) : null}
          </div>
        </article>
      ))}
      <form action={saveQuestionAction} className="grid gap-2 border-t border-[#e6e6e6] pt-4">
        <h2 className="font-bold">新しい質問</h2>
        <input name="title" placeholder="アイデア賞" className="h-11 rounded-sm border border-[#e6e6e6] px-2" />
        <select name="kind" className="h-11 rounded-sm border border-[#e6e6e6] px-2">
          <option value="pick">作品をN個選ぶ</option>
          <option value="single">作品を1つ選ぶ</option>
          <option value="stars">星1〜5</option>
          <option value="text">自由記述</option>
        </select>
        <input name="maxPicks" type="number" min={1} defaultValue={1} className="h-11 w-24 rounded-sm border border-[#e6e6e6] px-2" />
        <button type="submit" className="h-11 bg-[#222] text-white">
          追加
        </button>
      </form>
    </div>
  );
}
