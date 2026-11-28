import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperButton } from "@/components/paper-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isDevLoginEnabled, isGithubOAuthConfigured, safeNext } from "@/lib/config";
import { seedRoster } from "@/lib/db/seed-data";

export const metadata: Metadata = { title: "ログイン" };

const errors: Record<string, string> = {
  github_config: "GitHubのクライアントIDが設定されていません。",
  github: "GitHubでのログインに失敗しました。もう一度試してください。",
  state: "ログインの確認が合いませんでした。もう一度はじめから試してください。",
  dev: "開発用ログインに失敗しました。",
  "not-member": "このGitHubアカウントは、設定されたRUNTEQの組織・チームにも、運営の許可リストにも入っていません。",
  "no-rule": "ログインの許可先（GitHub組織、または許可リスト）がまだ設定されていません。",
};

export default function LoginPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="paper-sign">ログイン</h1>
      <p className="mt-4">
        1つのGitHubアカウントが、1人分です。RUNTEQのGitHub組織に入っているか、運営の許可リストに載っている人だけが入れます。
      </p>
      <Suspense fallback={<p className="mt-6">読み込んでいます…</p>}>
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : "/");
  const errorKey = typeof params.error === "string" ? params.error : "";
  const dev = isDevLoginEnabled();
  const github = isGithubOAuthConfigured();
  return (
    <div className="mt-6 space-y-6">
      {errors[errorKey] ? <p className="notice notice-bad p-4 font-bold">{errors[errorKey]}</p> : null}
      {github ? (
        <a
          href={`/api/auth/github?next=${encodeURIComponent(next)}`}
          className="inline-flex h-12 items-center bg-[#222222] px-6 text-sm font-medium text-white"
        >
          GitHubでログイン
        </a>
      ) : (
        <p className="notice p-4 text-sm">
          GitHubログインは、GITHUB_CLIENT_ID と GITHUB_CLIENT_SECRET を入れると有効になります。
        </p>
      )}
      {dev ? (
        <section className="space-y-3">
          <h2 className="font-display text-3xl">開発用ログイン</h2>
          <p className="text-sm">
            本番では出ません。見本の人を選ぶと、その人として応募や投票を試せます。運営の集計は「祭の運営」です。
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {seedRoster.map((person) => (
              <li key={person.login}>
                <form action="/api/auth/dev" method="post">
                  <input type="hidden" name="login" value={person.login} />
                  <input type="hidden" name="next" value={next} />
                  <button type="submit" className="name-tag w-full p-3">
                    <span className="block font-bold">{person.name}</span>
                    <span className="block text-xs text-[#5c6168]">
                      {person.login} ／ {person.hint}
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <form action="/api/auth/dev" method="post" className="notice space-y-3 p-4">
            <input type="hidden" name="next" value={next} />
            <div className="space-y-2">
              <Label htmlFor="login">別のGitHubユーザー名で試す</Label>
              <Input id="login" name="login" required pattern="[A-Za-z0-9-]{1,39}" className="h-11 rounded-sm border border-[#e6e6e6] bg-white shadow-none" placeholder="your-name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">表示名（任意）</Label>
              <Input id="name" name="name" className="h-11 rounded-sm border border-[#e6e6e6] bg-white shadow-none" placeholder="あなたの名前" />
            </div>
            <PaperButton type="submit" tone="yellow">
              この名前で入る
            </PaperButton>
          </form>
        </section>
      ) : null}
    </div>
  );
}
