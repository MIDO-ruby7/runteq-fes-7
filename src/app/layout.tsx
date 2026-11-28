import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { headers } from "next/headers";
import { SiteFrame } from "@/components/site-frame";
import "@fontsource/dela-gothic-one/japanese-400.css";
import "@fontsource/dela-gothic-one/latin-400.css";
import "@fontsource/rocknroll-one/japanese-400.css";
import "@fontsource/rocknroll-one/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/japanese-400.css";
import "@fontsource/zen-kaku-gothic-new/japanese-500.css";
import "@fontsource/zen-kaku-gothic-new/japanese-700.css";
import "@fontsource/zen-kaku-gothic-new/latin-400.css";
import "@fontsource/zen-kaku-gothic-new/latin-700.css";
import { SiteFooter } from "@/components/footer";
import { HeaderFallback, SiteHeader } from "@/components/header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "第7回RUNTEQ祭",
    template: "%s | 第7回RUNTEQ祭",
  },
  description: "在校生も卒業生も集まる、第7回RUNTEQ祭。アプリを出して、触って、投票する文化祭です。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full">
      <body className="festival-bg flex min-h-full flex-col">
        <Suspense fallback={<div className="flex min-h-full flex-1 flex-col">{children}</div>}>
          <Framed>{children}</Framed>
        </Suspense>
      </body>
    </html>
  );
}

async function Framed({ children }: { children: ReactNode }) {
  return (
    <SiteFrame
      adminHost={process.env.ADMIN_HOST ?? ""}
      host={(await headers()).get("host") ?? ""}
      header={
        <Suspense fallback={<HeaderFallback />}>
          <SiteHeader />
        </Suspense>
      }
      footer={
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
      }
    >
      {children}
    </SiteFrame>
  );
}
