# 第7回RUNTEQ祭

在校生も卒業生も集まる、第7回RUNTEQ祭の応募・投票アプリです。デプロイ済みの作品を1アカウントにつき1つ出し、審査の期間に触って投票します。

## できること

- GitHubアカウントでログインする。1アカウントが1人分。
- 応募する。アプリ名、短い説明、公開URL（必須）、GitHubリポジトリ（任意）、スクリーンショット（画像か画像URL）、技術スタック（自由記述）、個人かチームか、カテゴリ（任意）。
- AIの利用、チーム開発、過去のRUNTEQ祭・バトラン作品（入賞の有無を問わず、手を加えてあれば）の確認チェック。
- 応募期間中は、自分の作品を何度でも編集できる。
- 作品一覧。ログインなしで見られる。検索と、カテゴリ・個人/チームでの絞り込み。
- 投票。投票期間中だけ。1人あたりの上限（初期値は3票）まで、1作品につき1票。自分の作品と、GitHubユーザー名でチームに入っている作品には投票できない。期間中は取り消して入れ直せる。
- 票の数は公開しない。運営の許可リストに入った人だけが集計とCSVを見られる。不適切な作品は非公開にできる。
- 期間は日本時間。画面にいまの期間と残り時間を出す。期間外のフォームは押せない。

素材の出どころは [CREDITS.md](CREDITS.md) です。本文は Zen Kaku Gothic New、ヒーローの題字は Dela Gothic One、各ページの見出しは RocknRoll One（いずれも OFL）。提灯と挿絵は、条件に合う無料イラストが見つからなかったため生成したフラットな画像です。

## 運営画面

公開サイトのヘッダーには運営リンクを出しません。ログインした運営だけ、フッターの「運営画面」から入れます。画面のパスは `/ops` です。middleware が `/ops` と `/api/admin` を見て、運営のセッションがなければログインへ戻すか 403 にします。

別ドメインにするときは、同じデプロイに `ADMIN_HOST=admin.example.com` を置きます。そのホストへの `/` は `/ops` に書き換えられます。セッションクッキーを親ドメインで共有する必要があるので、本番では `Cookie` の `Domain=.example.com` をセッション設定に足してください。DNS は公開サイトと同じオリジンに向けます。管理画面だけ別プロジェクトにする場合は、このアプリを `ADMIN_HOST` 付きでもう一つデプロイし、データベースの `DATABASE_URL` を共有します。

## 紹介動画と作者クリップ

応募が保存されると、紹介動画のジョブが `video_jobs` に積まれ、同じプロセスが ffmpeg で短い MP4 を作ります。レンダラは `INTRO_RENDERER=ffmpeg`（既定）か `storyboard` です。差し替え口は `src/lib/video/render.ts` の `IntroRenderer` で、Remotion などに渡せます。

作者クリップは MP4 / WebM / GIF、20MB、30秒までです。ファイルは `data/media` に置きます。

本番では次が要ります。

- 動画の置き場。ローカルディスクの代わりに Vercel Blob か S3。`src/lib/video/storage.ts` をその実装に差し替えます。
- ジョブを回すワーカー。サーバレスではリクエストの途中で ffmpeg を走らせず、キュー（データベースの `queued`）を別プロセスが拾います。
- ffmpeg と、日本語の入ったフォント。スクリーンショットの自動取得は、ヘッドレスブラウザがある環境だけで足せます。このリポジトリの既定レンダラは、応募文とサムネイル情報からカードを作ります。

## 技術

- Next.js（App Router） / React / TypeScript
- Tailwind CSS と shadcn/ui
- 認証は GitHub OAuth と、暗号化クッキー（iron-session）
- データベースは libSQL。ローカルは SQLite ファイル、本番は [Turso](https://turso.tech/) を想定
- ORM は Drizzle
- テストは Vitest

Vercel のサーバーレス関数から、同じドライバでファイルSQLiteと Turso の両方に繋がります。Postgres を別に用意しなくて済みます。

## ローカルで動かす

Node.js 22 以降。

```bash
npm install
npm run dev
```

ブラウザで <http://127.0.0.1:43123> を開きます。

環境変数がなくても開発サーバーは起動します。データベースは `data/festival.db` に作られ、中身が空なら見本の作品と票が入ります。GitHub OAuth を設定していないあいだは、ログイン画面の「開発用ログイン」から見本の人として入れます。運営の集計は「祭の運営」（`festival-admin`）です。

見本データを入れ直すとき:

```bash
npm run db:reset
```

すでにデータがあるデータベースへ、空のときだけ足すとき:

```bash
npm run db:seed
```

テスト:

```bash
npm test
```

## 環境変数

例は `.env.example` です。ローカルで上書きするときは `.env.local` を作ってください。

| 名前 | 説明 |
| --- | --- |
| `SESSION_PASSWORD` | ログインクッキーの暗号鍵。32文字以上。本番では必須。 |
| `APP_URL` | このアプリのURL。末尾のスラッシュは不要。 |
| `GITHUB_CLIENT_ID` | GitHub OAuth App の Client ID。 |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App の Client Secret。 |
| `DATABASE_URL` | ローカルは `file:data/festival.db`。Turso は `libsql://....turso.io`。 |
| `DATABASE_AUTH_TOKEN` | Turso のトークン。ローカルのファイルでは空でよい。 |
| `ADMIN_GITHUB_LOGINS` | 運営にする GitHub ユーザー名。カンマ区切り。大文字小文字は区別しない。 |
| `MAX_VOTES_PER_USER` | 1人の投票上限。未設定なら 3。1から20の整数。 |
| `ENABLE_DEV_LOGIN` | `true` で開発用ログインを許可。本番では設定しない。 |
| `ENABLE_PHASE_PREVIEW` | `true` で期間のプレビューを許可。本番では設定しない。 |
| `SEED_ON_EMPTY` | `true` のとき、空のデータベースに見本データを入れる。 |
| `ALLOW_DB_RESET` | 本番で `npm run db:reset` するときだけ `true`。 |

開発中で変数を省略したときの決まり:

- `SESSION_PASSWORD` は開発用の固定値になる。本番で短い、または空だと起動時に失敗する。
- GitHub の ID が空なら、開発用ログインが有効。
- 期間プレビューが有効。フッターの「開発用」から、応募期間や投票期間として画面と受付を試せる。
- 運営は `festival-admin`。
- 空のデータベースには見本データを入れる。

本番ではこの省略は起きません。運営リストが空なら、誰も集計を見られません。

### GitHub OAuth App

GitHub の Settings → Developer settings → OAuth Apps で作ります。

- Homepage URL: `APP_URL` と同じ
- Authorization callback URL: `APP_URL` のうしろに `/api/auth/callback`

例: `http://127.0.0.1:43123/api/auth/callback`

権限はユーザーの公開プロフィール（`read:user`）だけです。

## 期間

すべて日本時間（Asia/Tokyo）です。終わりの時刻はその分まで含みます。

| 期間 | 開始 | 終わり |
| --- | --- | --- |
| 応募 | 2026-12-01 00:00 | 2026-12-29 23:59 |
| 審査・投票 | 2026-12-30 00:00 | 2027-01-07 23:59 |
| 当日 | 2027-01-09 15:00 | 2027-01-09 16:00 |

実装では、応募と投票の終わりを「次の 00:00 の直前まで」として扱います。当日の 16:00 になったら終了です。

応募期間の外では出品も編集もできません。投票期間の外では投票も取り消しできません。画面のカウントダウンは、次の区切りまでの時間です。

## 投票ルール

`src/lib/vote-rules.ts` にまとめてあり、データベースへ書く前に同じ関数を通します。

- 投票期間のあいだだけ。
- 1つの作品に、同じ人は1票。
- 1人の合計は `MAX_VOTES_PER_USER`（既定 3）まで。
- 応募した本人は、自分の作品に投票できない。
- チーム欄に書いた GitHub ユーザー名（`@` の有無と大文字小文字は無視）の人も、その作品に投票できない。書いていない人は、アプリ側では見分けられない。
- 非公開の作品には投票できない。
- 期間中は自分の票を取り消して、別の作品に入れ直せる。
- 票の数は作品一覧にも投票画面にも出さない。運営ページとCSVだけ。

## 見本データ

開発用の人物と作品です。実在の応募ではありません。

ログイン名の例: `tanaka-yui`（朝ごはん当番の代表）、`sato-ren`（そのチーム）、`suzuki-mio`、`festival-admin`（運営）。一覧はログイン画面に出ます。

見本の票は、審査・投票の期間の中の日時で入っています。ルール（自分の作品に入れない、上限3、チームも入れない）を満たす組み合わせです。テストがそれを確認します。

トップの「これまでの祭」は `src/data/past-apps.ts` です。前回の公開リポジトリに作品一覧がなかったので、差し替え用の空欄になっています。

## テスト

```bash
npm test
```

見ているもの:

- 応募・投票・当日の境界（日本時間の開始ちょうど、最終分、次の瞬間）
- 自分の作品への投票を拒否する
- GitHubユーザー名が一致するチームメンバーを拒否する
- 1作品1票、人数の上限、上限の数字
- 期間外は投票できない
- データベースに書いた票も同じルールで拒否・取り消しできる
- 見本データの票が、その日時に実際に入れられた組み合わせである

## Vercel に出す

1. [Turso](https://turso.tech/) でデータベースを作る。

   ```bash
   turso db create runteq-fes
   turso db show runteq-fes --url
   turso db tokens create runteq-fes
   ```

2. Vercel にこのリポジトリをインポートする。Framework は Next.js。
3. Environment Variables に、少なくとも次を入れる。

   - `SESSION_PASSWORD`（32文字以上のランダムな文字列）
   - `APP_URL`（`https://あなたのドメイン`）
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `DATABASE_URL`（`libsql://...`）
   - `DATABASE_AUTH_TOKEN`
   - `ADMIN_GITHUB_LOGINS`（運営の GitHub ユーザー名）

4. GitHub OAuth App のコールバックURLを、本番の `https://あなたのドメイン/api/auth/callback` にする。ローカルと本番でアプリを分けると楽です。
5. デプロイする。
6. 見本データも本番に入れるときだけ、手元から一度実行する。

   ```bash
   DATABASE_URL='libsql://....turso.io' DATABASE_AUTH_TOKEN='...' npm run db:seed
   ```

   空のときだけ入ります。入れ直すときは `ALLOW_DB_RESET=true npm run db:reset`。本番の応募が消えるので、見本を捨てたいとき以外は使わないでください。

`ENABLE_DEV_LOGIN` と `ENABLE_PHASE_PREVIEW` は本番の環境変数に入れないでください。開発用ログインは、知っているユーザー名で誰にでもなりすませます。期間プレビューは、応募や投票の受付時刻をずらします。

画像は、URLで指すか、縮小したJPEGをデータベースにしまいます。別の画像ストレージは要りません。大きな原寸のファイルは向きません。

## ディレクトリ

- `src/lib/phase.ts` 期間
- `src/lib/vote-rules.ts` 投票の判定
- `src/lib/config.ts` 票数、運営、開発用スイッチ
- `src/lib/db` スキーマ、見本データ、読み書き
- `src/app` 画面と、ログイン・CSVのルート
