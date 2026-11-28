"use client";

import { paperClass } from "@/components/paper-button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-4xl">うまく表示できませんでした</h1>
      <p className="mt-3">通信かデータの読み込みに失敗しました。もう一度試してください。</p>
      <button type="button" className={paperClass("red", "mt-6")} onClick={() => reset()}>
        もう一度みる
      </button>
    </div>
  );
}
