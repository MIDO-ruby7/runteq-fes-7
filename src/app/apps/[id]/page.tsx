import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IntroPlayer } from "@/components/media-bits";
import { paperClass, PaperLink } from "@/components/paper-button";
import { StampPicker } from "@/components/stamp-bar";
import { VoteBox } from "@/components/vote-box";
import { commentAction } from "@/app/festival-actions";
import { getCurrentUser } from "@/lib/auth";
import { listComments, latestPlayableIntro, reactionGroups } from "@/lib/db/community";
import { renderLightMarkdown } from "@/lib/markdown";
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
  if ((entry.hidden || !entry.verified) && !canSeeHidden) notFound();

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
            {canEditEntry(clock.now, clock.calendar) ? "内容を編集" : "応募内容を見る"}
          </PaperLink>
        ) : null}
      </div>
      <EntrySocial entryId={entry.id} userId={user?.id ?? null} signedIn={Boolean(user)} highlights={entry.highlights} clipPath={entry.clipPath} clipMime={entry.clipMime} displayName={entry.displayName} xUrl={entry.xUrl} publicTimes={entry.publicTimes} />
      <div className="mt-6">
        <PaperLink href={`/apps/random?from=${entry.id}`} tone="green">
          次の作品へ
        </PaperLink>
      </div>
      <div className="mt-6" id="vote">
        <VoteBox
          entryId={entry.id}
          voted={voted}
          block={block}
          remaining={Math.max(maxVotes - used, 0)}
          maxVotes={maxVotes}
          open={isVotingOpen(clock.now, clock.calendar)}
          signedIn={Boolean(user)}
          loginHref={`/login?next=${encodeURIComponent(`/apps/${entry.id}`)}`}
          preview={clock.preview ?? ""}
        />
      </div>
    </article>
  );
}

async function EntrySocial({
  entryId,
  userId,
  signedIn,
  highlights,
  clipPath,
  clipMime,
  displayName,
  xUrl,
  publicTimes,
}: {
  entryId: string;
  userId: string | null;
  signedIn: boolean;
  highlights: string;
  clipPath: string | null;
  clipMime: string | null;
  displayName: string;
  xUrl: string | null;
  publicTimes: string | null;
}) {
  const database = await db();
  const intro = await latestPlayableIntro(database, entryId);
  const thread = await listComments(database, entryId, false);
  const entryReactions = await reactionGroups(database, "entry", [entryId]);
  const commentReactions = await reactionGroups(
    database,
    "comment",
    thread.map((comment) => comment.id),
  );
  const group = (rows: typeof entryReactions, id: string) => {
    const map = new Map<string, string[]>();
    for (const row of rows.filter((item) => item.targetId === id)) {
      map.set(row.stamp, [...(map.get(row.stamp) ?? []), row.name]);
    }
    return [...map.entries()].map(([stamp, names]) => ({ stamp, names }));
  };
  return (
    <section className="mt-8 space-y-6">
      {displayName || xUrl || publicTimes ? (
        <p className="text-sm leading-7">
          {displayName ? <span>{displayName}</span> : null}
          {xUrl ? (
            <>
              {" "}
              <a href={xUrl}>X</a>
            </>
          ) : null}
          {publicTimes ? <span className="block whitespace-pre-wrap">{publicTimes}</span> : null}
        </p>
      ) : null}
      {highlights ? <div className="highlights" dangerouslySetInnerHTML={{ __html: renderLightMarkdown(highlights) }} /> : null}
      {intro?.outputPath ? <IntroPlayer src={`/api/media/${intro.outputPath}`} /> : null}
      {clipPath ? (
        clipMime === "image/gif" ? (
          // gif creator clip
          <img src={`/api/media/${clipPath}`} alt="作者クリップ" className="detail-video" />
        ) : (
          <video className="detail-video" src={`/api/media/${clipPath}`} controls playsInline />
        )
      ) : null}
      <div>
        <h2 className="font-display text-2xl">スタンプ</h2>
        <StampPicker targetType="entry" targetId={entryId} groups={group(entryReactions, entryId)} mine={userId ? entryReactions.filter((row) => row.userId === userId && row.targetId === entryId).map((row) => row.stamp) : []} signedIn={signedIn} />
      </div>
      <div>
        <h2 id="comments" className="font-display text-2xl">コメント</h2>
        <ul className="mt-3 space-y-4">
          {thread.map((comment) => (
            <li key={comment.id} className="border-t border-[#e6e6e6] pt-3">
              <p className="text-sm font-bold">{comment.author}</p>
              <p className="mt-1 whitespace-pre-wrap">{comment.body}</p>
              <StampPicker targetType="comment" targetId={comment.id} groups={group(commentReactions, comment.id)} mine={userId ? commentReactions.filter((row) => row.userId === userId && row.targetId === comment.id).map((row) => row.stamp) : []} signedIn={signedIn} />
            </li>
          ))}
        </ul>
        {signedIn ? (
          <form action={commentAction} className="mt-4 grid gap-2">
            <input type="hidden" name="entryId" value={entryId} />
            <textarea name="body" className="min-h-24 rounded-sm border border-[#e6e6e6] p-2" placeholder="作品へのコメント" />
            <button type="submit" className={paperClass("red")}>
              コメントする
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm">コメントするにはログインしてください。</p>
        )}
      </div>
    </section>
  );
}
