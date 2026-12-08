#!/usr/bin/env bash
# Pull every repo and (re)build the stack. Safe to run again for each release.
#   REPO_BASE   where the repos live (default https://github.com/VISHAL-Nk)
#   BRANCH      branch to deploy (default main)
set -euo pipefail

ROOT=/opt/deligo
REPO_BASE=${REPO_BASE:-https://github.com/VISHAL-Nk}
BRANCH=${BRANCH:-main}
REPOS="deligo recommendation-server search-server demand-prediction Chatbot-server seller-assistant"

mkdir -p "$ROOT"
for repo in $REPOS; do
  if [ -d "$ROOT/$repo/.git" ]; then
    git -C "$ROOT/$repo" fetch --quiet origin "$BRANCH"
    git -C "$ROOT/$repo" checkout --quiet "$BRANCH"
    git -C "$ROOT/$repo" reset --quiet --hard "origin/$BRANCH"
  else
    git clone --quiet --branch "$BRANCH" "$REPO_BASE/$repo.git" "$ROOT/$repo"
  fi
  echo "$repo @ $(git -C "$ROOT/$repo" log -1 --format='%h %s')"
done

cd "$ROOT/deligo/deploy"
if [ ! -f .env ]; then
  echo "Missing $ROOT/deligo/deploy/.env: copy env.template and fill it in." >&2
  exit 1
fi
chmod 600 .env
docker compose build --pull
docker compose up -d --remove-orphans
docker compose ps
