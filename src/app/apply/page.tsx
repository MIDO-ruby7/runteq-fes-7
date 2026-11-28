import type { Metadata } from "next";
import { Suspense } from "react";
import { SpotArt } from "@/components/decor";
import { EntryForm } from "@/components/entry-form";
import { PaperLink } from "@/components/paper-button";
import { ChalkSkeleton, PhaseBoard } from "@/components/phase-board";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { findOwnedEntry, toDraft } from "@/lib/db/queries";
import { canEditEntry, getPhase } from "@/lib/phase";
import type { EntryDraft } from "@/lib/types";
import { getAppNow } from "@/lib/time";

export const metadata: Metadata = { title: "応募" };

const emptyDraft: EntryDraft = {
  name: "",
  description: "",
  appUrl: "",
  repoUrl: "",
  imageUrl: "",
  techStack: "",
  entryType: "individual",
  teamMemberNames: "",
  teamGithubLogins: "",
  category: "",
  displayName: "",
  cohort: "",
  xUrl: "",
  timesUrl: "",
  showTimes: "no",
  teamName: "",
  memberLine: "",
  repName: "",
  memberTimes: "",
  repoPublic: false,
  repoNone: false,
  highlights: "",
  organizerNote: "",
};

export default function ApplyPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <div className="page-intro">
        <div>
          <h1 className="paper-sign">応募する</h1>
          <p className="mt-4">
            1つのアカウントにつき1作品です。応募期間中は、同じフォームから直せます。
          </p>
        </div>
        <SpotArt src="/illust/spot-yatai.png" />
      </div>
      <div className="mt-6">
        <Suspense fallback={<ChalkSkeleton />}>
          <ApplyContent searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function ApplyContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const clock = await getAppNow(params.preview);
  const user = await getCurrentUser();
  return (
    <div className="space-y-6">
      <PhaseBoard previewParam={params.preview} />
      {!user ? (
        <div className="notice p-5">
          <p className="font-bold">応募するには、GitHubアカウントでログインしてください。</p>
          <PaperLink href="/login?next=/apply" tone="red" className="mt-4">
            ログインしてはじめる
          </PaperLink>
        </div>
      ) : (
        <SignedInForm
          userId={user.id}
          open={canEditEntry(clock.now, clock.calendar)}
          mattermostUrl={clock.links.mattermostUrl}
          contactUrl={clock.links.contactUrl}
          phase={getPhase(clock.now)}
          preview={clock.preview ?? ""}
        />
      )}
    </div>
  );
}

async function SignedInForm({
  userId,
  open,
  phase,
  preview,
  mattermostUrl,
  contactUrl,
}: {
  userId: string;
  open: boolean;
  phase: string;
  preview: string;
  mattermostUrl: string;
  contactUrl: string;
}) {
  const database = await db();
  const owned = await findOwnedEntry(database, userId);
  const closedMessage = open
    ? null
    : phase === "before"
      ? "応募は 2026年12月1日 0:00（日本時間）からはじまります。それまではフォームを押せません。"
      : "応募期間は終わりました。内容の変更はできません。";
  return (
    <div className="bg-white p-4 sm:p-8">
      {owned?.hidden ? (
        <p className="notice notice-warn mb-4 p-3 text-sm font-bold">
          運営がこの作品を非公開にしています。一覧と投票には出ていません。
        </p>
      ) : null}
      <h2 className="font-display text-3xl">{owned ? "応募内容を編集" : "新しい応募"}</h2>
      <div className="mt-4">
        <EntryForm
          initial={owned ? toDraft(owned) : emptyDraft}
          hasImage={Boolean(owned?.imageUrl)}
          canEdit={open}
          closedMessage={closedMessage}
          preview={preview}
          mattermostUrl={mattermostUrl}
          contactUrl={contactUrl}
        />
      </div>
    </div>
  );
}
