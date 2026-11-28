import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource/yusei-magic/japanese-400.css";
import "@fontsource/yusei-magic/latin-400.css";
import "@fontsource/zen-maru-gothic/japanese-400.css";
import "@fontsource/zen-maru-gothic/japanese-500.css";
import "@fontsource/zen-maru-gothic/japanese-700.css";
import "@fontsource/zen-maru-gothic/latin-400.css";
import "@fontsource/zen-maru-gothic/latin-700.css";
import { ColorBar } from "@/components/decor";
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
        <a href="#main" className="skip-link">
          本文へ
        </a>
        <ColorBar />
        <Suspense fallback={<HeaderFallback />}>
          <SiteHeader />
        </Suspense>
        <main id="main" className="flex-1">
          {children}
        </main>
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
      </body>
    </html>
  );
}
