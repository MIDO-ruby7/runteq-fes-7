#!/usr/bin/env bash
# Production deploy for the festival Worker. This script does not run unless you execute it.
set -euo pipefail
cd "$(dirname "$0")/.."

required=(
  CLOUDFLARE_API_TOKEN
  CLOUDFLARE_ACCOUNT_ID
  SESSION_PASSWORD
  APP_URL
  DATABASE_URL
  GITHUB_CLIENT_ID
  GITHUB_CLIENT_SECRET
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
if [[ -z "${ALLOWED_GITHUB_ORG:-}${ALLOWED_GITHUB_TEAM:-}${ALLOWED_GITHUB_IDS:-}" ]]; then
  echo "ALLOWED_GITHUB_ORG、ALLOWED_GITHUB_TEAM、ALLOWED_GITHUB_IDS のどれかを入れてください。" >&2
  missing=1
fi
if [[ "${missing}" -ne 0 ]]; then
  echo "deploy/DEPLOY.md のチェックリストを見てから、もう一度実行してください。" >&2
  exit 1
fi

npm ci
npm run build:web
npx wrangler deploy
