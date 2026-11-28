import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SpotArt } from "@/components/decor";
import { PaperLink } from "@/components/paper-button";
import { ChalkSkeleton, PhaseBoard } from "@/components/phase-board";
import { VoteBox } from "@/components/vote-box";
import { getCurrentUser } from "@/lib/auth";
import { getMaxVotesPerUser } from "@/lib/config";
import { db } from "@/lib/db/client";
import { listForVoting } from "@/lib/db/queries";
import { isVotingOpen } from "@/lib/phase";
import { Shot } from "@/components/shot";
import { getAppNow } from "@/lib/time";

export const metadata: Metadata = { title: "投票" };

export default function VotePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-16">
      <div className="page-intro">
        <div>
          <h1 className="paper-sign">投票する</h1>
          <p className="mt-4">3ステップです。ログインして、作品を選んで、確認してから票を入れます。自分の作品とチームの作品は選べません。</p>
          <ol className="step-row">
            <li><span>1</span>ログイン</li>
            <li><span>2</span>作品を選ぶ</li>
            <li><span>3</span>投票を確定</li>
          </ol>
        </div>
        <SpotArt src="/illust/spot-vote.png" />
      </div>
      <div className="mt-6">
        <Suspense fallback={<ChalkSkeleton />}>
          <VoteContent searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function VoteContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const clock = await getAppNow(params.preview);
  const user = await getCurrentUser();
  const database = await db();
  const { entries, used } = await listForVoting(
    database,
    user ? { id: user.id, login: user.login } : null,
  );
  const maxVotes = getMaxVotesPerUser();
  const open = isVotingOpen(clock.now);
  return (
    <div className="space-y-5">
      <PhaseBoard previewParam={params.preview} />
      {user && open ? (
        <p className="notice p-4 font-bold">
          {user.name} さんの残り票は {Math.max(maxVotes - used, 0)} 票です。
        </p>
      ) : null}
      {!user ? (
        <div className="notice p-4">
          <p className="font-bold">投票するにはログインしてください。</p>
          <p className="mt-1 text-sm">ログインすると、残り票がここに出ます。</p>
          <PaperLink href="/login?next=/vote" tone="red" className="mt-3">
            ログインしてはじめる
          </PaperLink>
        </div>
      ) : null}
      {entries.length === 0 ? (
        <p className="empty-state">投票できる作品はまだありません。応募が確認されると、ここに並びます。</p>
      ) : null}
      <ul className="space-y-5">
        {entries.map((entry) => {
          return (
            <li key={entry.id} id={`entry-${entry.id}`} className="scroll-mt-6 border-t border-[#e6e6e6] bg-transparent py-8">
              <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                <Shot src={entry.imageUrl} alt="" />
                <div>
                  <h2 className="font-display text-3xl leading-snug">
                    <Link href={`/apps/${entry.id}`} className="underline decoration-[#ffc83d] decoration-4 underline-offset-4">
                      {entry.name}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm leading-7">{entry.description}</p>
                  <p className="mt-2 text-xs font-bold text-[#5c6168]">
                    {entry.ownerName} ／ {entry.techStack}
                    {entry.entryType === "team" ? ` ／ ${entry.teamMemberNames}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold">
                    <a href={entry.appUrl} target="_blank" rel="noreferrer" className="underline">
                      アプリを開く
                    </a>
                    {entry.repoUrl ? (
                      <a href={entry.repoUrl} target="_blank" rel="noreferrer" className="underline">
                        GitHub
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <VoteBox
                  entryId={entry.id}
                  voted={entry.votedByMe}
                  block={entry.block}
                  remaining={Math.max(maxVotes - used, 0)}
                  maxVotes={maxVotes}
                  open={open}
                  signedIn={Boolean(user)}
                  loginHref={`/login?next=${encodeURIComponent("/vote")}`}
                  preview={clock.preview ?? ""}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {!user ? (
        <PaperLink href="/login?next=/vote" tone="yellow">
          ログインして投票する
        </PaperLink>
      ) : null}
    </div>
  );
}
