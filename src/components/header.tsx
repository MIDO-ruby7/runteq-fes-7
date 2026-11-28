import Image from "next/image";
import Link from "next/link";
import { LoginLink, NavLinks } from "@/components/nav-links";
import { getCurrentUser } from "@/lib/auth";

export function HeaderFallback() {
  return (
    <header className="site-header">
      <Brand />
      <nav className="flex flex-wrap gap-1" aria-label="主要">
        <Link href="/apps" className="nav-link">
          作品一覧
        </Link>
        <Link href="/apply" className="nav-link">
          応募する
        </Link>
        <Link href="/vote" className="nav-link">
          投票する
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
      <NavLinks showAdmin={Boolean(user?.isAdmin)} />
      {user ? (
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center overflow-hidden rounded-full border-2 border-[#2a2118] bg-[#f0b429] text-sm font-bold">
            {user.avatarUrl ? (
              <Image src={user.avatarUrl} alt="" width={36} height={36} className="size-full object-cover" />
            ) : (
              user.name.slice(0, 1)
            )}
          </span>
          <span className="max-w-28 truncate text-sm font-bold">{user.name}</span>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="text-sm font-bold underline decoration-2 underline-offset-4">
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
      <span className="hanko" aria-hidden="true">
        祭
      </span>
      <span>
        <small>RUNTEQコミュニティ</small>
        <strong>第7回RUNTEQ祭</strong>
      </span>
    </Link>
  );
}
