import Link from "next/link";
import { Shot } from "@/components/shot";
import type { PublicEntry } from "@/lib/types";

export function AppCard({ entry }: { entry: PublicEntry }) {
  return (
    <article className="polaroid">
      <span className="tape" aria-hidden="true" />
      <Shot src={entry.imageUrl} alt={`${entry.name}の画面`} />
      <h3 className="font-display mt-3 text-2xl leading-snug">
        <Link href={`/apps/${entry.id}`} className="underline decoration-[#ffc83d] decoration-4 underline-offset-4">
          {entry.name}
        </Link>
      </h3>
      <p className="mt-2 flex-1 text-sm leading-7">{entry.description}</p>
      <p className="mt-3 text-xs font-bold text-[#5c6168]">
        {entry.ownerName}
        {entry.entryType === "team" ? ` ／ チーム ${entry.teamMemberNames}` : " ／ 個人"}
        {entry.category ? ` ／ ${entry.category}` : ""}
      </p>
      <p className="text-xs">{entry.techStack}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
        <a href={entry.appUrl} className="underline decoration-2 underline-offset-4" target="_blank" rel="noreferrer">
          アプリを開く
        </a>
        {entry.repoUrl ? (
          <a href={entry.repoUrl} className="underline decoration-2 underline-offset-4" target="_blank" rel="noreferrer">
            GitHub
          </a>
        ) : null}
      </div>
    </article>
  );
}

export function CardsSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="polaroid h-72 animate-pulse bg-[#f4f1ec]" />
      ))}
    </div>
  );
}
