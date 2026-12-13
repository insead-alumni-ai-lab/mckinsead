#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
deploy_dir="$repo_root/deploy"

if [[ ! -f "$deploy_dir/package.json" ]]; then
  echo "Could not find the deploy app at: $deploy_dir" >&2
  exit 1
fi

if [[ ! -f "$repo_root/.vercel/repo.json" && ! -f "$deploy_dir/.vercel/project.json" ]]; then
  echo "Vercel project is not linked. From deploy/, run: npx vercel link --project mckinsead" >&2
  exit 1
fi

cd "$deploy_dir"
exec npm run deploy
