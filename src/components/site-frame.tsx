"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function SiteFrame({
  header,
  footer,
  adminHost,
  host,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  adminHost: string;
  host: string;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/";
  const currentHost = host.split(":")[0]?.toLowerCase() ?? "";
  const ops = pathname.startsWith("/ops") || (adminHost !== "" && currentHost === adminHost.toLowerCase());
  if (ops) return <div className="flex min-h-full flex-1 flex-col">{children}</div>;
  return (
    <>
      {header}
      <main id="main" className="flex-1">
        {children}
      </main>
      {footer}
    </>
  );
}
