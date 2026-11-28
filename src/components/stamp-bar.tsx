import Image from "next/image";
import { reactAction } from "@/app/festival-actions";
import { FESTIVAL_STAMPS, EMOJI_STAMPS } from "@/lib/stamps";
import type { StampCount } from "@/lib/types";

export function StampCounts({ stamps }: { stamps: StampCount[] }) {
  if (stamps.length === 0) return null;
  return (
    <ul className="stamp-counts">
      {stamps.map((stamp) => {
        const custom = FESTIVAL_STAMPS.find((item) => item.id === stamp.stamp);
        return (
          <li key={stamp.stamp}>
            {custom ? <Image src={custom.src} alt={custom.label} width={28} height={28} /> : <span>{stamp.stamp}</span>}
            <span>{stamp.count}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function StampPicker({
  targetType,
  targetId,
  groups,
  mine,
  signedIn,
}: {
  targetType: "entry" | "comment";
  targetId: string;
  groups: { stamp: string; names: string[] }[];
  mine: string[];
  signedIn: boolean;
}) {
  const stamps = [...EMOJI_STAMPS, ...FESTIVAL_STAMPS.map((stamp) => stamp.id)];
  return (
    <div className="stamp-picker">
      {stamps.map((stamp) => {
        const custom = FESTIVAL_STAMPS.find((item) => item.id === stamp);
        const group = groups.find((item) => item.stamp === stamp);
        const count = group?.names.length ?? 0;
        const label = custom?.label ?? stamp;
        return (
          <form key={stamp} action={reactAction} className="stamp-form">
            <input type="hidden" name="targetType" value={targetType} />
            <input type="hidden" name="targetId" value={targetId} />
            <input type="hidden" name="stamp" value={stamp} />
            <button type="submit" className={mine.includes(stamp) ? "stamp-button on" : "stamp-button"} disabled={!signedIn} aria-label={signedIn ? `${label} を付ける` : `ログインすると ${label} を付けられます`} title={group?.names.join("、") || `${label}。押すと付いたり外れたりします`}>
              {custom ? <Image src={custom.src} alt="" width={28} height={28} /> : <span aria-hidden="true">{stamp}</span>}
              <span className="stamp-label">{label}</span>
              {count > 0 ? <span className="stamp-n">{count}</span> : null}
              {group && group.names.length > 0 ? <span className="stamp-who">{group.names.join("、")}</span> : null}
            </button>
          </form>
        );
      })}
    </div>
  );
}
