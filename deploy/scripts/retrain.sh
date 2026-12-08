#!/usr/bin/env bash
# Weekly model refresh. Install with: crontab -e
#   0 3 * * 0  /opt/deligo/deligo/deploy/scripts/retrain.sh >> /opt/deligo/retrain.log 2>&1
# (server clock is UTC on most images: 0 3 * * 0 UTC = Sunday 08:30 IST)
set -euo pipefail
cd /opt/deligo/deligo/deploy
echo "== $(date -u) demand: train XGBoost (Prophet baseline skipped)"
docker compose run --rm --no-deps demand python train.py --skip-prophet
docker compose restart demand

echo "== recommendation: retrain"
docker compose exec -T recommendation curl -fsS -X POST http://localhost:8000/train \
  -H 'Content-Type: application/json' -d '{"force_retrain": true}'
echo
# The recommendation server keeps every timestamped model; keep the newest 3 of each kind.
docker compose exec -T recommendation sh -c '
  cd /app/trained_models && for kind in collaborative content hybrid; do
    ls -1t ${kind}_model_*.pkl 2>/dev/null | tail -n +4 | xargs -r rm -f
  done'
