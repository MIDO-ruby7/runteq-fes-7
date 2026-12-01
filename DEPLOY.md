# デプロイ（Cloudflare）

本番は Cloudflare にまとめます。この手順ではデプロイコマンドは打ちません。

## 構成

- 画面: Vite でビルドした React SPA。Workers Static Assets（`web-dist`）から配る。
- API: Hono。同じ Worker の `/api/*`。`nodejs_compat` を付ける。セッションは Web Crypto の HMAC で、Node 専用の API には依存しない。
- データベース: Neon Postgres。Worker は `@neondatabase/serverless` の Pool でつなぐ。ローカルとテストは同じ SQL を PGlite で実行する。
- 画像と動画: Cloudflare R2。`R2_*` が揃うと `objectStore()` が R2 を使う。
- 紹介動画: Cloudflare Queues にジョブを積み、Cloudflare Containers で ffmpeg と VOICEVOX を動かす。
- 公開ドメイン: `https://runteq-fes.kanzen-ni-rikaishita.com`。ゾーン `kanzen-ni-rikaishita.com` は同じ Cloudflare アカウント。Worker のカスタムドメインにする。
- 運営画面は同じドメインの `/ops`。別ホストには分けない。
- GitHub のコールバックは `https://runteq-fes.kanzen-ni-rikaishita.com/api/auth/callback`。
- ログインできる組織は `runteq`。運営の GitHub 数値 ID は `111557292` と `94298144`。

D1 は SQLite 互換で安く、今のローカルスキーマに近い。ただし紹介動画のワーカーや複数箇所からの接続、バックアップは Neon の方が楽なので、応募と投票の本体は Neon を推奨する。D1 は読み取りの多い公開一覧だけに分けるなら検討できる。

## 1. データベース

Neon にプロジェクトを作り、接続文字列を控える。ローカルの表定義に対応する SQL は `deploy/neon.sql`。Neon の SQL エディタで流す。

Hyperdrive を使う場合は、Neon をオリジンにして Worker に Hyperdrive バインディングを足し、`DATABASE_URL` の代わりにその接続文字列を渡す。

## 2. R2

バケット `runteq-fes-media` を作り、API トークンにオブジェクトの読み書きを付ける。

```
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET=runteq-fes-media
```

Wrangler の `r2_buckets` は Worker の `MEDIA` バインディング用。Node 側の `objectStore()` は同じバケットへ S3 API（SigV4、リージョン `auto`）で読み書きする。運営が追加したスタンプ画像もこのバケットの `stamps/` に置く。バインディングは増やさない。ffmpeg の書き出しそのものは、いまはローカルの `data/media` に置く。開発中のスタンプも `data/media/stamps` です。

## 3. 画面と API

```bash
npm install
npm run build:web
npm run cf:dev
```

`cf:dev` は `wrangler dev`。SQLite ファイルは Worker からは使えないので、Neon の `DATABASE_URL` を `.dev.vars` に置く。ファイル DB で画面を触るときは `npm run dev`（Node の Hono と Vite）。

## 4. 紹介動画

`wrangler queues create runteq-fes-video`。

画像は Worker の R2 バインディング `MEDIA`（バケット `runteq-fes-media`）に置きます。S3 のアクセスキーは使いません。紹介動画のジョブはキュー `runteq-fes-video` に入ります。レンダー用コンテナはまだ接続していないので、コンシューマはジョブを `queued` のままにし、「コンテナはまだ接続されていません」と残します。アップロードとサイトのほかの機能は止まりません。VOICEVOX は Workers では動きません。

費用の比較は [COSTS.md](COSTS.md)。50〜200本なら、常時起動より都度起動の方が安いです。

## 5. 渡してもらうもの

公開してよい値は `wrangler.jsonc` に入っています。秘密はリポジトリに置きません。実行する人が環境変数で渡します。

```bash
export CLOUDFLARE_API_TOKEN='（CloudflareのAPIトークン）'
export NEON_DATABASE_URL='（Neonの接続文字列）'
export GITHUB_CLIENT_SECRET='（OAuthのclient secret）'
export SESSION_PASSWORD='（32文字以上）'
bash deploy/deploy.sh
```

`deploy.sh` は値を表示せず、`deploy/neon.sql` を Neon に適用し、`runteq-fes-media` と `runteq-fes-video` がなければ作り、`wrangler secret put` で `DATABASE_URL`、`GITHUB_CLIENT_SECRET`、`SESSION_PASSWORD` を入れます。そのあと `wrangler deploy` です。`npm ci` は devDependencies を含め、ビルドが終わってから `NODE_ENV=production` にします。この作業では実行していません。

公開設定は次のとおりです。

- `APP_URL` は `https://runteq-fes.kanzen-ni-rikaishita.com`
- `GITHUB_CLIENT_ID` は `Ov23li6c2YYax3Qb5ZPD`
- `ALLOWED_GITHUB_ORG` は `runteq`
- `ADMIN_GITHUB_IDS` は `111557292,94298144`

## 5a. 環境変数

`.env.example` を見る。本番で必須なのは `SESSION_PASSWORD`（32文字以上）、`APP_URL`、`DATABASE_URL`（Neon）、`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`、`ALLOWED_GITHUB_ORG`、`ADMIN_GITHUB_LOGINS`、`COOKIE_DOMAIN=.example.com`（サブドメインでセッションを共有するとき）。

GitHub のコールバックは `https://runteq-fes.kanzen-ni-rikaishita.com/api/auth/callback`。

## 6. 実行は手元で

デプロイは `bash deploy/deploy.sh` だけです。秘密は上の4つの環境変数です。
