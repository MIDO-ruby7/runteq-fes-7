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

公開サイトのヘッダーには運営リンクを出しません。ログインした運営だけ `/ops` を開けます。API が運営のセッションを見て、なければ 403 にします。

別ドメインにするときは、同じデプロイに `ADMIN_HOST=admin.example.com` を置きます。そのホストへの `/` は `/ops` に書き換えられます。セッションクッキーを親ドメインで共有する必要があるので、本番では `Cookie` の `Domain=.example.com` をセッション設定に足してください。DNS は公開サイトと同じオリジンに向けます。管理画面だけ別プロジェクトにする場合は、このアプリを `ADMIN_HOST` 付きでもう一つデプロイし、データベースの `DATABASE_URL` を共有します。

## 紹介動画と作者クリップ

応募が保存されると、紹介動画のジョブが `video_jobs` に積まれます。台本は応募フォームと、公開リポジトリの README・直下のファイル名から作ります（30〜60秒、コードは実行しません）。非公開リポジトリは読まず、フォームだけを使います。`LLM_API_URL` と `LLM_API_KEY` を置くと、その台本を LLM に渡せます。未設定のときはテンプレートの台本です。

ナレーションは VOICEVOX のずんだもんです。`VOICEVOX_URL` が空、またはエンジンに届かないときは、ジョブを `needs_voice` にして止めます。無音の動画は完成にしません。ずんだもんの立ち絵は使いません。終わりのカードと説明に `VOICEVOX:ずんだもん` を入れます。運営が `/ops` で承認するまで、作品ページには出しません。

ローカルの映像は ffmpeg のカードで、ファイルは `data/media` です。本番は R2 と、Queues の先の Containers です。手順は [DEPLOY.md](DEPLOY.md)。

## 技術

- Hono（API、Cloudflare Workers） / Vite + React（画面） / TypeScript
- Tailwind CSS と shadcn/ui
- 認証は GitHub OAuth と、Web Crypto の HMAC クッキー
- データベースはローカルが SQLite（libSQL）。本番は Neon Postgres。手順は [DEPLOY.md](DEPLOY.md)
- ORM は Drizzle
- テストは Vitest

## ローカルで動かす

Node.js 22 以降。

```bash
npm install
npm run dev
npm run dev:web
```

API は <http://127.0.0.1:43124>、画面は <http://127.0.0.1:43123> です。画面の `/api` は API にプロキシします。

本番の置き場所は [DEPLOY.md](DEPLOY.md)。Cloudflare Workers、Neon、R2、Queues です。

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
| `DATABASE_URL` | ローカルは `file:data/festival.db`。本番は Neon の Postgres URL。 |
| `ALLOWED_GITHUB_ORG` | GitHubログインを許す組織。本番でこれも許可リストも空だとログインできません。 |
| `ALLOWED_GITHUB_TEAM` | 組織の中のチームまで絞るとき。空なら組織のメンバー全体。 |
| `ALLOWED_GITHUB_IDS` | 組織の外から入れる GitHub の数値ID。カンマ区切り。 |
| `GITHUB_TOKEN` | 公開リポジトリを読むアプリ用トークン。OAuth のトークンは保存しません。 |
| `LLM_API_URL` / `LLM_API_KEY` | 紹介動画の台本を書く LLM。空ならテンプレート。 |
| `VOICEVOX_URL` | ずんだもんの音声エンジン。空や不通のときは `needs_voice`。無音では完成にしません。 |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | 画像と動画の R2。空なら `data/media`。 |
| `COOKIE_DOMAIN` | 運営サブドメインとセッションを共有するとき（例: `.example.com`）。 |
| `ADMIN_HOST` | 運営用ホスト。そのホストの `/` は運営画面です。 |
| `API_PORT` | API のポート。既定は 43124。 |
| `ADMIN_GITHUB_LOGINS` | 運営にする GitHub ユーザー名。カンマ区切り。大文字小文字は区別しない。 |
| `MAX_VOTES_PER_USER` | 1人の投票上限。未設定なら 3。1から20の整数。 |
| `DEV_LOGIN` | `1` のときだけ開発用ログイン。本番では無効。`wrangler.jsonc` には置かない。 |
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

権限は `read:user` と、組織の在籍を見る `read:org` です。アクセストークンは在籍確認のあいだだけ使い、保存しません。

## 期間

すべて日本時間（Asia/Tokyo）です。終わりの時刻はその分まで含みます。

| 期間 | 開始 | 終わり |
| --- | --- | --- |
| 応募 | 2026-12-01 00:00 | 2026-12-26 23:59 |
| 投票 | 2026-12-27 00:00 | 2027-01-06 23:59 |
| 当日 | 2027-01-09 15:00 | 2027-01-09 16:00 |

実装では、応募と投票の終わりを「次の 00:00 の直前まで」として扱います。当日の 16:00 になったら終了です。トップと作品一覧の日程はこのカレンダーから作ります。

祭の紹介動画はリポジトリに入っていません。運営画面 `/ops` で URL か R2 のキーを保存すると、トップと作品一覧（応募がまだないとき）に出ます。未設定のときは `public/illust/explainer-poster.webp` をポスターとして見せます。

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

本番の出し方は [DEPLOY.md](DEPLOY.md) です。Cloudflare Workers、Neon、R2、Queues です。`wrangler deploy` はこのリポジトリの手順には入れていません。

`ENABLE_DEV_LOGIN` と `ENABLE_PHASE_PREVIEW` は本番の環境変数に入れないでください。開発用ログインは、知っているユーザー名で誰にでもなりすませます。期間プレビューは、応募や投票の受付時刻をずらします。

画像は1作品8枚までです。JPEG / PNG / WebP / GIF、1枚5MBまで。ローカルは `data/media`、本番は R2 です。

## ディレクトリ

- `api/` Hono の API と Worker 入口
- `web/` Vite の React 画面
- `src/lib/phase.ts` 期間
- `src/lib/vote-rules.ts` 投票の判定
- `src/lib/config.ts` 票数、運営、開発用スイッチ
- `src/lib/db` スキーマ、見本データ、読み書き
- `src/lib/video` 紹介動画の台本と ffmpeg
- `deploy/neon.sql` Neon 用の表定義
