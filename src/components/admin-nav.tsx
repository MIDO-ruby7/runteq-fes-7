import Link from "next/link";

const links = [
  ["/ops", "概況"],
  ["/ops/entries", "応募"],
  ["/ops/periods", "期間"],
  ["/ops/questions", "投票項目"],
  ["/ops/comments", "コメント"],
  ["/ops/videos", "紹介動画"],
];

export function AdminNav() {
  return (
    <nav className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="underline decoration-[#ffd23f] decoration-4 underline-offset-4">
          {label}
        </Link>
      ))}
    </nav>
  );
}
