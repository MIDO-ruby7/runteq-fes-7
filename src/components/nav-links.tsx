"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { paperClass } from "@/components/paper-button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/apps", label: "一覧" },
  { href: "/vote", label: "投票" },
  { href: "/live", label: "LIVE" },
  { href: "/apply", label: "応募" },
  { href: "/me", label: "マイページ" },
];

export function NavLinks() {
  const pathname = usePathname();
  const items = links;
  return (
    <nav className="site-nav" aria-label="主要">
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

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bottom-nav" aria-label="モバイル">
      {links.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} className={active ? "on" : undefined} aria-current={active ? "page" : undefined}>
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
