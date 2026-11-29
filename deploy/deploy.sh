#!/usr/bin/env bash
# Production deploy. Run this on your machine. It does not print secret values.
set -euo pipefail
cd "$(dirname "$0")/.."

required=(
  CLOUDFLARE_API_TOKEN
  NEON_DATABASE_URL
  GITHUB_CLIENT_SECRET
  SESSION_PASSWORD
)
missing=0
for name in "${required[@]}"; do
  if [[ -z "${!name:-}" ]]; then
    echo "足りません: ${name}" >&2
    missing=1
  fi
done
if [[ -n "${SESSION_PASSWORD:-}" && ${#SESSION_PASSWORD} -lt 32 ]]; then
  echo "SESSION_PASSWORD は32文字以上にしてください。" >&2
  missing=1
fi
if [[ "${missing}" -ne 0 ]]; then
  echo "秘密の値は表示しません。環境変数を置いてから、もう一度実行してください。" >&2
  exit 1
fi

put_secret() {
  local name="$1"
  local value="$2"
  printf '%s' "$value" | npx wrangler secret put "$name" >/dev/null
  echo "secret を設定しました: ${name}"
}

unset DEV_LOGIN VITE_DEV_LOGIN ENABLE_DEV_LOGIN SEED_ON_EMPTY
export NODE_ENV=production
npm ci
npm run build:web
put_secret DATABASE_URL "$NEON_DATABASE_URL"
put_secret GITHUB_CLIENT_SECRET "$GITHUB_CLIENT_SECRET"
put_secret SESSION_PASSWORD "$SESSION_PASSWORD"
npx wrangler deploy
