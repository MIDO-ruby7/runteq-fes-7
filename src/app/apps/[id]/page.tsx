import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { paperClass, PaperLink } from "@/components/paper-button";
import { VoteBox } from "@/components/vote-box";
import { getCurrentUser } from "@/lib/auth";
import { getMaxVotesPerUser } from "@/lib/config";
import { db } from "@/lib/db/client";
import { getEntryDetail, userVotedFor, voteCountForUser } from "@/lib/db/queries";
import { canEditEntry, isVotingOpen } from "@/lib/phase";
import { Shot } from "@/components/shot";
import { ownershipBlock } from "@/lib/vote-rules";
import { getAppNow } from "@/lib/time";

export const metadata: Metadata = { title: "作品" };

export default function EntryPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-10">読み込んでいます…</div>}>
      <EntryContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function EntryContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const clock = await getAppNow(query.preview);
  const user = await getCurrentUser();
  const database = await db();
  const entry = await getEntryDetail(database, id);
  if (!entry) notFound();
  const canSeeHidden = Boolean(user && (user.isAdmin || user.id === entry.ownerId));
  if (entry.hidden && !canSeeHidden) notFound();

  const maxVotes = getMaxVotesPerUser();
  const used = user ? await voteCountForUser(database, user.id) : 0;
  const voted = user ? await userVotedFor(database, user.id, entry.id) : false;
  const block = user
    ? ownershipBlock(
        { id: user.id, githubLogin: user.login },
        { ownerId: entry.ownerId, ownerGithubLogin: entry.ownerLogin, teamGithubLogins: entry.teamGithubLogins },
      )
    : null;
  const saved = query.saved === "1";

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-8">
      {saved ? <p className="notice mb-4 p-4 font-bold">保存しました。応募期間中は、何度でも直せます。</p> : null}
      {entry.hidden ? <p className="notice notice-warn mb-4 p-4 font-bold">この作品は非公開です。</p> : null}
      <p className="text-sm font-bold text-[#5c6168]">
        {entry.category || "カテゴリなし"} ／ {entry.entryType === "team" ? "チーム" : "個人"}
      </p>
      <h1 className="font-display mt-2 text-4xl sm:text-5xl">{entry.name}</h1>
      <p className="mt-3 text-lg leading-8">{entry.description}</p>
      <Shot src={entry.imageUrl} alt={`${entry.name}の画面`} className="shot mt-5" />
      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="notice p-3">
          <dt className="font-bold">応募した人</dt>
          <dd>
            {entry.ownerName}（{entry.ownerLogin}）
          </dd>
        </div>
        <div className="notice p-3">
          <dt className="font-bold">技術</dt>
          <dd>{entry.techStack}</dd>
        </div>
        {entry.entryType === "team" ? (
          <div className="notice p-3 sm:col-span-2">
            <dt className="font-bold">チーム</dt>
            <dd>{entry.teamMemberNames}</dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={entry.appUrl} className={paperClass("sky")} target="_blank" rel="noreferrer">
          アプリを開く
        </a>
        {entry.repoUrl ? (
          <a href={entry.repoUrl} className={paperClass("cream")} target="_blank" rel="noreferrer">
            GitHub
          </a>
        ) : null}
        {user?.id === entry.ownerId ? (
          <PaperLink href="/apply" tone="yellow">
            {canEditEntry(clock.now) ? "内容を編集" : "応募内容を見る"}
          </PaperLink>
        ) : null}
      </div>
      <div className="mt-6">
        <VoteBox
          entryId={entry.id}
          voted={voted}
          block={block}
          remaining={Math.max(maxVotes - used, 0)}
          maxVotes={maxVotes}
          open={isVotingOpen(clock.now)}
          signedIn={Boolean(user)}
          loginHref={`/login?next=${encodeURIComponent(`/apps/${entry.id}`)}`}
          preview={clock.preview ?? ""}
        />
      </div>
    </article>
  );
}
