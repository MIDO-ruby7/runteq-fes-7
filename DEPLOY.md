# デプロイ（Cloudflare）

本番は Cloudflare にまとめます。この手順ではデプロイコマンドは打ちません。

## 構成

- 画面: Vite でビルドした React SPA。Workers Static Assets（`web-dist`）から配る。
- API: Hono。同じ Worker の `/api/*`。`nodejs_compat` を付ける。セッションは Web Crypto の HMAC で、Node 専用の API には依存しない。
- データベース: Neon Postgres。Worker からは [Neon serverless driver](https://neon.tech/docs/serverless/serverless-driver) か、Cloudflare Hyperdrive 経由でつなぐ。ローカルとテストは SQLite（libSQL）のまま。
- 画像と動画: Cloudflare R2。`R2_*` が揃うと `objectStore()` が R2 を使う。
- 紹介動画: Cloudflare Queues にジョブを積み、Cloudflare Containers で ffmpeg と VOICEVOX を動かす。
- 運営: `admin.fes.example.com` を同じ Worker のカスタムドメインにする。`ADMIN_HOST` をそのホストにする。
- DNS: Cloudflare。`fes` と `admin.fes` を Worker に向ける。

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

Containers で ffmpeg と VOICEVOX を同じイメージに入れる。キューのコンシューマがそのコンテナを起こし、ジョブの台本を読んで MP4 を R2 に書く。ずんだもんの立ち絵は入れない。映像の最後と説明に `VOICEVOX:ずんだもん` を入れる。`VOICEVOX_URL` はそのエンジン、`LLM_API_URL` と `LLM_API_KEY` は台本用。

Containers が重すぎる、または VOICEVOX のイメージを置けないときは、キューだけ Cloudflare に残し、コンシューマを Fly.io か Railway の小さい常駐プロセスにする。そのプロセスも同じ `video_jobs` と R2 を見る。公開前の承認は運営画面のまま。

## 5. 環境変数

`.env.example` を見る。本番で必須なのは `SESSION_PASSWORD`（32文字以上）、`APP_URL`、`DATABASE_URL`（Neon）、`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`、`ALLOWED_GITHUB_ORG`、`ADMIN_GITHUB_LOGINS`、`COOKIE_DOMAIN=.example.com`（サブドメインでセッションを共有するとき）。

GitHub のコールバックは `https://fes.example.com/api/auth/callback`。

## 6. まだデプロイしない

`wrangler deploy` は打たない。設定とローカルビルドの確認まで。
