import { Countdown } from "@/components/countdown";
import { getMaxVotesPerUser } from "@/lib/config";
import { formatTokyo } from "@/lib/format";
import { countdownTarget, getPhase, phaseLabel, phaseMessage } from "@/lib/phase";
import { getAppNow } from "@/lib/time";

export async function PhaseBoard({ previewParam }: { previewParam?: string | string[] | null }) {
  const clock = await getAppNow(previewParam);
  const phase = getPhase(clock.now);
  const countdown = countdownTarget(phase);
  const votes = getMaxVotesPerUser();
  return (
    <section className="phase-ticket" aria-labelledby="phase-heading">
      <p className="text-sm font-bold tracking-[0.2em] text-[#e1063a]">NOW</p>
      <h2 id="phase-heading" className="font-display mt-1 text-4xl text-[#161616] sm:text-5xl">
        {phaseLabel[phase]}
      </h2>
      <p className="mt-3 max-w-2xl leading-8">{phaseMessage[phase]}</p>
      <div className="mt-5">
        <Countdown nowIso={clock.now.toISOString()} targetIso={countdown.target?.toISOString() ?? null} label={countdown.label} />
      </div>
      <p className="mt-4 text-sm text-[#5c6168]">
        表示上の時刻は {formatTokyo(clock.now)}（日本時間）。投票は1人{votes}票まで、1作品につき1票です。
      </p>
      {clock.preview ? (
        <p className="mt-3 rounded-full bg-[#ffc83d] px-3 py-2 text-sm font-bold text-[#161616]">
          開発用プレビュー中です。実際の日時は {formatTokyo(clock.realNow)} です。
        </p>
      ) : null}
    </section>
  );
}

export function ChalkSkeleton() {
  return <div className="phase-ticket h-56 animate-pulse" aria-hidden="true" />;
}
