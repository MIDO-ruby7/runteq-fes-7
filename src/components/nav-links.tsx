"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { paperClass } from "@/components/paper-button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/apps", label: "作品一覧" },
  { href: "/apply", label: "応募する" },
  { href: "/vote", label: "投票する" },
];

export function NavLinks({ showAdmin }: { showAdmin: boolean }) {
  const pathname = usePathname();
  const items = showAdmin ? [...links, { href: "/admin", label: "運営" }] : links;
  return (
    <nav className="flex flex-wrap gap-1" aria-label="主要">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn("nav-link", active && "nav-link-active")}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LoginLink() {
  const pathname = usePathname();
  const next = pathname === "/login" ? "/" : pathname;
  return (
    <Link href={`/login?next=${encodeURIComponent(next)}`} className={paperClass("red", "h-10 px-3 text-sm")}>
      ログイン
    </Link>
  );
}
