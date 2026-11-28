"use client";

import { useActionState, useState } from "react";
import { castVoteAction, withdrawVoteAction, type ActionState } from "@/app/actions";
import { PaperButton, PaperLink } from "@/components/paper-button";
import { ThanksBurst } from "@/components/thanks-burst";

const initial: ActionState = {};

export function VoteBox({
  entryId,
  voted,
  block,
  remaining,
  maxVotes,
  open,
  signedIn,
  loginHref,
  preview = "",
}: {
  entryId: string;
  voted: boolean;
  block: "self" | "team" | null;
  remaining: number;
  maxVotes: number;
  open: boolean;
  signedIn: boolean;
  loginHref: string;
  preview?: string;
}) {
  const [voteState, voteAction, votePending] = useActionState(castVoteAction, initial);
  const [removeState, removeAction, removePending] = useActionState(withdrawVoteAction, initial);
  const [burst, setBurst] = useState(false);
  const [seen, setSeen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  if (voteState.celebrate && !seen && !burst) {
    setSeen(true);
    setBurst(true);
  }
  const message = voteState.message || voteState.error || removeState.message || removeState.error;

  if (!signedIn) {
    return (
      <div className="notice p-4">
        <p className="font-bold">投票するにはログインしてください。</p>
        <PaperLink href={loginHref} tone="red" className="mt-3">
          ログインしてはじめる
        </PaperLink>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="notice notice-warn p-4">
        <p className="font-bold">いまは投票を受け付けていません。</p>
        <p className="mt-1 text-sm">審査と投票は 2026年12月30日 0:00 から 2027年1月7日 23:59 までです。</p>
      </div>
    );
  }

  if (block === "self") {
    return <p className="notice notice-warn p-4 font-bold">自分の作品には投票できません。</p>;
  }
  if (block === "team") {
    return <p className="notice notice-warn p-4 font-bold">チームの作品には投票できません。</p>;
  }

  return (
    <div className="notice p-4">
      {burst ? <ThanksBurst onClose={() => setBurst(false)} /> : null}
      <ol className="vote-steps">
        <li className="done">1. ログイン済み</li>
        <li className={voted || confirming ? "done" : "now"}>2. この作品を選ぶ</li>
        <li className={voted ? "done" : confirming ? "now" : ""}>3. 投票を確定する</li>
      </ol>
      <p className="text-sm font-bold">
        あと {remaining} 票（1人 {maxVotes} 票まで）。作品ごとの票数は公開していません。
      </p>
      {voted ? (
        <form action={removeAction} className="mt-3">
          <input type="hidden" name="entryId" value={entryId} />
          <input type="hidden" name="preview" value={preview} />
          <PaperButton type="submit" tone="cream" disabled={removePending}>
            {removePending ? "取り消しています…" : "この投票を取り消す"}
          </PaperButton>
        </form>
      ) : remaining <= 0 ? (
        <p className="mt-3 font-bold">投票は1人{maxVotes}票までです。取り消すと、別の作品に入れられます。</p>
      ) : (
        confirming ? (
          <form action={voteAction} className="mt-3">
            <p className="font-bold">この作品に1票入れます。よろしいですか？</p>
            <input type="hidden" name="entryId" value={entryId} />
            <input type="hidden" name="preview" value={preview} />
            <div className="mt-3 flex flex-wrap gap-2">
              <PaperButton type="submit" tone="red" disabled={votePending}>
                {votePending ? "投票しています…" : "投票を確定する"}
              </PaperButton>
              <button type="button" className="h-12 px-4 text-sm underline" onClick={() => setConfirming(false)}>
                戻る
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="mt-3 h-12 bg-[#b11b3d] px-6 text-sm text-white" onClick={() => setConfirming(true)}>
            この作品に投票する
          </button>
        )
      )}
      {message ? <p className="mt-3 text-sm font-bold">{message}</p> : null}
    </div>
  );
}
