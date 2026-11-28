import { Suspense } from "react";
import { savePeriodsAction } from "@/app/festival-actions";
import { AdminNav } from "@/components/admin-nav";
import { getCurrentUser } from "@/lib/auth";
import { toTokyoInput } from "@/lib/settings";
import { getAppNow } from "@/lib/time";

export default function PeriodsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">期間</h1>
      <AdminNav />
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return <p className="mt-6">運営だけが見られます。</p>;
  const clock = await getAppNow();
  const field = (name: string, value: string) => (
    <label className="grid gap-1 text-sm" key={name}>
      {name}
      <input name={name} type={name.endsWith("Url") ? "url" : "datetime-local"} defaultValue={value} className="h-11 rounded-sm border border-[#e6e6e6] px-2" />
    </label>
  );
  return (
    <form action={savePeriodsAction} className="mt-6 grid gap-3">
      <p className="text-sm">時刻は日本時間です。終了の時刻になったら、その期間は閉まります。</p>
      {field("applicationsStart", toTokyoInput(clock.calendar.applications.start))}
      {field("applicationsEnd", toTokyoInput(clock.calendar.applications.endExclusive))}
      {field("votingStart", toTokyoInput(clock.calendar.voting.start))}
      {field("votingEnd", toTokyoInput(clock.calendar.voting.endExclusive))}
      {field("eventStart", toTokyoInput(clock.calendar.event.start))}
      {field("eventEnd", toTokyoInput(clock.calendar.event.endExclusive))}
      {field("mattermostUrl", clock.links.mattermostUrl)}
      {field("contactUrl", clock.links.contactUrl)}
      <button type="submit" className="h-11 bg-[#b11b3d] text-white">
        保存
      </button>
    </form>
  );
}
