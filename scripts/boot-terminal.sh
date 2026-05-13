#!/usr/bin/env bash
set -euo pipefail

pnpm install
pnpm turbo run build

if command -v docker >/dev/null 2>&1; then
  if ! docker ps --format '{{.Names}}' | grep -q '^turbotrader-redis$'; then
    if docker ps -a --format '{{.Names}}' | grep -q '^turbotrader-redis$'; then
      docker start turbotrader-redis
    else
      docker run --name turbotrader-redis -p 6379:6379 -d redis:7
    fi
  fi
elif command -v redis-server >/dev/null 2>&1; then
  if ! nc -z 127.0.0.1 6379 >/dev/null 2>&1; then
    redis-server --daemonize yes
  fi
else
  export MEMBRAIN_MODE=memory
  echo "Docker and redis-server unavailable; using MEMBRAIN_MODE=memory for this boot."
fi

pnpm --filter @turbotrader/terminal-ui start scan --ticker AMD "run liquidity, sentiment, risk, and RAG validation"
