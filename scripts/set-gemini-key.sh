#!/usr/bin/env bash
# Publish a new Gemini API key to the PUBLIC Vercel deployment (not just local), then redeploy.
# Usage:  scripts/set-gemini-key.sh "<new-key>"     (or pipe it:  echo "<key>" | scripts/set-gemini-key.sh)
set -euo pipefail
KEY="${1:-$(cat)}"
[ -n "$KEY" ] || { echo "No key given"; exit 1; }
cd "$(dirname "$0")/.."

for ENV in production preview; do
  vercel env rm GEMINI_API_KEY "$ENV" --yes >/dev/null 2>&1 || true
  printf '%s' "$KEY" | vercel env add GEMINI_API_KEY "$ENV" --sensitive --yes >/dev/null 2>&1 \
    || printf '%s' "$KEY" | vercel env add GEMINI_API_KEY "$ENV" >/dev/null
done

# Local dev copy (.env.local is gitignored)
touch .env.local
grep -v '^GEMINI_API_KEY=' .env.local > .env.local.tmp || true
printf 'GEMINI_API_KEY="%s"\n' "$KEY" >> .env.local.tmp && mv .env.local.tmp .env.local

# Env changes only apply to NEW deployments, so redeploy production.
vercel deploy --prod --yes
