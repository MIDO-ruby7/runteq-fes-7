import Link from "next/link";

const links = [
  ["/admin", "概況"],
  ["/admin/entries", "応募"],
  ["/admin/periods", "期間"],
  ["/admin/questions", "投票項目"],
  ["/admin/comments", "コメント"],
  ["/admin/videos", "紹介動画"],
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
