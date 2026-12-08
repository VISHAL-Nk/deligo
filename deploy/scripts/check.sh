#!/usr/bin/env bash
# Check every public endpoint from anywhere: bash check.sh [api-domain]
D=${1:-api.deligo.live}
for h in chat seller search recs demand; do
  printf '%-8s ' "$h"; curl -s -o /dev/null -w '%{http_code}  /health\n' "https://$h.$D/health"
done
for h in search recs; do
  printf '%-8s ' "$h"; curl -s -o /dev/null -w '%{http_code}  without key (expect 401)\n' "https://$h.$D/"
done
