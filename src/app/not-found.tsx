import { PaperLink } from "@/components/paper-button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-4xl">そのページはありません</h1>
      <p className="mt-3">作品が非公開になっているか、アドレスが違うかもしれません。</p>
      <PaperLink href="/apps" tone="red" className="mt-6">
        作品一覧へ
      </PaperLink>
    </div>
  );
}
