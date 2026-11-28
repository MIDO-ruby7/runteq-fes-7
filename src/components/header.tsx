import Image from "next/image";
import Link from "next/link";
import { LoginLink, NavLinks } from "@/components/nav-links";
import { getCurrentUser } from "@/lib/auth";

export function HeaderFallback() {
  return (
    <header className="site-header">
      <Brand />
      <nav className="site-nav" aria-label="主要">
        <Link href="/apps" className="nav-link">
          一覧
        </Link>
        <Link href="/vote" className="nav-link">
          投票
        </Link>
        <Link href="/live" className="nav-link">
          LIVE
        </Link>
        <Link href="/apply" className="nav-link">
          応募
        </Link>
        <Link href="/me" className="nav-link">
          マイページ
        </Link>
      </nav>
    </header>
  );
}

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="site-header">
      <Brand />
      <NavLinks />
      {user ? (
        <div className="flex items-center gap-3">
          <span className="grid size-8 place-items-center overflow-hidden rounded-full bg-[#f4f4f4] text-xs font-medium">
            {user.avatarUrl ? (
              <Image src={user.avatarUrl} alt="" width={32} height={32} className="size-full object-cover" />
            ) : (
              user.name.slice(0, 1)
            )}
          </span>
          <span className="max-w-28 truncate text-sm">{user.name}</span>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="text-sm text-[#6b6560] underline-offset-4 hover:underline">
              ログアウト
            </button>
          </form>
        </div>
      ) : (
        <LoginLink />
      )}
    </header>
  );
}

function Brand() {
  return (
    <Link href="/" className="brand">
      <strong>第7回 RUNTEQ祭</strong>
    </Link>
  );
}
