# Deploying the Deligo services

The Next.js app runs on Vercel (deligo.live). Everything in Python runs on one Linux
server with Docker Compose, behind Caddy, which gets HTTPS certificates automatically.

| Host | Service | Called by |
|---|---|---|
| `chat.api.deligo.live` | Chatbot-server (8005) | browser, with a chat JWT from `/api/chat/token` |
| `seller.api.deligo.live` | seller-assistant (8006) | browser, with a JWT from `/api/seller-assistant/token` |
| `search.api.deligo.live` | search-server (8002) | Vercel, with `X-Service-Key` (checked by Caddy) |
| `recs.api.deligo.live` | recommendation-server (8000) | Vercel, with `X-Service-Key` (checked by Caddy) |
| `demand.api.deligo.live` | demand-prediction (8004) | Vercel (`X-Service-Key`), chatbot (MCP JWT) |
| internal only | Meilisearch (7700) | search-server |

## First deploy

1. Create the server (Ubuntu 22.04/24.04, ARM or x86, 4 GB RAM or more) with ports 22, 80
   and 443 open in the cloud firewall. On Oracle Cloud, open 80/443 in the VCN security list too.
2. Add the server's public IP to MongoDB Atlas → Network Access.
3. DNS: A records `chat.api`, `seller.api`, `search.api`, `recs.api`, `demand.api` → server IP.
4. On the server:
   ```bash
   curl -fsSLO https://raw.githubusercontent.com/VISHAL-Nk/deligo/main/deploy/scripts/setup-vm.sh
   bash setup-vm.sh            # then log out and back in
   git clone https://github.com/VISHAL-Nk/deligo.git /opt/deligo/deligo
   cp /opt/deligo/deligo/deploy/env.template /opt/deligo/deligo/deploy/.env
   nano /opt/deligo/deligo/deploy/.env   # fill in every value
   bash /opt/deligo/deligo/deploy/scripts/deploy.sh
   ```
5. First-time data:
   ```bash
   cd /opt/deligo/deligo/deploy
   docker compose run --rm --no-deps demand python train.py --skip-prophet && docker compose restart demand
   docker compose exec search curl -fsS -X POST localhost:8002/index/reindex
   ```
   The recommendation server trains itself on first start; the chatbot builds its policy
   index on first start (needs `GEMINI_API_KEY`).
6. Check from anywhere: `bash scripts/check.sh`. Then set the Vercel variables below and redeploy Vercel.

## Vercel variables

```
NEXT_PUBLIC_CHATBOT_URL=https://chat.api.deligo.live
NEXT_PUBLIC_SELLER_ASSISTANT_URL=https://seller.api.deligo.live
SEARCH_SERVER_URL=https://search.api.deligo.live
RECOMMENDATION_SERVER_URL=https://recs.api.deligo.live
DEMAND_SERVER_URL=https://demand.api.deligo.live
CHAT_JWT_SECRET, SELLER_ASSISTANT_JWT_SECRET, DEMAND_SERVICE_KEY,
DEMAND_JWT_SECRET, INTERNAL_SERVICE_KEY      (same values as deploy/.env)
```

`NEXT_PUBLIC_*` values are built into the browser bundle, so redeploy after changing them.

## Updates, retraining, logs

- Release: `bash scripts/deploy.sh` (pulls `main` of every repo, rebuilds, restarts).
- Weekly retraining: add `scripts/retrain.sh` to cron (the command is at the top of the file).
- Logs: `docker compose logs -f chatbot` (rotated at 3 × 10 MB per service).
- Nothing on the server needs a backup: models retrain, the search index rebuilds from
  MongoDB, and the chatbot index rebuilds from the policy markdown.
